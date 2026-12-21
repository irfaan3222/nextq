from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient
from store.models import Category, Inventory, Product, ProductVariant, Retailer, Store

User = get_user_model()


class SmartQRStoreTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.owner1 = User.objects.create_user(username='owner1', password='Password123!')
        self.owner2 = User.objects.create_user(username='owner2', password='Password123!')
        self.ret1 = Retailer.objects.create(user=self.owner1, business_name='Urban Threads')
        self.ret2 = Retailer.objects.create(user=self.owner2, business_name='Other Shop')
        self.store1 = Store.objects.create(retailer=self.ret1, name='Urban Threads', slug='urban-threads', location='Manjeri')
        self.store2 = Store.objects.create(retailer=self.ret2, name='Other Shop', slug='other-shop', location='Kochi')
        self.cat = Category.objects.create(name='Shirts', slug='shirts')
        self.prod = Product.objects.create(store=self.store1, category=self.cat, name='Oxford Shirt', selling_price=1999)
        self.inv_s = Inventory.objects.create(variant=ProductVariant.objects.create(product=self.prod, size='S'), quantity=4)
        self.inv_xl = Inventory.objects.create(variant=ProductVariant.objects.create(product=self.prod, size='XL'), quantity=5)

    def test_size_filtering_and_live_sync(self):
        # 1-3: Customer selects S -> Oxford Shirt appears
        res = self.client.get('/api/v1/public/stores/urban-threads/products/?size=S')
        self.assertEqual(res.status_code, 200)
        self.assertEqual(len(res.data['products']), 1)

        # 4-5: Customer changes size to XL -> Oxford Shirt appears
        res_xl = self.client.get('/api/v1/public/stores/urban-threads/products/?size=XL')
        self.assertEqual(len(res_xl.data['products']), 1)

        # 6-7: Shopkeeper changes XL stock from 5 to 0 -> disappears from XL storefront
        self.client.force_authenticate(user=self.owner1)
        patch_res = self.client.patch(f'/api/v1/inventory/{self.inv_xl.id}/', {'quantity': 0}, format='json')
        self.assertEqual(patch_res.status_code, 200)
        self.client.force_authenticate(user=None)

        res_xl_after = self.client.get('/api/v1/public/stores/urban-threads/products/?size=XL')
        self.assertEqual(len(res_xl_after.data['products']), 0)

        # 8-9: Shopkeeper adds 5 units -> visible again for XL
        self.client.force_authenticate(user=self.owner1)
        self.client.patch(f'/api/v1/inventory/{self.inv_xl.id}/', {'quantity': 5}, format='json')
        self.client.force_authenticate(user=None)
        res_xl_restocked = self.client.get('/api/v1/public/stores/urban-threads/products/?size=XL')
        self.assertEqual(len(res_xl_restocked.data['products']), 1)

    def test_tenant_isolation_and_negative_stock_rejected(self):
        # 10: Another retailer cannot access this shop's products
        self.client.force_authenticate(user=self.owner2)
        res_other = self.client.get('/api/v1/products/')
        self.assertEqual(res_other.status_code, 200)
        self.assertEqual(len(res_other.data), 0)

        patch_other = self.client.patch(f'/api/v1/inventory/{self.inv_xl.id}/', {'quantity': 1}, format='json')
        self.assertEqual(patch_other.status_code, 404)

        # 11: Negative stock updates are rejected
        self.client.force_authenticate(user=self.owner1)
        neg_res = self.client.patch(f'/api/v1/inventory/{self.inv_xl.id}/', {'quantity': -3}, format='json')
        self.assertEqual(neg_res.status_code, 400)
