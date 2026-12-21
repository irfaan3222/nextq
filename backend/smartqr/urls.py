from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path, re_path
from django.views.generic import TemplateView
from django.views.static import serve

urlpatterns = [
    path('django-admin/', admin.site.urls),
    path('api/v1/', include('store.urls')),
    path('admin', TemplateView.as_view(template_name='admin.html'), name='shop-admin'),
    path('admin.html', TemplateView.as_view(template_name='admin.html'), name='shop-admin-html'),
    path('s/<slug:slug>', TemplateView.as_view(template_name='index.html'), name='storefront-slug'),
    path('', TemplateView.as_view(template_name='index.html'), name='storefront-home'),
    re_path(r'^(?P<path>(?:assets|styles\.css|admin\.css|app\.js|admin\.js|catalog-data\.js).*)$', serve, {'document_root': settings.FRONTEND_DIR}),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
