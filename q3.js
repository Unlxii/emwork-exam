// q3.js — Race Condition Fix: Inventory Management

// ===== ORIGINAL CODE — PROBLEMS =====
// async function placeOrder(orderId, items) {
//   for (const item of items) {                                     // BUG: N+1 query
//     const product = await db.query(
//       `SELECT stock FROM menu WHERE id = ${item.id}`),            // BUG: SQL injection
//     if (product.stock >= item.qty) {
//       // BUG: Race condition — two requests can both read stock=1,
//       //      both pass check, both deduct -> stock goes negative
//       await db.query(
//         `UPDATE menu SET stock = stock - ${item.qty} WHERE id = ${item.id}`),
//     }
//   }
//   await Order.create({ id: orderId, status: 'confirmed' });       // BUG: no transaction
// }

// ===== FIXED CODE =====
async function placeOrder(orderId, items) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');

    // Fix N+1: single query with ANY() instead of per-item loop
    // Fix Race Condition: FOR UPDATE locks rows until transaction ends
    const ids = items.map(i => i.id);
    const { rows } = await client.query(
      `SELECT id, stock FROM menu WHERE id = ANY($1::int[]) FOR UPDATE`,
      [ids]
    );

    const stockMap = Object.fromEntries(rows.map(r => [String(r.id), Number(r.stock)]));

    // Validate all items before any update (fail fast)
    for (const item of items) {
      const available = stockMap[String(item.id)] ?? 0;
      if (available < item.qty) {
        throw new Error(`Insufficient stock for item ${item.id}: available=${available}, requested=${item.qty}`);
      }
    }

    // Fix N+1: batch update in one query
    // Fix SQL Injection: parameterized values
    const valuePlaceholders = items
      .map((_, i) => `($${i * 2 + 1}::int, $${i * 2 + 2}::int)`)
      .join(', ');
    const valueParams = items.flatMap(i => [i.id, i.qty]);

    await client.query(
      `UPDATE menu
       SET stock = menu.stock - data.qty
       FROM (VALUES ${valuePlaceholders}) AS data(id, qty)
       WHERE menu.id = data.id`,
      valueParams
    );

    // Fix Transaction: order creation inside same transaction block
    await client.query(
      `INSERT INTO orders (id, status, created_at) VALUES ($1, 'confirmed', NOW())`,
      [orderId]
    );

    await client.query('COMMIT');
    return { success: true, orderId };

  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { placeOrder };
