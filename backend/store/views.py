import io
import qrcode
from django.contrib.auth import authenticate, login, logout
from django.db import transaction
from django.db.models import Sum
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status, viewsets
from rest_framework.authtoken.models import Token
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Category, Inventory, Product, ProductVariant, StockMovement, Store, SIZE_CHOICES
from .serializers import InventorySerializer, ProductSerializer, StockMovementSerializer, StorePublicSerializer

SIZES = [s[0] for s in SIZE_CHOICES]


class PublicStoreProductsView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, slug):
        store = get_object_or_404(Store, slug=slug, is_active=True)
        size = request.query_params.get('size', '').strip().upper()
        qs = Product.objects.filter(store=store, is_active=True).select_related('category').prefetch_related('variants__inventory')

        if size and size in SIZES:
            qs = qs.filter(variants__size=size, variants__inventory__quantity__gt=0).distinct()
        else:
            qs = qs.annotate(total_stock=Sum('variants__inventory__quantity')).filter(total_stock__gt=0)

        serializer = ProductSerializer(qs, many=True)
        return Response({
            'store': StorePublicSerializer(store).data,
            'products': serializer.data,
        })


class ProductViewSet(viewsets.ModelViewSet):
    serializer_class = ProductSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Product.objects.filter(
            store__retailer__user=self.request.user
        ).select_related('category', 'store').prefetch_related('variants__inventory')

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        store = Store.objects.filter(retailer__user=request.user).first()
        if not store:
            return Response({'detail': 'No store found for this retailer.'}, status=status.HTTP_400_BAD_REQUEST)

        cat_name = request.data.get('category_name') or request.data.get('category') or 'Shirts'
        category, _ = Category.objects.get_or_create(
            name=str(cat_name),
            defaults={'slug': str(cat_name).lower().replace(' ', '-')}
        )
        product = Product.objects.create(
            store=store,
            category=category,
            name=request.data.get('name', '').strip(),
            selling_price=request.data.get('selling_price', 0),
            description=request.data.get('description', ''),
            color=request.data.get('color', 'Black'),
            image_url=request.data.get('image_url', ''),
            is_active=str(request.data.get('is_active', 'true')).lower() != 'false',
        )
        stock_data = request.data.get('stock') or {}
        for s in SIZES:
            qty = max(0, int(stock_data.get(s, 0) or 0))
            variant = ProductVariant.objects.create(product=product, size=s, color=product.color)
            inv = Inventory.objects.create(variant=variant, quantity=qty)
            if qty > 0:
                StockMovement.objects.create(
                    inventory=inv, previous_quantity=0, new_quantity=qty,
                    quantity_change=qty, reason='Initial stock', updated_by=request.user
                )
        return Response(ProductSerializer(product).data, status=status.HTTP_201_CREATED)

    @transaction.atomic
    def partial_update(self, request, *args, **kwargs):
        product = self.get_object()
        if 'category_name' in request.data or 'category' in request.data:
            cat_name = request.data.get('category_name') or request.data.get('category')
            category, _ = Category.objects.get_or_create(
                name=str(cat_name),
                defaults={'slug': str(cat_name).lower().replace(' ', '-')}
            )
            product.category = category
        for field in ('name', 'selling_price', 'description', 'color', 'image_url', 'is_active'):
            if field in request.data:
                setattr(product, field, request.data[field])
        product.save()

        stock_data = request.data.get('stock')
        if isinstance(stock_data, dict):
            for s in SIZES:
                if s in stock_data:
                    new_qty = int(stock_data[s])
                    if new_qty < 0:
                        return Response({'detail': 'Stock cannot be negative.'}, status=status.HTTP_400_BAD_REQUEST)
                    variant, _ = ProductVariant.objects.get_or_create(product=product, size=s, color=product.color)
                    inv, _ = Inventory.objects.select_for_update().get_or_create(variant=variant, defaults={'quantity': 0})
                    if inv.quantity != new_qty:
                        prev = inv.quantity
                        inv.quantity = new_qty
                        inv.save()
                        StockMovement.objects.create(
                            inventory=inv, previous_quantity=prev, new_quantity=new_qty,
                            quantity_change=new_qty - prev, reason='Product editor update', updated_by=request.user
                        )
        return Response(ProductSerializer(product).data)


class InventoryViewSet(viewsets.ModelViewSet):
    serializer_class = InventorySerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ['get', 'patch']

    def get_queryset(self):
        return Inventory.objects.filter(
            variant__product__store__retailer__user=self.request.user
        ).select_related('variant__product')

    @transaction.atomic
    def partial_update(self, request, *args, **kwargs):
        inv = Inventory.objects.select_for_update().filter(
            pk=kwargs['pk'],
            variant__product__store__retailer__user=request.user
        ).first()
        if not inv:
            return Response({'detail': 'Not found.'}, status=status.HTTP_404_NOT_FOUND)

        try:
            new_qty = int(request.data.get('quantity'))
        except (TypeError, ValueError):
            return Response({'detail': 'Valid integer quantity is required.'}, status=status.HTTP_400_BAD_REQUEST)
        if new_qty < 0:
            return Response({'detail': 'Stock quantity cannot be negative.'}, status=status.HTTP_400_BAD_REQUEST)

        prev_qty = inv.quantity
        inv.quantity = new_qty
        inv.save()
        if prev_qty != new_qty:
            StockMovement.objects.create(
                inventory=inv,
                previous_quantity=prev_qty,
                new_quantity=new_qty,
                quantity_change=new_qty - prev_qty,
                reason=request.data.get('reason', 'Quick stock update'),
                updated_by=request.user,
            )
        return Response(InventorySerializer(inv).data)


class StockMovementViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = StockMovementSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return StockMovement.objects.filter(
            inventory__variant__product__store__retailer__user=self.request.user
        ).select_related('inventory__variant__product', 'updated_by')[:100]


class StoreQRView(APIView):
    permission_classes = [permissions.AllowAny]

    def get(self, request, slug):
        store = get_object_or_404(Store, slug=slug, is_active=True)
        store_url = request.build_absolute_uri(f'/s/{store.slug}')
        img = qrcode.make(store_url)
        buf = io.BytesIO()
        img.save(buf, format='PNG')
        buf.seek(0)
        resp = HttpResponse(buf.getvalue(), content_type='image/png')
        resp['Content-Disposition'] = f'inline; filename="{store.slug}-qr.png"'
        return resp


class AuthLoginView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        username = request.data.get('username', '')
        password = request.data.get('password', '')
        user = authenticate(request, username=username, password=password)
        if not user:
            return Response({'detail': 'Invalid credentials.'}, status=status.HTTP_401_UNAUTHORIZED)
        login(request, user)
        token, _ = Token.objects.get_or_create(user=user)
        return Response({'token': token.key, 'username': user.username})


class AuthLogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        logout(request)
        return Response({'detail': 'Logged out.'})


class AuthMeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        stores = list(Store.objects.filter(retailer__user=request.user).values('id', 'name', 'slug', 'location', 'low_stock_threshold'))
        return Response({'username': request.user.username, 'stores': stores})
