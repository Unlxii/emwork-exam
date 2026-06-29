# Q5 — Rush Hour Cancellation Crisis

## Dynamic Incentive Feature

### How It Works
- System monitors cancellation rate per zone every 5 minutes
- If cancellation rate > threshold (e.g. 25%) → auto-trigger zone incentive
- Riders in that zone see bonus multiplier on their app in real-time

### Zone Incentive Schema
```sql
CREATE TABLE zone_incentives (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  zone_id          VARCHAR(50)    NOT NULL,
  bonus_amount     DECIMAL(10,2)  NOT NULL DEFAULT 0,   -- flat bonus (THB)
  multiplier       DECIMAL(3,2)   NOT NULL DEFAULT 1.0, -- e.g. 1.5 = 50% bonus
  active_from      TIMESTAMP      NOT NULL,
  active_until     TIMESTAMP      NOT NULL,
  trigger_threshold INT           NOT NULL DEFAULT 25,  -- % cancellation rate
  created_by       VARCHAR(50)    NOT NULL DEFAULT 'system',
  created_at       TIMESTAMP      NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_zone_incentives_active ON zone_incentives(zone_id, active_from, active_until);
```

---

## Cancellation Log Schema (Fraud Detection)

```sql
CREATE TABLE cancellation_logs (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rider_id                UUID        NOT NULL,
  order_id                UUID        NOT NULL,
  cancelled_at            TIMESTAMP   NOT NULL DEFAULT NOW(),
  reason_code             VARCHAR(50),        -- 'NO_SHOW','TOO_FAR','PERSONAL','OTHER'
  zone_id                 VARCHAR(50),
  was_incentive_active    BOOLEAN     NOT NULL DEFAULT FALSE,  -- cancelled despite bonus?
  time_since_accepted_sec INT,                -- seconds between accept and cancel
  distance_to_restaurant_km DECIMAL(6,3),    -- was it actually far?
  rider_rating_at_cancel  DECIMAL(3,2),
  created_at              TIMESTAMP   NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_cancel_logs_rider    ON cancellation_logs(rider_id, cancelled_at);
CREATE INDEX idx_cancel_logs_zone     ON cancellation_logs(zone_id, cancelled_at);
CREATE INDEX idx_cancel_logs_order    ON cancellation_logs(order_id);
```

---

## Fraud Detection Rules

| Rule | Threshold | Action |
|------|-----------|--------|
| High frequency | > 3 cancellations/hour in same zone | Flag for review |
| Instant cancel | Accept → cancel < 30s, > 5 times/day | Auto-suspend 24h |
| Incentive abuse | Cancel only when no bonus active | Flag pattern fraud |
| Cherry-picking | Cancel > 80% of orders > 5km | Restrict zone access |

```sql
-- Fraud detection query: riders with suspicious cancellation patterns
SELECT
  rider_id,
  COUNT(*) AS total_cancellations,
  SUM(CASE WHEN time_since_accepted_sec < 30 THEN 1 ELSE 0 END) AS instant_cancels,
  SUM(CASE WHEN was_incentive_active = FALSE THEN 1 ELSE 0 END) AS no_bonus_cancels,
  ROUND(AVG(time_since_accepted_sec)) AS avg_time_before_cancel_sec
FROM cancellation_logs
WHERE cancelled_at >= NOW() - INTERVAL '24 hours'
GROUP BY rider_id
HAVING COUNT(*) > 5
ORDER BY instant_cancels DESC;
```

---

## Additional Fraud Rules (revised)

- **Zone hopping:** rider cancels in zone A then immediately accepts in zone B repeatedly → flag
- **Peak hour only:** rider only active during surge, disappears otherwise → flag for review
- **Minimum acceptance rate:** < 60% acceptance rate over 7 days → warning notification
