// Utilities for selecting only the road portion(s) covered by a user-drawn
// line or area. Roads are clipped to the drawn geometry; the farthest parts
// are dropped so the selected highlight matches the drawn shape instead of
// the whole road.

// Horizontal distance that counts as "the road is under the drawn line".
export const LINE_BUFFER_M = 20;

// Minimum length (meters) a clipped run must have to be kept.
export const POLYGON_MIN_RUN_M = 12;

// Short gaps between runs that are within this distance are bridged back into
// one continuous portion instead of showing several tiny fragments.
export const GAP_BRIDGE_M = 25;

// Haversine distance between two lon/lat points in meters.
export function haversineMeters(lon1, lat1, lon2, lat2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// Path length of a [lon, lat][] in meters.
export function pathLengthMeters(coords) {
  let total = 0;
  for (let i = 0; i + 1 < coords.length; i += 1) {
    total += haversineMeters(
      coords[i][0],
      coords[i][1],
      coords[i + 1][0],
      coords[i + 1][1]
    );
  }
  return total;
}

// Total length in meters of a road Feature (LineString or MultiLineString).
export function featurePathMeters(feature) {
  const g = feature?.geometry;
  if (!g) return 0;
  if (g.type === "LineString") return pathLengthMeters(g.coordinates);
  if (g.type === "MultiLineString") {
    return g.coordinates.reduce((sum, c) => sum + pathLengthMeters(c), 0);
  }
  return 0;
}

// Ray-casting point-in-polygon test. ring is a closed lon/lat polygon ring.
export function pointInPolygon(lon, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersects =
      yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

// Splits a line into "runs" of vertices that are inside the mask, keeping only
// runs whose path length reaches minMeters.
function runsOf(coords, mask, minMeters) {
  const runs = [];
  let start = -1;
  for (let i = 0; i <= coords.length; i += 1) {
    const inside = i < coords.length && mask[i];
    if (inside && start === -1) start = i;
    if (!inside && start !== -1) {
      const run = coords.slice(start, i);
      if (run.length >= 2 && pathLengthMeters(run) >= minMeters) runs.push(run);
      start = -1;
    }
  }
  return runs;
}

// Attempts to reconnect runs that are separated by a short gap (shorter than
// maxGapM) so the user does not end up with a bunch of tiny fragments.
function bridgeGaps(runs, coords, maxGapM) {
  if (runs.length < 2) return runs;

  function gapIndexOf(coord) {
    for (let i = 0; i < coords.length; i += 1) {
      if (coords[i] === coord) return i;
    }
    return -1;
  }

  const merged = [runs[0]];
  for (let i = 1; i < runs.length; i += 1) {
    const prev = merged[merged.length - 1];
    const next = runs[i];
    const gapStartIdx = gapIndexOf(prev[prev.length - 1]);
    const gapEndIdx = gapIndexOf(next[0]);
    if (gapStartIdx === -1 || gapEndIdx === -1 || gapEndIdx <= gapStartIdx) {
      merged.push(next);
      continue;
    }
    const gapM = pathLengthMeters(coords.slice(gapStartIdx, gapEndIdx + 1));
    if (gapM <= maxGapM) {
      // Extend the previous run: from the start of its road run, through the
      // gap, up to the end of the next run — one continuous portion.
      const firstIdx = gapIndexOf(prev[0]);
      merged[merged.length - 1] = coords.slice(
        firstIdx === -1 ? gapStartIdx : firstIdx,
        gapEndIdx + 1
      );
    } else {
      merged.push(next);
    }
  }
  return merged;
}

// Perpendicular distance (meters) from point [lon, lat] to the drawn polyline.
function pointToLineMeters(lon, lat, drawnLine) {
  let best = Infinity;
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371000;
  const x = toRad(lon);
  const y = toRad(lat);

  for (let i = 0; i + 1 < drawnLine.length; i += 1) {
    const ax = toRad(drawnLine[i][0]);
    const ay = toRad(drawnLine[i][1]);
    const bx = toRad(drawnLine[i + 1][0]);
    const by = toRad(drawnLine[i + 1][1]);

    const segLen = Math.hypot(bx - ax, by - ay);
    const t =
      segLen === 0
        ? 0
        : Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / segLen ** 2));
    const px = ax + t * (bx - ax);
    const py = ay + t * (by - ay);
    const d = Math.hypot(x - px, y - py) * R;
    if (d < best) best = d;
  }
  return best;
}

// Clips a LineString to the parts that lie inside a polygon ring.
export function clipLineToPolygon(coords, polygon) {
  const ring = polygon.type === "Polygon" ? polygon.coordinates[0] : null;
  if (!Array.isArray(ring) || ring.length < 3) return [];

  const mask = coords.map((c) => pointInPolygon(c[0], c[1], ring));
  return runsOf(coords, mask, POLYGON_MIN_RUN_M);
}

// Clips a LineString to the parts that run along a drawn line (vertices within
// LINE_BUFFER_M of the drawn line, short gaps bridged).
export function clipLineToLine(coords, drawnLine) {
  const mask = coords.map((c) => pointToLineMeters(c[0], c[1], drawnLine) <= LINE_BUFFER_M);
  let runs = runsOf(coords, mask, POLYGON_MIN_RUN_M);
  runs = bridgeGaps(runs, coords, GAP_BRIDGE_M);
  return runs.filter((run) => run.length >= 2 && pathLengthMeters(run) >= POLYGON_MIN_RUN_M);
}

// Clips one road feature (LineString or MultiLineString) to a drawn shape.
// Returns an array of new Features (properties preserved) holding the clipped
// portions, or an empty array when the road does not cross the drawn shape.
export function clipRoadFeature(feature, drawnFeature) {
  if (!feature || !feature.geometry || !drawnFeature || !drawnFeature.geometry) return [];

  const g = feature.geometry;
  const d = drawnFeature.geometry;

  let lines;
  if (g.type === "LineString") lines = [g.coordinates];
  else if (g.type === "MultiLineString") lines = g.coordinates;
  else return [];

  const isArea = d.type === "Polygon";
  const isLine = d.type === "LineString" || d.type === "MultiLineString";
  if (!isArea && !isLine) return [];

  // Geometry of the user's drawn line (single polyline for clipping).
  let drawnLineCoords = null;
  if (d.type === "LineString") drawnLineCoords = d.coordinates;
  else if (d.type === "MultiLineString") drawnLineCoords = d.coordinates.flat();

  const out = [];

  for (const line of lines) {
    if (!Array.isArray(line) || line.length < 2) continue;

    const parts = isArea
      ? clipLineToPolygon(line, d)
      : clipLineToLine(line, drawnLineCoords);

    for (const part of parts) {
      out.push({
        ...feature,
        geometry: { type: "LineString", coordinates: part },
      });
    }
  }

  return out;
}

// Clips all roads in a FeatureCollection to a drawn feature. Returns a plain
// array of clipped Features (whole-road features are NOT included; only the
// portions actually covered by the drawn shape).
export function clipRoadPortions(roadFeatures, drawnFeature) {
  const networked = Array.isArray(roadFeatures) ? roadFeatures : [];
  const out = [];
  for (const feature of networked) {
    const parts = clipRoadFeature(feature, drawnFeature);
    for (const part of parts) out.push(part);
  }
  return out;
}

// Collects every [lon, lat] pair from a GeoJSON geometry.
function collectCoords(geometry) {
  const out = [];
  if (!geometry) return out;
  const walk = (c) => {
    if (Array.isArray(c)) {
      if (c.length === 2 && Number.isFinite(c[0]) && Number.isFinite(c[1])) {
        out.push(c);
      } else {
        c.forEach(walk);
      }
    }
  };
  walk(geometry.coordinates);
  return out;
}

// Small Polygon around a set of [lon, lat] coords (expanded bbox). Used to ask
// the backend which roads lie inside/next to a selection.
export function coordsToPreviewPolygon(coords, marginM = 20) {
  if (!coords || coords.length === 0) return null;

  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const [lon, lat] of coords) {
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }

  const midLat = (minLat + maxLat) / 2;
  const dLat = marginM / 111320;
  const dLon = marginM / (111320 * Math.cos((midLat * Math.PI) / 180));

  const ring = [
    [minLon - dLon, minLat - dLat],
    [maxLon + dLon, minLat - dLat],
    [maxLon + dLon, maxLat + dLat],
    [minLon - dLon, maxLat + dLat],
    [minLon - dLon, minLat - dLat],
  ];

  return { type: "Polygon", coordinates: [ring] };
}

// Preview Polygon around a road Feature (LineString or MultiLineString).
export function roadToPreviewPolygon(feature, marginM = 20) {
  if (!feature?.geometry) return null;
  return coordsToPreviewPolygon(collectCoords(feature.geometry), marginM);
}

// Preview Polygon around a drawn polyline ([[lon, lat], ...]).
export function lineToPreviewPolygon(coords, marginM = 20) {
  return coordsToPreviewPolygon(coords, marginM);
}