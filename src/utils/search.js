import axios from "axios";
import { normalizeGeoJSON } from "./geojson";

function collectCoordinates(geometry, output = []) {
  if (!geometry) return output;

  if (geometry.type === "Point") {
    output.push(geometry.coordinates);
  } else if (geometry.type === "LineString" || geometry.type === "MultiPoint") {
    geometry.coordinates.forEach((c) => output.push(c));
  } else if (geometry.type === "MultiLineString" || geometry.type === "Polygon") {
    geometry.coordinates.forEach((ring) => ring.forEach((c) => output.push(c)));
  } else if (geometry.type === "MultiPolygon") {
    geometry.coordinates.forEach((poly) =>
      poly.forEach((ring) => ring.forEach((c) => output.push(c)))
    );
  }

  return output;
}

function centroidOf(geometry) {
  const coords = collectCoordinates(geometry);
  if (coords.length === 0) return null;

  let sumLon = 0;
  let sumLat = 0;
  for (const [lon, lat] of coords) {
    sumLon += lon;
    sumLat += lat;
  }
  return { lon: sumLon / coords.length, lat: sumLat / coords.length };
}

function labelFromProperties(properties = {}, fallback = {}) {
  return (
    properties.name ||
    properties.label ||
    properties.display_name ||
    fallback.name ||
    properties.road ||
    fallback.road ||
    (properties.osm_id ? `Road ${properties.osm_id}` : "") ||
    (fallback.osm_id ? `Road ${fallback.osm_id}` : "") ||
    "Unnamed road"
  );
}

function itemToResult(item) {
  if (!item || typeof item !== "object") return null;

  let point = null;

  if (item.geometry && item.geometry.type) {
    point =
      item.geometry.type === "Point"
        ? { lon: item.geometry.coordinates[0], lat: item.geometry.coordinates[1] }
        : centroidOf(item.geometry);
  }

  if (!point && item.coordinates && Array.isArray(item.coordinates)) {
    point = { lon: item.coordinates[0], lat: item.coordinates[1] };
  }

  if (!point) {
    const lon = item.lon ?? item.longitude ?? item.lng ?? item.x;
    const lat = item.lat ?? item.latitude ?? item.y;
    if (Number.isFinite(Number(lon)) && Number.isFinite(Number(lat))) {
      point = { lon: Number(lon), lat: Number(lat) };
    }
  }

  const hasCoord = Boolean(point && Number.isFinite(point.lon) && Number.isFinite(point.lat));
  const props = item.properties || {};
  const isRoad = Boolean(
    item.highway ||
      item.highway_type ||
      props.highway ||
      props.highway_type ||
      item.osm_id != null ||
      props.osm_id != null
  );

  return {
    label: labelFromProperties(props, item),
    lon: hasCoord ? point.lon : null,
    lat: hasCoord ? point.lat : null,
    kind: isRoad ? "road" : "result",
    osmId: item.osm_id ?? props.osm_id ?? null,
    highwayType: item.highway_type ?? props.highway_type ?? item.highway ?? props.highway ?? null,
    properties: item.properties || item,
  };
}

// Turns any /roads/search payload into a flat list of { label, lon, lat, kind } items.
export function parseSearchResults(payload) {
  if (!payload) return [];

  if (Array.isArray(payload)) {
    return payload.map(itemToResult).filter(Boolean);
  }

  const listKeys = ["results", "roads", "items", "data"];
  for (const key of listKeys) {
    if (Array.isArray(payload[key])) {
      return payload[key].map(itemToResult).filter(Boolean);
    }
  }

  const fc = normalizeGeoJSON(payload);
  if (fc && fc.features.length > 0) {
    return fc.features
      .map((feature) => ({
        ...itemToResult({
          ...feature.properties,
          properties: feature.properties,
          geometry: feature.geometry,
        }),
        kind: "road",
      }))
      .filter((result) => result && result.label);
  }

  return [];
}

// Public geocoding fallback (OpenStreetMap Nominatim) for place/address searches
// when the FastAPI road search returns nothing or the backend is offline.
export async function searchPlacesFallback(query) {
  const res = await axios.get("https://nominatim.openstreetmap.org/search", {
    params: {
      q: query,
      format: "json",
      limit: 5,
    },
    timeout: 10000,
  });

  return (res.data || [])
    .map((place) => ({
      label: place.display_name,
      lon: Number(place.lon),
      lat: Number(place.lat),
      kind: "place",
      properties: {},
    }))
    .filter((result) => Number.isFinite(result.lon) && Number.isFinite(result.lat));
}