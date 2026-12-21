# Urban Threads — Manjeri demo storefront

A responsive, static front-end prototype based on the four supplied UI references.

## Run locally

The site uses plain HTML, CSS and JavaScript. For a local server, open a terminal in this folder and run:

```bash
python3 -m http.server 8080
```

Then visit http://localhost:8080.

You can also open `index.html` directly, although a local server is recommended.

## Shopkeeper admin dashboard

Open `admin.html` to manage the demo store. Shopkeepers can add products, edit product details and enter exact stock quantities for S, M, L, XL, XXL and XXXL. The dashboard shows total units, low-stock variants and sold-out variants. Stock is saved in the browser using localStorage and the customer storefront reads the same inventory. When a size quantity reaches zero, that product is automatically hidden from customers browsing that size.

**Demo admin URL:** `http://localhost:8080/admin.html`

This local demo has no authentication or server-side database. Do not expose the admin page publicly until it is connected to Django authentication and tenant/store permissions.

## Demo behaviour

- First visit asks the customer to choose S, M, L, XL, XXL or XXXL.
- The selected size is remembered for the current browser session.
- Shirts, Pants and All Collections navigation filters the demo catalogue.
- Products only appear if demo stock exists in the selected size.
- Search, sorting, favourites, product details and a demo bag are interactive.
- Layout adapts to desktop, tablet and mobile screens.

## Important before production

The product catalogue starts with demo data in `catalog-data.js`. The admin dashboard and storefront share browser localStorage for this prototype. Replace this local storage with API responses and stock-update endpoints from your Django backend for production. The selected size is currently stored in `sessionStorage`; for production, resolve the shop from its QR URL and fetch live inventory per shop/branch. The Unsplash product photographs require an internet connection and are illustrative placeholders, not actual retailer inventory photos.

## Suggested deployment

Upload this folder to a static web host or serve it behind Nginx. For a Django integration, keep this UI as the customer-facing frontend and connect the product listing to versioned public storefront APIs.
