// Normalises whatever GeoJSON shape the backend returns into a FeatureCollection
// the map can consume directly.
// Handles: raw FeatureCollection, a single Feature, arrays of Features,
// and payloads wrapped in data / geojson / result / roads / features / results keys.
export function normalizeGeoJSON(payload) {
  if (!payload) return null;

  if (Array.isArray(payload)) {
    if (payload.length > 0 && payload.every((item) => item && item.type === "Feature")) {
      return { type: "FeatureCollection", features: payload };
    }
    return null;
  }

  if (payload.type === "FeatureCollection" && Array.isArray(payload.features)) {
    return payload;
  }

  if (payload.type === "Feature") {
    return { type: "FeatureCollection", features: [payload] };
  }

  const wrapKeys = ["data", "geojson", "result", "roads", "features", "results"];
  for (const key of wrapKeys) {
    if (payload[key] != null && payload[key] !== payload) {
      const nested = normalizeGeoJSON(payload[key]);
      if (nested) return nested;
    }
  }

  return null;
}

// Converts the real FastAPI /roads/viewport response — a JSON array of rows like
// { id, city_id, osm_id, name, highway_type, is_active, geometry } — into a
// GeoJSON FeatureCollection the map can consume directly.
// Also accepts already-normalised FeatureCollections / Feature arrays.
export function roadsToFeatureCollection(payload) {
  if (!payload) return null;

  // Already a clean FeatureCollection — pass it through untouched.
  if (
    payload.type === "FeatureCollection" &&
    Array.isArray(payload.features) &&
    payload.features.every((feature) => feature && feature.type === "Feature")
  ) {
    return payload;
  }

  const listKeys = ["roads", "data", "results", "items", "geojson", "features"];
  const rows = Array.isArray(payload)
    ? payload
    : listKeys.map((key) => payload[key]).find((value) => Array.isArray(value));

  if (!Array.isArray(rows)) {
    return normalizeGeoJSON(payload);
  }

  if (rows.every((row) => row && row.type === "Feature")) {
    return { type: "FeatureCollection", features: rows };
  }

  const features = rows
    .map((row) => {
      if (
        !row ||
        !row.geometry ||
        !row.geometry.type ||
        !Array.isArray(row.geometry.coordinates)
      ) {
        return null;
      }
      return {
        type: "Feature",
        properties: {
          id: row.id,
          city_id: row.city_id,
          osm_id: row.osm_id ?? null,
          name: row.name ?? null,
          highway_type: row.highway_type ?? null,
          is_active: row.is_active,
        },
        geometry: row.geometry,
      };
    })
    .filter(Boolean);

  return { type: "FeatureCollection", features };
}