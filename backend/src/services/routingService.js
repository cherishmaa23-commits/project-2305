import { config } from '../configuration/env.js';
import { dbState } from './database.js';
import { logger } from '../utilities/logger.js';

export function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function pointNearClosedZone(lat, lng) {
  return dbState.affected_areas.filter((area) => {
    if (area.access_status !== 'Cut Off' && area.severity !== 'Critical') return false;
    const dist = haversineKm(lat, lng, area.latitude, area.longitude);
    return dist <= area.radius_km * 1.1;
  });
}

export async function calculateAlternativeRoute({
  originName,
  originLat,
  originLng,
  destinationName,
  destinationLat,
  destinationLng,
  avoidCutOffZones = true,
}) {
  const directDistanceKm = Number(haversineKm(originLat, originLng, destinationLat, destinationLng).toFixed(1));
  let distanceKm = Number((directDistanceKm * 1.24).toFixed(1));
  let estimatedMinutes = Math.max(12, Math.round((distanceKm / 48) * 60));
  let waypoints = [
    [originLat, originLng],
    [
      Number(((originLat + destinationLat) / 2 + (avoidCutOffZones ? 0.035 : 0)).toFixed(4)),
      Number(((originLng + destinationLng) / 2 - (avoidCutOffZones ? 0.04 : 0)).toFixed(4)),
    ],
    [destinationLat, destinationLng],
  ];
  let routingEngine = 'Deterministic Corridor Estimator (Offline Fallback)';

  try {
    const url = `${config.osrmBaseUrl}/route/v1/driving/${originLng},${originLat};${destinationLng},${destinationLat}?overview=full&geometries=geojson`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const response = await fetch(url, { signal: controller.signal });
      if (response.ok) {
        const data = await response.json();
        const route = data.routes?.[0];
        if (route) {
          distanceKm = Number((route.distance / 1000).toFixed(1));
          estimatedMinutes = Math.max(5, Math.round(route.duration / 60));
          waypoints = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
          routingEngine = 'OSRM OpenStreetMap Routing';
        }
      }
    } finally {
      clearTimeout(timer);
    }
  } catch (err) {
    logger.warn('OSRM routing unavailable; using corridor fallback', { error: err.message });
  }

  // Evaluate hazards along waypoints — NEVER label unverified routes as safe!
  const hazardHits = new Set();
  for (const [lat, lng] of waypoints) {
    for (const zone of pointNearClosedZone(lat, lng)) {
      hazardHits.add(`${zone.name} (${zone.disaster_type} - ${zone.access_status})`);
    }
  }

  const closedRoutes = dbState.route_information.filter((r) => r.verification_status === 'Officially Closed');
  const hazardList = Array.from(hazardHits);

  // Critical safety rule: newly computed routes are NEVER auto-labeled "Verified Clear"
  // unless an authoritative source has explicitly verified road clearance.
  const verificationStatus = hazardList.length > 0 ? 'Restricted' : 'Unverified - Field Caution';

  const newRoute = {
    id: `RTE-${Math.floor(510 + Math.random() * 480)}`,
    origin_name: originName,
    origin_lat: originLat,
    origin_lng: originLng,
    destination_name: destinationName,
    destination_lat: destinationLat,
    destination_lng: destinationLng,
    distance_km: distanceKm,
    estimated_minutes: estimatedMinutes,
    verification_status: verificationStatus,
    authority_source: `${routingEngine} — Awaiting Official DOT/Authority Clearance`,
    restrictions:
      hazardList.length > 0
        ? `Passes near hazardous zones: ${hazardList.join('; ')}. Avoid closed corridors (${closedRoutes.map((r) => r.id).join(', ') || 'none'}). Human commander review required.`
        : 'Road conditions not yet confirmed by authoritative civil agency. Proceed with caution; human approval required.',
    waypoints,
    requires_human_approval: true,
    approved_by: null,
    approved_at: null,
    created_at: new Date().toISOString(),
  };

  return newRoute;
}
