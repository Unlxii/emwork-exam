# Q4 — Real-time Live Tracking Architecture
## Requirements
- 2,000 riders broadcasting location every 2 seconds
- 10,000 customers receiving real-time position updates

---

## Protocol Choice: MQTT

| Protocol  | Why chosen / rejected |
|-----------|----------------------|
| **MQTT**  | ✅ Lightweight pub/sub, low overhead, QoS levels, perfect for IoT-style location streaming |
| WebSocket | ❌ Bidirectional — overkill for one-way location push; higher per-connection overhead |
| gRPC      | ❌ Best for service-to-service RPC, not fan-out broadcast to 10k clients |

**MQTT Topic Design:**
```
rider/location/{rider_id}   ← rider publishes here every 2s
order/tracking/{order_id}   ← customer subscribes here
```
Location Service bridges: subscribes to `rider/location/#`, maps rider→order, publishes to `order/tracking/{order_id}`

---

## Data Flow
```
Rider App (every 2s)
  → MQTT Broker (EMQX / Mosquitto cluster)
  → Location Service (Node.js)
  → Redis (HSET rider:{id} lat lon updated_at)   ← in-memory, TTL 10s
  → Customer App (WebSocket from API Gateway)

  Async (every 30s, down-sampled):
  → TimescaleDB (historical path for analytics)
```

---

## Storage Strategy

| Layer        | Technology   | Purpose                              | Write frequency |
|--------------|-------------|--------------------------------------|-----------------|
| **Hot**      | Redis        | Last known position per rider        | Every 2s (in-memory only) |
| **Warm**     | TimescaleDB  | Historical path, down-sampled        | Every 30s       |
| **Cold**     | S3 / Parquet | Long-term analytics, ML training     | Daily batch     |

**Key decision:** Never write raw 2s updates to PostgreSQL/MySQL directly — at 2,000 riders × 0.5 writes/s = 1,000 writes/s sustained → Disk I/O saturation.

Redis keeps last position in-memory (O(1) read/write). TimescaleDB gets down-sampled data via a background worker.

---

## Scalability Notes (added after review)

- MQTT Broker cluster: min 3 nodes for HA (EMQX supports clustering natively)
- Redis Cluster: 3 shards × 2 replicas — location data is small (~100 bytes/rider)
- Location Service: stateless, scale horizontally behind load balancer
- At 2,000 riders × 1 msg/2s = 1,000 msg/s — well within MQTT broker capacity (EMQX handles 1M+ msg/s)
