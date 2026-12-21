from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models

SIZE_CHOICES = [
    ('S', 'S'),
    ('M', 'M'),
    ('L', 'L'),
    ('XL', 'XL'),
    ('XXL', 'XXL'),
    ('XXXL', 'XXXL'),
]


class Retailer(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='retailer_profile')
    business_name = models.CharField(max_length=120)
    phone = models.CharField(max_length=20, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.business_name


class Subscription(models.Model):
    PLAN_CHOICES = [('free', 'Free'), ('starter', 'Starter'), ('pro', 'Pro')]
    retailer = models.OneToOneField(Retailer, on_delete=models.CASCADE, related_name='subscription')
    plan = models.CharField(max_length=20, choices=PLAN_CHOICES, default='starter')
    is_active = models.BooleanField(default=True)
    started_at = models.DateTimeField(auto_now_add=True)


class Store(models.Model):
    retailer = models.ForeignKey(Retailer, on_delete=models.CASCADE, related_name='stores')
    name = models.CharField(max_length=120)
    slug = models.SlugField(unique=True, max_length=120)
    location = models.CharField(max_length=120, blank=True)
    low_stock_threshold = models.PositiveIntegerField(default=5)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} ({self.slug})"


class Category(models.Model):
    name = models.CharField(max_length=60, unique=True)
    slug = models.SlugField(unique=True, max_length=60)

    class Meta:
        verbose_name_plural = 'Categories'

    def __str__(self):
        return self.name


class Product(models.Model):
    store = models.ForeignKey(Store, on_delete=models.CASCADE, related_name='products')
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name='products')
    name = models.CharField(max_length=120)
    selling_price = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(0)])
    description = models.TextField(blank=True)
    color = models.CharField(max_length=40, default='Black', blank=True)
    image_url = models.CharField(max_length=500, blank=True)
    image_file = models.ImageField(upload_to='products/', blank=True, null=True)
    is_active = models.BooleanField(default=True)
    popular = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-updated_at', '-id']

    def __str__(self):
        return f"{self.name} ({self.store.slug})"


class ProductVariant(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='variants')
    size = models.CharField(max_length=8, choices=SIZE_CHOICES)
    color = models.CharField(max_length=40, default='Black', blank=True)
    sku = models.CharField(max_length=80, blank=True)

    class Meta:
        unique_together = ('product', 'size', 'color')

    def __str__(self):
        return f"{self.product.name} - {self.size} ({self.color})"


class Inventory(models.Model):
    variant = models.OneToOneField(ProductVariant, on_delete=models.CASCADE, related_name='inventory')
    quantity = models.PositiveIntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.variant} = {self.quantity}"


class StockMovement(models.Model):
    inventory = models.ForeignKey(Inventory, on_delete=models.CASCADE, related_name='movements')
    previous_quantity = models.PositiveIntegerField()
    new_quantity = models.PositiveIntegerField()
    quantity_change = models.IntegerField()
    reason = models.CharField(max_length=160, default='Manual adjustment')
    updated_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']


class QRCode(models.Model):
    store = models.OneToOneField(Store, on_delete=models.CASCADE, related_name='qr_code')
    target_url = models.URLField(max_length=300)
    created_at = models.DateTimeField(auto_now_add=True)
