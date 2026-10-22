import { incidentsApi } from "./client";

// The backend incident router is mounted at /incidents. Both the preview and
// the registration endpoints are live:
//   POST /incidents/preview  -> affected roads for a geometry (no DB write)
//   POST /incidents          -> persists the incident + affected roads
export const INCIDENT_CREATE_ENDPOINT_ENABLED = true;

// POST /incidents/preview — returns the roads affected by a drawn incident
// area. Body: { city_id, geometry: GeoJSON Polygon/MultiPolygon }.
export function previewIncident(city_id, geometry, config = {}) {
  return incidentsApi.post("/preview", { city_id, geometry }, { ...config });
}

// POST /incidents — registers an incident. The backend recalculates the
// affected roads from the geometry and saves the incident + incident_roads.
// Body follows the backend IncidentCreateRequest schema:
// { city_id, title, description?, incident_type, severity, geometry, starts_at, ends_at? }
export function registerIncident(payload, config = {}) {
  return incidentsApi.post("/", payload, { ...config });
}