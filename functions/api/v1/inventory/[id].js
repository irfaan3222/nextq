export async function onRequestPatch({ params, request, env }) {
  if (!env.DB) {
    return Response.json({ error: 'D1 database binding (DB) not configured.' }, { status: 503 });
  }
  const body = await request.json().catch(() => null);
  const qty = Number(body?.quantity);
  if (!Number.isInteger(qty) || qty < 0) {
    return Response.json({ detail: 'Stock quantity cannot be negative.' }, { status: 400 });
  }

  const existing = await env.DB.prepare('SELECT id, quantity FROM inventory WHERE id = ?').bind(params.id).first();
  if (!existing) {
    return Response.json({ detail: 'Inventory record not found.' }, { status: 404 });
  }

  await env.DB.batch([
    env.DB.prepare('UPDATE inventory SET quantity = ? WHERE id = ?').bind(qty, params.id),
    env.DB.prepare(
      'INSERT INTO stock_movements (inventory_id, previous_quantity, new_quantity, quantity_change, reason) VALUES (?, ?, ?, ?, ?)'
    ).bind(params.id, existing.quantity, qty, qty - existing.quantity, body?.reason || 'Quick stock update'),
  ]);

  return Response.json({ id: Number(params.id), quantity: qty });
}
