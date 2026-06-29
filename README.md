# EMWORK e-Exam — Fullstack Developer (Food Delivery Platform)

**Candidate:** Ronnachai Sittichoksathit  
**Exam Code:** 25360  
**Date:** 2026-06-29

---

## Structure

| File | Question | Topic |
|------|----------|-------|
| `q1.js` | Q1 (15pts) | Smart Rider Assignment with Haversine + Stale Data Protection |
| `q2.sql` | Q2 (10pts) | SQL Revenue Attribution & Ranking with Window Functions |
| `q3.js` | Q3 (15pts) | Race Condition Fix — Transaction + Pessimistic Locking |
| `q4_design.md` | Q4 (15pts) | Real-time Tracking Architecture (MQTT + Redis + TimescaleDB) |
| `q5_design.md` | Q5 (15pts) | Rush Hour Cancellation — Dynamic Incentive + Fraud Detection Schema |
| `q6_ai.md` | Q6 (10pts) | AI Delivery Time Predictor + Guardrails |
| `q7_pricing.md` | Q7 (20pts) | Dynamic Surge Pricing Engine + Safety Guardrails |

---

## Key Design Decisions

- **Q1:** Haversine formula for accurate distance, stale data filtered at 2min, tie-break by rating within 500m
- **Q2:** LEFT JOIN to include restaurants with no orders, Window RANK() partitioned by category
- **Q3:** Single `SELECT FOR UPDATE` replaces N+1 loop, full ACID transaction wraps all operations
- **Q4:** MQTT chosen over WebSocket/gRPC for lightweight pub/sub; Redis for hot location data, TimescaleDB for history
- **Q5:** Cancellation log schema designed for fraud pattern detection (instant cancel, cherry-picking)
- **Q6:** Rule-based fallback validates AI output before showing to customer
- **Q7:** Hard-coded guardrails prevent AI from suggesting illegal pricing; step-change limit prevents sudden spikes
