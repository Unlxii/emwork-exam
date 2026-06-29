# Q7 — Dynamic Pricing Engine: Surge Pricing

## Architecture & Data Flow

```
┌─────────────┐     location + status      ┌──────────────────┐
│  Rider App  │ ─────────────────────────► │ Availability     │
└─────────────┘                            │ Service          │
                                           └────────┬─────────┘
┌─────────────┐     order requests         ┌────────▼─────────┐
│ Customer    │ ─────────────────────────► │ Demand/Supply    │
│ App         │                            │ Calculator       │
└──────┬──────┘                            │ (Redis, 30s avg) │
       │                                   └────────┬─────────┘
       │                                            │ demand_ratio
       │                                   ┌────────▼─────────┐
       │                                   │ Surge Pricing    │
       │                                   │ AI Model         │
       │                                   └────────┬─────────┘
       │                                            │ suggested_multiplier
       │                                   ┌────────▼─────────┐
       │                                   │ Guardrail        │
       │                                   │ Service          │
       │                                   └────────┬─────────┘
       │              final_fee                     │
       │ ◄──────────────────────────────────────────┘
       │              rider_bonus
┌──────▼──────┐ ◄──────────────────────────────────┐
│ Customer    │                            ┌────────┴─────────┐
│ App (price) │                            │   Rider App      │
└─────────────┘                            │   (bonus shown)  │
                                           └──────────────────┘
```

## Guardrail Service (Hard-coded — AI cannot override)

```javascript
const PRICING_GUARDRAILS = {
  MAX_SURGE_MULTIPLIER: 2.0,      // ไม่เกิน 2x ราคาปกติ
  MAX_DELIVERY_FEE_THB: 150,      // ceiling ตามกฎคุ้มครองผู้บริโภค
  MIN_DELIVERY_FEE_THB: 15,       // ต่ำสุดที่ rider ยังยอมรับ
  MAX_STEP_CHANGE: 0.25,          // ปรับได้ครั้งละไม่เกิน 25% (กันกระโดดฉับพลัน)
};

function applySurge(baseFee, aiMultiplier, previousMultiplier = 1.0) {
  // Clamp step change — ป้องกันราคากระโดดฉับพลัน
  const maxStep = previousMultiplier + PRICING_GUARDRAILS.MAX_STEP_CHANGE;
  const clampedMultiplier = Math.min(aiMultiplier, PRICING_GUARDRAILS.MAX_SURGE_MULTIPLIER, maxStep);

  const surgeFee = baseFee * clampedMultiplier;

  // Hard ceiling และ floor
  const finalFee = Math.min(
    Math.max(surgeFee, PRICING_GUARDRAILS.MIN_DELIVERY_FEE_THB),
    PRICING_GUARDRAILS.MAX_DELIVERY_FEE_THB
  );

  // Log ทุก surge event สำหรับ audit
  logSurgeEvent({ baseFee, aiMultiplier, clampedMultiplier, finalFee });

  return {
    finalFee,
    multiplierApplied: clampedMultiplier,
    wasClipped: aiMultiplier > clampedMultiplier,
  };
}
```

## Safety & Ethics
- AI แนะนำ multiplier → Guardrail clamp → Customer เห็นราคาจริง
- แจ้ง customer ล่วงหน้า **ก่อน** confirm order ว่าเป็น surge pricing
- ทุก surge event บันทึกใน audit log พร้อม timestamp + zone
- ทีม ops สามารถ override หรือ disable surge ได้ทันทีผ่าน feature flag

---

## Feature Flag (kill switch)
```javascript
// ops can disable surge pricing instantly via config
if (!featureFlags.SURGE_PRICING_ENABLED) {
  return { finalFee: baseFee, multiplierApplied: 1.0 };
}
```
