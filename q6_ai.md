# Q6 — AI-Powered Delivery Time Predictor

## Prompt Design

```
You are a delivery time estimator for a food delivery platform in Thailand.
Given the inputs below, return the estimated delivery time in minutes.

Inputs:
- distance_km: {distance_km}
- weather: {weather}
- restaurant_prep_time_min: {prep_time_min}
- current_hour: {current_hour}
- traffic_level: {traffic_level}

Rules you MUST follow:
1. Base rider speed: 30 km/h (clear), 15 km/h (rain), 10 km/h (heavy rain)
2. Add 5 min buffer for rain, 10 min for heavy rain
3. ETA must never be less than restaurant_prep_time_min
4. During peak hours (11-13, 17-20), add 10 min traffic buffer
5. Never return ETA under 10 minutes regardless of distance

Output ONLY valid JSON, no explanation:
{"eta_minutes": <integer>, "confidence": "high|medium|low", "factors": ["<reason1>", "<reason2>"]}
```

## Guardrails — When AI Predicts Wrongly

### Detection
```javascript
function validateETA(aiResult, inputs) {
  const { distance_km, weather, prep_time_min } = inputs;

  const speedMap = { clear: 30, rain: 15, heavy_rain: 10 };
  const speed = speedMap[weather] || 30;
  const minPhysicalTime = (distance_km / speed) * 60 + prep_time_min;

  // Flag impossible predictions
  if (aiResult.eta_minutes < minPhysicalTime * 0.7) {
    return { valid: false, reason: "ETA physically impossible given distance and weather" };
  }
  if (aiResult.eta_minutes < prep_time_min) {
    return { valid: false, reason: "ETA less than prep time" };
  }
  return { valid: true };
}
```

### Fallback (Rule-based)
```javascript
function fallbackETA(inputs) {
  const { distance_km, weather, prep_time_min, current_hour } = inputs;
  const speedMap = { clear: 30, rain: 15, heavy_rain: 10 };
  const speed = speedMap[weather] || 30;
  const weatherBuffer = weather === 'heavy_rain' ? 10 : weather === 'rain' ? 5 : 0;
  const peakBuffer = [11,12,13,17,18,19,20].includes(current_hour) ? 10 : 0;
  const ridingTime = Math.ceil((distance_km / speed) * 60);
  return Math.max(prep_time_min, ridingTime) + weatherBuffer + peakBuffer + 5;
}
```

### Flow
1. Call AI → get eta_minutes
2. validateETA() → if invalid → use fallbackETA()
3. Log every override to `eta_overrides` table for model retraining

---

## Logging Schema for Retraining

```sql
CREATE TABLE eta_overrides (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL,
  ai_eta_min INT,
  fallback_eta_min INT,
  actual_eta_min INT,   -- filled after delivery completes
  override_reason TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);
```
