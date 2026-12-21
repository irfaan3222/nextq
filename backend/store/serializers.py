from rest_framework import serializers
from .models import Category, Inventory, Product, ProductVariant, StockMovement, Store, SIZE_CHOICES

SIZES = [s[0] for s in SIZE_CHOICES]


class StorePublicSerializer(serializers.ModelSerializer):
    class Meta:
        model = Store
        fields = ['id', 'name', 'slug', 'location']


class ProductSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True)
    stock = serializers.SerializerMethodField()
    variant_ids = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            'id', 'name', 'category', 'category_name', 'selling_price',
            'description', 'color', 'image_url', 'image_file',
            'is_active', 'popular', 'stock', 'variant_ids', 'updated_at'
        ]

    def get_stock(self, obj):
        result = {s: 0 for s in SIZES}
        for v in obj.variants.select_related('inventory').all():
            qty = getattr(getattr(v, 'inventory', None), 'quantity', 0)
            result[v.size] = result.get(v.size, 0) + qty
        return result

    def get_variant_ids(self, obj):
        ids = {}
        for v in obj.variants.select_related('inventory').all():
            inv = getattr(v, 'inventory', None)
            if inv:
                ids[v.size] = inv.id
        return ids


class InventorySerializer(serializers.ModelSerializer):
    product_id = serializers.IntegerField(source='variant.product.id', read_only=True)
    product_name = serializers.CharField(source='variant.product.name', read_only=True)
    size = serializers.CharField(source='variant.size', read_only=True)
    color = serializers.CharField(source='variant.color', read_only=True)

    class Meta:
        model = Inventory
        fields = ['id', 'product_id', 'product_name', 'size', 'color', 'quantity', 'updated_at']

    def validate_quantity(self, value):
        if value < 0:
            raise serializers.ValidationError('Stock quantity cannot be negative.')
        return value


class StockMovementSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source='inventory.variant.product.name', read_only=True)
    size = serializers.CharField(source='inventory.variant.size', read_only=True)
    color = serializers.CharField(source='inventory.variant.color', read_only=True)
    updated_by_username = serializers.CharField(source='updated_by.username', read_only=True)

    class Meta:
        model = StockMovement
        fields = [
            'id', 'product_name', 'size', 'color',
            'previous_quantity', 'new_quantity', 'quantity_change',
            'reason', 'updated_by_username', 'created_at'
        ]
