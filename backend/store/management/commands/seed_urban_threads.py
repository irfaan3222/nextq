from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from store.models import Category, Inventory, Product, ProductVariant, QRCode, Retailer, Store, Subscription, SIZE_CHOICES

User = get_user_model()
SIZES = [s[0] for s in SIZE_CHOICES]

SEED_ITEMS = [
    ('Stripe Oxford Shirt', 'Shirts', 1899, 'photo-1598033129183-c4f50c736f10', {'S': 4, 'M': 6, 'L': 2, 'XL': 0, 'XXL': 3, 'XXXL': 0}),
    ('Utility Overshirt', 'Shirts', 2199, 'photo-1596755094514-f87e34085b2c', {'S': 3, 'M': 5, 'L': 4, 'XL': 5, 'XXL': 2, 'XXXL': 1}),
    ('Classic Black Shirt', 'Shirts', 1799, 'photo-1598554747436-c9293d6a588f', {'S': 5, 'M': 8, 'L': 3, 'XL': 0, 'XXL': 2, 'XXXL': 0}),
    ('Baggy Denim Pants', 'Pants', 2299, 'photo-1542272604-787c3835535d', {'S': 2, 'M': 4, 'L': 6, 'XL': 3, 'XXL': 1, 'XXXL': 0}),
    ('Cargo Pants', 'Pants', 2199, 'photo-1624378439575-d8705ad7ae80', {'S': 0, 'M': 5, 'L': 7, 'XL': 4, 'XXL': 2, 'XXXL': 2}),
    ('Oversized Hoodie', 'Hoodies', 2499, 'photo-1556821840-3a63f95609a7', {'S': 3, 'M': 3, 'L': 5, 'XL': 6, 'XXL': 0, 'XXXL': 0}),
]


class Command(BaseCommand):
    help = 'Seed Urban Threads Manjeri demo store, retailer, and products'

    def handle(self, *args, **options):
        user, created = User.objects.get_or_create(username='urbanthreads', defaults={'email': 'owner@urbanthreads.example.com'})
        if created:
            user.set_password('UrbanThreads@2026')
            user.save()
        retailer, _ = Retailer.objects.get_or_create(user=user, defaults={'business_name': 'Urban Threads Retail'})
        Subscription.objects.get_or_create(retailer=retailer, defaults={'plan': 'pro', 'is_active': True})
        store, _ = Store.objects.get_or_create(
            slug='urban-threads',
            defaults={'retailer': retailer, 'name': 'Urban Threads', 'location': 'Manjeri', 'low_stock_threshold': 5}
        )
        QRCode.objects.get_or_create(store=store, defaults={'target_url': 'http://localhost:8000/s/urban-threads'})

        for name, cat_name, price, img, stock_map in SEED_ITEMS:
            cat, _ = Category.objects.get_or_create(name=cat_name, defaults={'slug': cat_name.lower()})
            prod, p_created = Product.objects.get_or_create(
                store=store, name=name,
                defaults={'category': cat, 'selling_price': price, 'image_url': img, 'color': 'Black', 'is_active': True}
            )
            if p_created:
                for s in SIZES:
                    v = ProductVariant.objects.create(product=prod, size=s, color='Black')
                    Inventory.objects.create(variant=v, quantity=stock_map.get(s, 0))
        self.stdout.write(self.style.SUCCESS('Seeded Urban Threads Manjeri store successfully.'))
