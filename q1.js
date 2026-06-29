// q1.js — Smart & Stale Rider Assignment
const EARTH_RADIUS_KM = 6371;

function toRad(deg) {
  return deg * (Math.PI / 180);
}

function haversine(lat1, lon1, lat2, lon2) {
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) ** 2;
  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function assignRider(order, riders) {
  const now = Date.now();
  const STALE_MS = 2 * 60 * 1000;
  const MAX_RADIUS_KM = 5;
  const TIE_THRESHOLD_KM = 0.5;

  const eligible = riders
    .filter(r => (now - r.lastUpdated) <= STALE_MS)
    .map(r => ({
      ...r,
      distance: haversine(r.lat, r.lon, order.restaurant.lat, order.restaurant.lon)
    }))
    .filter(r => r.distance <= MAX_RADIUS_KM);

  if (eligible.length === 0) {
    // TODO: implement radius expansion (5 -> 10 -> 20km) with bonus incentive
    return {
      rider: null,
      fallback: "NO_RIDER_AVAILABLE",
      suggestion: [
        "Expand radius to 10km and retry",
        "Broadcast push notification to nearby offline riders with bonus",
        "Escalate to ops if still no rider beyond 20km"
      ]
    };
  }

  eligible.sort((a, b) => {
    if (Math.abs(a.distance - b.distance) <= TIE_THRESHOLD_KM) {
      return b.rating - a.rating;
    }
    return a.distance - b.distance;
  });

  return { rider: eligible[0], fallback: null };
}

module.exports = { assignRider, haversine };
