export async function onRequestGet({ params, request, env }) {
  const { slug } = params;
  const url = new URL(request.url);
  const size = (url.searchParams.get('size') || '').trim().toUpperCase();

  if (!env.DB) {
    return Response.json({ error: 'D1 database binding (DB) not configured.' }, { status: 503 });
  }

  const store = await env.DB.prepare(
    'SELECT id, name, slug, location FROM stores WHERE slug = ? AND is_active = 1'
  ).bind(slug).first();

  if (!store) {
    return Response.json({ detail: 'Store not found.' }, { status: 404 });
  }

  const { results: rows } = await env.DB.prepare(
    `SELECT p.id, p.name, p.category_name, p.selling_price, p.description, p.color, p.image_url, p.popular,
            i.size, i.quantity
     FROM products p
     JOIN inventory i ON i.product_id = p.id
     WHERE p.store_id = ? AND p.is_active = 1`
  ).bind(store.id).all();

  const map = new Map();
  for (const r of rows) {
    if (!map.has(r.id)) {
      map.set(r.id, {
        id: r.id,
        name: r.name,
        category_name: r.category_name,
        selling_price: r.selling_price,
        description: r.description,
        color: r.color,
        image_url: r.image_url,
        popular: r.popular,
        stock: { S: 0, M: 0, L: 0, XL: 0, XXL: 0, XXXL: 0 },
      });
    }
    map.get(r.id).stock[r.size] = r.quantity;
  }

  const products = [...map.values()].filter(p => {
    if (size && p.stock[size] !== undefined) return p.stock[size] > 0;
    return Object.values(p.stock).some(q => q > 0);
  });

  return Response.json({ store, products });
}
