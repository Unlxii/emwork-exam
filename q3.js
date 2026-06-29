// q3.js — Race Condition Fix (draft)
async function placeOrder(orderId, items) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const ids = items.map(i => i.id);
    const { rows } = await client.query(
      `SELECT id, stock FROM menu WHERE id = ANY($1::int[]) FOR UPDATE`,
      [ids]
    );
    const stockMap = Object.fromEntries(rows.map(r => [String(r.id), Number(r.stock)]));
    for (const item of items) {
      if ((stockMap[String(item.id)] ?? 0) < item.qty) {
        throw new Error(`Insufficient stock for item ${item.id}`);
      }
      await client.query(
        `UPDATE menu SET stock = stock - $1 WHERE id = $2`,
        [item.qty, item.id]
      );
    }
    await client.query(`INSERT INTO orders (id, status) VALUES ($1, 'confirmed')`, [orderId]);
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
