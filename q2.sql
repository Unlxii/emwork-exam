-- q2.sql — Revenue Attribution & Ranking
-- Top 3 restaurants by AOV per category (current month, delivered orders only)

WITH ranked AS (
  SELECT
    r.id            AS restaurant_id,
    r.name          AS restaurant_name,
    r.category,
    -- Use AVG only on delivered orders; restaurants with no orders will have NULL -> COALESCE to 0
    AVG(o.total_amount) AS aov,
    RANK() OVER (
      PARTITION BY r.category
      ORDER BY AVG(o.total_amount) DESC NULLS LAST
    ) AS rnk
  FROM restaurants r
  -- LEFT JOIN ensures restaurants with zero orders still appear
  LEFT JOIN orders o
    ON  o.restaurant_id = r.id
    AND o.status = 'delivered'
    AND DATE_TRUNC('month', o.created_at) = DATE_TRUNC('month', CURRENT_DATE)
  GROUP BY r.id, r.name, r.category
)
SELECT
  restaurant_id,
  restaurant_name,
  category,
  COALESCE(ROUND(aov::numeric, 2), 0) AS aov,
  rnk
FROM ranked
WHERE rnk <= 3
ORDER BY category, rnk;
