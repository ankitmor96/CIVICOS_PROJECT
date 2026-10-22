import { roadsApi } from "./client";

// The existing FastAPI roads router is mounted at /roads (no /api/v1 prefix).
// It serves the OSM road dataset for Bhavnagar — city_id 8 in the CivicAlert DB.
export const CITY_ID = 8;

// Backend exposes GET /roads/nearest — the real endpoint is used for
// nearest-road lookups (with a local Haversine fallback).
export const NEAREST_ROAD_ENDPOINT_ENABLED = true;

// GET /roads/viewport?min_lon=..&min_lat=..&max_lon=..&max_lat=..&city_id=8
// Returns a JSON array of rows: { id, city_id, osm_id, name, highway_type, is_active, geometry }.
export function fetchViewportRoads(bounds, config = {}) {
  return roadsApi.get("/viewport", {
    params: {
      min_lon: bounds.minLon,
      min_lat: bounds.minLat,
      max_lon: bounds.maxLon,
      max_lat: bounds.maxLat,
      city_id: CITY_ID,
    },
    ...config,
  });
}

// GET /roads/search?q=..&city_id=8
// Returns a JSON array of rows: { id, city_id, osm_id, name, highway_type, is_active }.
export function searchRoads(query, config = {}) {
  return roadsApi.get("/search", {
    params: { q: query, city_id: CITY_ID },
    ...config,
  });
}

// GET /roads/nearest?longitude=..&latitude=..&city_id=8
// Returns { id, city_id, osm_id, name, highway_type, is_active, distance_meters, geometry }.
export function fetchNearestRoad(longitude, latitude, config = {}) {
  return roadsApi.get("/nearest", {
    params: { longitude, latitude, city_id: CITY_ID },
    ...config,
  });
}