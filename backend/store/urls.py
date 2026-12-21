from django.urls import include, path
from rest_framework.routers import DefaultRouter
from .views import (
    AuthLoginView,
    AuthLogoutView,
    AuthMeView,
    InventoryViewSet,
    ProductViewSet,
    PublicStoreProductsView,
    StockMovementViewSet,
    StoreQRView,
)

router = DefaultRouter()
router.register(r'products', ProductViewSet, basename='product')
router.register(r'inventory', InventoryViewSet, basename='inventory')
router.register(r'stock-movements', StockMovementViewSet, basename='stock-movement')

urlpatterns = [
    path('public/stores/<slug:slug>/products/', PublicStoreProductsView.as_view(), name='public-store-products'),
    path('stores/<slug:slug>/qr/', StoreQRView.as_view(), name='store-qr'),
    path('auth/login/', AuthLoginView.as_view(), name='auth-login'),
    path('auth/logout/', AuthLogoutView.as_view(), name='auth-logout'),
    path('auth/me/', AuthMeView.as_view(), name='auth-me'),
    path('', include(router.urls)),
]
