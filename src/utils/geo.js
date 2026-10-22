import { fetchNearestRoad, NEAREST_ROAD_ENDPOINT_ENABLED } from "../api/roads";

const EARTH_RADIUS_M = 6371008.8;
const toRadians = (deg) => (deg * Math.PI) / 180;

// Great-circle distance between two lon/lat points, in metres.
export function haversineMeters(lon1, lat1, lon2, lat2) {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(a)));
}

// Distance from a point to a single line segment, in metres.
// Uses a local equirectangular projection, then Haversine for the final distance.
function pointToSegmentMeters(lon, lat, a, b) {
  const metresPerDegLat = EARTH_RADIUS_M * (Math.PI / 180);
  const metresPerDegLon = Math.cos(toRadians(lat)) * metresPerDegLat;

  const ax = (a[0] - lon) * metresPerDegLon;
  const ay = (a[1] - lat) * metresPerDegLat;
  const bx = (b[0] - lon) * metresPerDegLon;
  const by = (b[1] - lat) * metresPerDegLat;

  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;

  let t = 0;
  if (lenSq > 0) {
    t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq));
  }

  const closestLon = a[0] + t * (b[0] - a[0]);
  const closestLat = a[1] + t * (b[1] - a[1]);
  return haversineMeters(lon, lat, closestLon, closestLat);
}

function eachLineString(geometry, visit) {
  if (!geometry) return;

  if (geometry.type === "LineString") {
    visit(geometry.coordinates);
  } else if (geometry.type === "MultiLineString") {
    geometry.coordinates.forEach(visit);
  }
}

// Finds the nearest road feature inside the loaded FeatureCollection.
// Returns { feature, distance } (distance in metres) or null.
export function findNearestRoad(lon, lat, roads) {
  if (!roads || !Array.isArray(roads.features) || roads.features.length === 0) {
    return null;
  }

  let best = null;

  for (const feature of roads.features) {
    eachLineString(feature.geometry, (line) => {
      if (!Array.isArray(line) || line.length === 0) return;

      if (line.length === 1) {
        const d = haversineMeters(lon, lat, line[0][0], line[0][1]);
        if (!best || d < best.distance) best = { feature, distance: d };
        return;
      }

      for (let i = 0; i < line.length - 1; i += 1) {
        const d = pointToSegmentMeters(lon, lat, line[i], line[i + 1]);
        if (!best || d < best.distance) best = { feature, distance: d };
      }
    });
  }

  return best;
}

function distanceToFeature(lon, lat, feature) {
  let best = null;

  eachLineString(feature.geometry, (line) => {
    if (!Array.isArray(line) || line.length === 0) return;

    for (let i = 0; i < line.length; i += 1) {
      const d = haversineMeters(lon, lat, line[i][0], line[i][1]);
      if (!best || d < best) best = d;
    }
  });

  return best;
}

// Nearest-road lookup.
// Uses the existing FastAPI endpoint (GET /roads/nearest);
// falls back to a local Haversine search over the loaded viewport roads.
export async function getNearestRoad(lon, lat, roads) {
  if (NEAREST_ROAD_ENDPOINT_ENABLED) {
    try {
      const res = await fetchNearestRoad(lon, lat);
      const data = res.data || {};

      if (data && data.geometry && data.geometry.type) {
        const feature = {
          type: "Feature",
          properties: {
            id: data.id,
            city_id: data.city_id,
            osm_id: data.osm_id ?? null,
            name: data.name ?? null,
            highway_type: data.highway_type ?? null,
            is_active: data.is_active,
          },
          geometry: data.geometry,
        };
        const distance = Number.isFinite(Number(data.distance_meters))
          ? Number(data.distance_meters)
          : distanceToFeature(lon, lat, feature);
        return { feature, distance, source: "backend" };
      }
    } catch {
      // Backend endpoint unavailable — fall through to the local calculation.
    }
  }

  const local = findNearestRoad(lon, lat, roads);
  return local ? { ...local, source: "local" } : null;
}

// Extracts viewport bounds from a MapLibre map instance.
export function getBoundsFromMap(map) {
  const bounds = map.getBounds();
  return {
    minLon: bounds.getWest(),
    minLat: bounds.getSouth(),
    maxLon: bounds.getEast(),
    maxLat: bounds.getNorth(),
  };
}

// Formats a metre distance for the sidebar.
export function formatDistance(metres) {
  if (!Number.isFinite(metres)) return "—";
  if (metres < 1000) return `${metres.toFixed(1)} m`;
  return `${(metres / 1000).toFixed(2)} km`;
}