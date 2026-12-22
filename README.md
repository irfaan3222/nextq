# Urban Threads — Manjeri

Customer storefront, admin and employee logins, and billing-software sync.
Runs on Cloudflare Pages (`public/`, `functions/`) with a D1 database.

## Try it on your computer

Needs Node.js 20 or newer.

```bash
npm install
npm run setup:sample   # prints the admin and staff passwords - save them
npm run dev
```

Store: http://localhost:8788 · Staff sign in: http://localhost:8788/admin

`setup:sample` adds made-up sales, likes, expenses and cost prices for the demo.
Use `npm run setup` for an empty shop. To start over, delete the `.wrangler` folder.

## Put it online

```bash
npx wrangler login
# Only if this database already holds the old 4-product demo (deletes it):
npx wrangler d1 execute urban-threads-db --remote --file=d1/reset-old-demo.sql
npm run setup:live     # prints the live passwords - save them
npm run deploy
```

If the previous version was deployed, it published the whole project folder, including
`backend/db.sqlite3`, and its stock update API had no login. Deploying this version fixes both.
Change any password that was used in that database.

After the first sign-in, check **Staff & settings** (GST, discount limit) and enter cost prices.

## Who can do what

| | Employee | Admin |
|---|---|---|
| Add and edit products, photos, price, stock | yes | yes |
| Counter sales and returns | yes (discount limit) | yes |
| Cost price, purchases, expenses, profit and loss | no | yes |
| Most demanded, reorder, dead stock | no | yes |
| Delete products, cancel bills, staff accounts, billing sync | no | yes |

## Billing software

A sale in your billing software reduces stock and appears in the reports. The sync is one way:
nothing is written back into the billing software. Bill each sale in one place only.

Name billing items `SKU-SIZE` (for example `UT-SH01-L`) or `Product name - L`.
Other codes wait under **Billing sync** until the admin matches them once.

- **TallyPrime:** `integrations/tally_sync.py` (steps at the top of the file). Keep it running while billing.
  It assumes item amounts exclude GST. Bills *deleted* in Tally are not detected: cancel them instead.
- **Zoho Books:** webhook to `/api/integrations/zoho` with an `X-API-Key` header.
- **Anything else:** `POST /api/integrations/sales`, or CSV upload. Examples are on the Billing sync page.

The Tally and Zoho connections have been tested with stand-in data only. Before relying on them,
make one real test bill of each kind (sale, return, cancel) and compare the stock.

## Numbers

- Profit = sales − GST − cost of pieces sold − expenses. It is an estimate, not a GST return.
- GST is 5% up to ₹2,500 per piece and 18% above; turn it off in settings if the shop does not separate it.
- Purchases add stock and average the cost price; they count as cost only when the pieces sell.

## Tests

On a fresh `npm run setup` database, with `npm run dev` running:
`ADMIN_PASSWORD=... STAFF_PASSWORD=... npm test`

## Notes

- Product photos were cut from the design screenshots, so they are small. Replace them with
  real photos through **Products & stock → Edit**.
- The `backend/` folder is the earlier Django version. It was not updated and is not used.
- A customer "like" is counted once per phone. No customer details are collected.
