import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Header from "../../components/map/Header.jsx";
import Sidebar from "../../components/map/Sidebar.jsx";
import MapView from "../../components/map/MapView.jsx";
import { fetchViewportRoads, CITY_ID } from "../../api/roads";
import { previewIncident, registerIncident } from "../../api/incidents";
import { roadsToFeatureCollection } from "../../utils/geojson";
import { getNearestRoad } from "../../utils/geo";
import {
  clipRoadPortions,
  featurePathMeters,
  roadToPreviewPolygon,
  lineToPreviewPolygon,
} from "../../utils/road-clip";
import IncidentWizard from "./IncidentWizard.jsx";
import "./AuthorityMap.css";

const EMPTY_FC = { type: "FeatureCollection", features: [] };

const EMPTY_INCIDENT_DRAFT = {
  incident_type: "Flood",
  title: "",
  description: "",
  severity: "Medium",
  starts_at: "",
  ends_at: "",
};

const ROADS_ERROR_MESSAGE = "Road data could not be loaded. Please check the backend connection.";

// Collects every [lon, lat] coordinate from any GeoJSON geometry.
function collectFeatureCoords(geometry) {
  const output = [];
  if (!geometry) return output;

  const walk = (c) => {
    if (Array.isArray(c)) {
      if (c.length === 2 && Number.isFinite(c[0]) && Number.isFinite(c[1]) && Math.abs(c[0]) <= 180 && Math.abs(c[1]) <= 90) {
        output.push(c);
      } else {
        c.forEach(walk);
      }
    }
  };

  walk(geometry.coordinates);
  return output;
}

const AuthorityMap = () => {
  const mapViewRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const requestSeqRef = useRef(0);

  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [roads, setRoads] = useState(EMPTY_FC);
  const [roadsLoading, setRoadsLoading] = useState(true);
  const [roadsError, setRoadsError] = useState(null);
  const [roadsLoadedOnce, setRoadsLoadedOnce] = useState(false);

  const [selectedPoint, setSelectedPoint] = useState(null);
  const [userLocation, setUserLocation] = useState(null);
  const [nearestRoad, setNearestRoad] = useState(null);
  const [selectedRoad, setSelectedRoad] = useState(null);

  const [locationBusy, setLocationBusy] = useState(false);
  const [locationError, setLocationError] = useState(null);

  const [drawMode, setDrawMode] = useState(null);
  const [drawnFeature, setDrawnFeature] = useState(null);
  const [drawVertexCount, setDrawVertexCount] = useState(0);

  // Road portion(s) covered by the user's drawn line/area. A FeatureCollection
  // so several portions across roads can be highlighted at once.
  const [selectedRoadPortions, setSelectedRoadPortions] = useState(null);
  // Total length (meters) of the current road selection, shown like the
  // nearest-road distance in the Selected Road panel.
  const [selectedRoadDistance, setSelectedRoadDistance] = useState(null);

  // Incident preview result for the current selection (road or drawn shape).
  const [incidentPreview, setIncidentPreview] = useState(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [previewError, setPreviewError] = useState(null);
  const previewSeqRef = useRef(0);

  // Incident registration wizard: null (hidden) | details | review | done.
  const [incidentFlow, setIncidentFlow] = useState(null);
  const [incidentDraft, setIncidentDraft] = useState(EMPTY_INCIDENT_DRAFT);
  const [wizardErrors, setWizardErrors] = useState({});
  const [wizardBusy, setWizardBusy] = useState(false);
  const [wizardRegisterError, setWizardRegisterError] = useState(null);
  const [registerResult, setRegisterResult] = useState(null);

  // Successfully registered incident: geometry + affected roads (reused from
  // the preview result) drive the post-registration map visualization and the
  // compact summary panel.
  const [registeredIncident, setRegisteredIncident] = useState(null);
  const [registeredPanelOpen, setRegisteredPanelOpen] = useState(false);

  // ---------------- Viewport → FastAPI → PostGIS roads ----------------

  const fetchRoadsForBounds = useCallback(async (bounds) => {
    if (!bounds) return;

    const requestId = ++requestSeqRef.current;
    setRoadsLoading(true);
    setRoadsError(null);

    try {
      const res = await fetchViewportRoads(bounds);
      if (requestId !== requestSeqRef.current) return;

      const geojson = roadsToFeatureCollection(res.data);
      if (!geojson || !Array.isArray(geojson.features)) {
        throw new Error("Invalid GeoJSON response");
      }

      setRoads(geojson);
      setRoadsLoadedOnce(true);
      setRoadsLoading(false);
    } catch (err) {
      if (requestId !== requestSeqRef.current) return;
      if (err?.code === "ERR_CANCELED") return;
      setRoadsError(ROADS_ERROR_MESSAGE);
      setRoadsLoading(false);
    }
  }, []);

  const handleBoundsChange = useCallback(
    (bounds) => {
      fetchRoadsForBounds(bounds);
    },
    [fetchRoadsForBounds]
  );

  const handleRetryRoads = useCallback(() => {
    const bounds = mapViewRef.current?.getBoundsParams?.();
    if (bounds) fetchRoadsForBounds(bounds);
  }, [fetchRoadsForBounds]);

  const handleMapReady = useCallback((map) => {
    mapInstanceRef.current = map;
  }, []);

  // ---------------- Map click & location ----------------

  const handleMapClick = useCallback(
    (point) => {
      // When an affected area has been drawn, clicks belong to the drawn
      // area selection — they must not drop markers or select roads.
      if (drawnFeature) return;
      setSelectedPoint(point);
      setLocationError(null);
    },
    [drawnFeature]
  );

  const handleUseMyLocation = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationError("Unable to detect your current location.");
      return;
    }

    setLocationBusy(true);
    setLocationError(null);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const point = {
          lon: position.coords.longitude,
          lat: position.coords.latitude,
        };
        setUserLocation(point);
        setSelectedPoint(point);
        setLocationBusy(false);

        const map = mapInstanceRef.current;
        if (map) {
          map.flyTo({
            center: [point.lon, point.lat],
            zoom: Math.max(map.getZoom(), 15),
            duration: 700,
          });
        }
      },
      () => {
        setLocationBusy(false);
        setLocationError("Unable to detect your current location.");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }, []);

  // ---------------- Search ----------------

  // A new selection (search result, drawn shape, or clear) ends the visible
  // post-registration highlight so it never outlives its selection.
  const clearRegisteredIncident = useCallback(() => {
    setRegisteredIncident(null);
    setRegisteredPanelOpen(false);
  }, []);

const handleSelectSearchResult = useCallback(
  (result) => {
    clearRegisteredIncident();
    const hasPoint = Number.isFinite(result.lon) && Number.isFinite(result.lat);

    if (hasPoint) {
      const point = { lon: result.lon, lat: result.lat };
      setSelectedPoint(point);
      setLocationError(null);

      const map = mapInstanceRef.current;
      if (map) {
        map.flyTo({
          center: [point.lon, point.lat],
          zoom: Math.max(map.getZoom(), 14),
          duration: 700,
        });
      }
      return;
    }

    // Backend road search rows carry no geometry — match the road among the
    // roads already loaded in the current viewport and highlight it.
    const found = (roads.features || []).find((feature) => {
      const props = feature.properties || {};
      if (result.osmId != null && props.osm_id != null && String(props.osm_id) === String(result.osmId)) {
        return true;
      }
      return Boolean(
        props.name &&
          String(props.name).toLowerCase() === String(result.label).toLowerCase()
      );
    });

    if (found) {
      setSelectedRoad(found);
      setSelectedRoadPortions(null);
      setSelectedRoadDistance(featurePathMeters(found));
      const map = mapInstanceRef.current;
      const coords = collectFeatureCoords(found.geometry);
      if (map && coords.length > 0) {
        const centerLon = coords.reduce((sum, c) => sum + c[0], 0) / coords.length;
        const centerLat = coords.reduce((sum, c) => sum + c[1], 0) / coords.length;
        map.flyTo({
          center: [centerLon, centerLat],
          zoom: Math.max(map.getZoom(), 15),
          duration: 700,
        });
      }
    }
  },
  [roads, clearRegisteredIncident]
);

  // ---------------- Nearest road (Haversine / ready for backend) ----------------

  useEffect(() => {
    if (!selectedPoint) {
      setNearestRoad(null);
      return undefined;
    }

    let cancelled = false;

    getNearestRoad(selectedPoint.lon, selectedPoint.lat, roads).then((result) => {
      if (!cancelled) setNearestRoad(result);
    });

    return () => {
      cancelled = true;
    };
  }, [selectedPoint, roads]);

  // ---------------- Incident preview (road / drawn shape) ----------------

  const runIncidentPreview = useCallback(async (polygon) => {
    const seq = previewSeqRef.current + 1;
    previewSeqRef.current = seq;
    setPreviewBusy(true);
    setPreviewError(null);
    setIncidentPreview(null);
    try {
      const res = await previewIncident(CITY_ID, polygon);
      if (seq !== previewSeqRef.current) return;
      setIncidentPreview({
        count: res.data.affected_road_count ?? 0,
        roads: res.data.affected_roads || [],
      });
    } catch (err) {
      if (seq !== previewSeqRef.current) return;
      setPreviewError("Incident preview could not be loaded.");
    } finally {
      if (seq === previewSeqRef.current) setPreviewBusy(false);
    }
  }, []);

  // Whenever a road or a drawn shape becomes the active selection, ask the
  // backend which roads are affected by it (incident preview).
  useEffect(() => {
    let polygon = null;
    const dg = drawnFeature?.geometry;

    if (dg?.type === "Polygon") {
      polygon = dg;
    } else if (dg?.type === "LineString") {
      polygon = lineToPreviewPolygon(dg.coordinates);
    } else if (dg?.type === "MultiLineString") {
      polygon = lineToPreviewPolygon(dg.coordinates.flat());
    } else if (selectedRoad?.geometry) {
      polygon = roadToPreviewPolygon(selectedRoad);
    }

    if (polygon) {
      runIncidentPreview(polygon);
    } else {
      previewSeqRef.current += 1;
      setPreviewBusy(false);
      setPreviewError(null);
      setIncidentPreview(null);
    }
  }, [drawnFeature, selectedRoad, runIncidentPreview]);

  // Geometry that stands for the current selection — used for both the
  // preview and the registration. Drawings win over a selected road:
  // a drawn polygon is used as-is, a drawn line is buffered into a polygon.
  const currentIncidentGeometry = useCallback(() => {
    const dg = drawnFeature?.geometry;
    if (dg?.type === "Polygon") return dg;
    if (dg?.type === "LineString") return lineToPreviewPolygon(dg.coordinates);
    if (dg?.type === "MultiLineString") return lineToPreviewPolygon(dg.coordinates.flat());
    if (selectedRoad?.geometry) return roadToPreviewPolygon(selectedRoad);
    return null;
  }, [drawnFeature, selectedRoad]);

  const handleContinuePreview = useCallback(() => {
    if (!currentIncidentGeometry()) {
      setPreviewError("Selected geography is missing — please re-select the road or area.");
      return;
    }
    setIncidentFlow("details");
    setIncidentDraft(EMPTY_INCIDENT_DRAFT);
    setWizardErrors({});
    setWizardRegisterError(null);
    setRegisterResult(null);
  }, [currentIncidentGeometry]);

  const validateIncidentDraft = useCallback((d) => {
    const errors = {};
    if (!d.incident_type) errors.incident_type = "Select an incident type.";
    if (!d.title || !String(d.title).trim()) errors.title = "A title is required.";
    else if (String(d.title).trim().length > 200) errors.title = "Title must be 200 characters or fewer.";
    if (!d.severity) errors.severity = "Select a severity.";
    if (!d.starts_at) errors.starts_at = "Start time is required.";
    else if (d.ends_at && new Date(d.ends_at) <= new Date(d.starts_at))
      errors.ends_at = "Expected end must be after the start.";
    return errors;
  }, []);

  const handleWizardContinue = useCallback(() => {
    const errors = validateIncidentDraft(incidentDraft);
    setWizardErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setIncidentFlow("review");
  }, [incidentDraft, validateIncidentDraft]);

  const handleRegisterIncident = useCallback(async () => {
    const geometry = currentIncidentGeometry();
    if (!geometry) {
      setWizardRegisterError("The selected geography is missing. Go back to the map and select a road or area again.");
      return;
    }
    const starts = new Date(incidentDraft.starts_at);
    if (Number.isNaN(starts.getTime())) {
      setWizardRegisterError("A valid start time is required.");
      return;
    }
    const ends = incidentDraft.ends_at ? new Date(incidentDraft.ends_at) : null;

    setWizardBusy(true);
    setWizardRegisterError(null);
    try {
      const payload = {
        city_id: CITY_ID,
        title: incidentDraft.title.trim(),
        description: incidentDraft.description.trim() || null,
        incident_type: incidentDraft.incident_type,
        severity: incidentDraft.severity,
        geometry,
        starts_at: starts.toISOString(),
        ends_at: ends && !Number.isNaN(ends.getTime()) ? ends.toISOString() : null,
      };
      const res = await registerIncident(payload);
      // The create response carries id/count but no full affected-road
      // GeoJSON, so the visualization reuses the already-calculated preview
      // roads (same backend source) instead of duplicating any logic.
      const affectedRoads = incidentPreview?.roads || [];
      setRegisteredIncident({
        result: res.data,
        geometry,
        affectedRoads,
        count: res.data.affected_road_count ?? affectedRoads.length ?? 0,
      });
      setRegisteredPanelOpen(true);
      setRegisterResult(res.data);
      setIncidentFlow("done");
    } catch (err) {
      setWizardRegisterError("Incident could not be registered. Please check the backend connection and try again.");
    } finally {
      setWizardBusy(false);
    }
  }, [incidentDraft, currentIncidentGeometry, incidentPreview]);

  const handleCloseWizard = useCallback(() => {
    setIncidentFlow(null);
    setWizardErrors({});
    setWizardRegisterError(null);
    setWizardBusy(false);
    setRegisterResult(null);
  }, []);

  // Affected roads from the preview get a temporary highlight layer on the
  // map (fed to MapView as a FeatureCollection of line features). It is only
  // present while an incident preview exists for the current selection and is
  // fully replaced by the red registered-incident highlight after success.
  const incidentAffectedFeatures = useMemo(() => {
    if (registeredIncident) return EMPTY_FC;
    const roads = incidentPreview?.roads || [];
    const features = roads
      .filter((r) => r && r.geometry)
      .map((r) => ({
        type: "Feature",
        properties: { id: r.id, name: r.name || null },
        geometry: r.geometry,
      }));
    return { type: "FeatureCollection", features };
  }, [incidentPreview, registeredIncident]);

  // Registered incident area (translucent red polygon overlay) + affected
  // roads (prominent red highlight), sourced from the registration result.
  const registeredAreaFeatures = useMemo(() => {
    const geometry = registeredIncident?.geometry;
    if (!geometry) return EMPTY_FC;
    return {
      type: "FeatureCollection",
      features: [{ type: "Feature", properties: {}, geometry }],
    };
  }, [registeredIncident]);

  const registeredAffectedFeatures = useMemo(() => {
    const roads = registeredIncident?.affectedRoads || [];
    const features = roads
      .filter((r) => r && r.geometry)
      .map((r) => ({
        type: "Feature",
        properties: { id: r.id, name: r.name || null },
        geometry: r.geometry,
      }));
    return { type: "FeatureCollection", features };
  }, [registeredIncident]);

  // ---------------- Road selection ----------------

  const handleSelectRoad = useCallback(() => {
    if (nearestRoad?.feature) {
      setSelectedRoad(nearestRoad.feature);
      setSelectedRoadPortions(null);
      setSelectedRoadDistance(featurePathMeters(nearestRoad.feature));
    }
  }, [nearestRoad]);

  const handleClearRoad = useCallback(() => {
    setSelectedRoad(null);
    setSelectedRoadPortions(null);
    setSelectedRoadDistance(null);
  }, []);

  // ---------------- Drawing affected geography ----------------

  const startDrawing = useCallback((mode) => {
    clearRegisteredIncident();
    setDrawMode((current) => (current === mode ? null : mode));
    setDrawVertexCount(0);
    // Entering a draw session clears any road selection so the drawn
    // shape — not a road — becomes the active selection.
    setNearestRoad(null);
    setSelectedRoad(null);
    setSelectedRoadPortions(null);
    setSelectedRoadDistance(null);
  }, [clearRegisteredIncident]);

  const handleDrawFinish = useCallback(
    (feature) => {
      clearRegisteredIncident();
      setDrawnFeature(feature);
      setDrawMode(null);
      setDrawVertexCount(0);
      setNearestRoad(null);

      // Select only the road portion(s) that the drawn line/area covers —
      // never the whole road.
      const portions = clipRoadPortions(roads.features || [], feature);
      setSelectedRoadPortions(
        portions && portions.length > 0
          ? { type: "FeatureCollection", features: portions }
          : null
      );
      setSelectedRoadDistance(
        portions && portions.length > 0
          ? portions.reduce((sum, p) => sum + featurePathMeters(p), 0)
          : null
      );
      if (portions && portions.length > 0) {
        setSelectedRoad(portions[0]);
      }
    },
    [roads, clearRegisteredIncident]
  );

  const handleDrawCancel = useCallback(() => {
    setDrawMode(null);
    setDrawVertexCount(0);
    setNearestRoad(null);
    setSelectedRoadPortions(null);
    setSelectedRoadDistance(null);
  }, []);

  const handleClearDrawing = useCallback(() => {
    clearRegisteredIncident();
    setDrawMode(null);
    setDrawnFeature(null);
    setDrawVertexCount(0);
    setSelectedRoad(null);
    setSelectedRoadPortions(null);
    setSelectedRoadDistance(null);
  }, [clearRegisteredIncident]);

  // Closes the incident-preview popup: clears the drawn shape and any road
  // selection so the map returns to its default idle state.
  const handleCloseIncidentPopup = useCallback(() => {
    handleClearDrawing();
    handleClearRoad();
  }, [handleClearDrawing, handleClearRoad]);

  // Escape cancels an active drawing session.
  useEffect(() => {
    if (!drawMode) return undefined;

    const onKeyDown = (e) => {
      if (e.key === "Escape") handleDrawCancel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawMode, handleDrawCancel]);

  // Close the mobile sidebar after choosing a search result.
  const onSelectSearchResult = useCallback(
    (result) => {
      handleSelectSearchResult(result);
      setSidebarOpen(false);
    },
    [handleSelectSearchResult]
  );

  const hasRoads = roads.features.length > 0;
  const showMapLoading = roadsLoading && !hasRoads;
  const showMapError = Boolean(roadsError) && !hasRoads && !roadsLoading;
  const noRoadsInViewport = !roadsLoading && !roadsError && roadsLoadedOnce && !hasRoads;

  return (
    <div className="am-shell">
      <Header onToggleSidebar={() => setSidebarOpen((open) => !open)} />

      <div className="am-main">
        <Sidebar
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          roadsLoading={roadsLoading}
          roadsError={roadsError}
          roadsLoaded={hasRoads}
          noRoadsInViewport={noRoadsInViewport}
          onRetryRoads={handleRetryRoads}
          onSelectSearchResult={onSelectSearchResult}
          selectedPoint={selectedPoint}
          onUseMyLocation={handleUseMyLocation}
          locationBusy={locationBusy}
          locationError={locationError}
          drawMode={drawMode}
          drawnFeature={drawnFeature}
          drawVertexCount={drawVertexCount}
          onStartDrawArea={() => startDrawing("polygon")}
          onStartDrawLine={() => startDrawing("line")}
          onFinishDraw={() => mapViewRef.current?.finishDraw()}
          onCancelDraw={handleDrawCancel}
          onClearDrawing={handleClearDrawing}
          nearestRoad={nearestRoad}
selectedRoad={selectedRoad}
            selectedRoadFeatures={selectedRoadPortions}
            selectedRoadDistance={selectedRoadDistance}
            onSelectRoad={handleSelectRoad}
            onClearRoad={handleClearRoad}
        />

        <div className="am-map-wrap">
          <MapView
            ref={mapViewRef}
            roads={roads}
            selectedPoint={selectedPoint}
            userLocation={userLocation}
nearestRoadFeature={nearestRoad?.feature || null}
            selectedRoad={selectedRoad}
            selectedRoadFeatures={selectedRoadPortions}
            selectedRoadDistance={selectedRoadDistance}
            incidentPreview={incidentPreview}
            incidentAffectedFeatures={incidentAffectedFeatures}
            registeredAreaFeatures={registeredAreaFeatures}
            registeredAffectedFeatures={registeredAffectedFeatures}
            previewBusy={previewBusy}
            previewError={previewError}
            onClosePreview={handleCloseIncidentPopup}
            onContinuePreview={handleContinuePreview}
            drawnFeature={drawnFeature}
            drawMode={drawMode}
            onMapClick={handleMapClick}
            onBoundsChange={handleBoundsChange}
            onMapReady={handleMapReady}
            onDrawFinish={handleDrawFinish}
            onDrawCancel={handleDrawCancel}
            onDrawVertexCount={setDrawVertexCount}
          />

          {showMapLoading && (
            <div className="am-map-status" role="status">
              Loading roads…
            </div>
          )}

          {showMapError && (
            <div className="am-map-status am-map-status--error" role="alert">
              Road data could not be loaded. Please check the backend connection.
            </div>
          )}

          {noRoadsInViewport && (
            <div className="am-map-status" role="status">
              No roads found in this viewport.
            </div>
          )}

          {registeredIncident && registeredPanelOpen && (
            <div className="am-incident-summary" role="status" aria-label="Registered incident summary">
              <div className="am-incident-summary__head">
                <span className="am-incident-summary__badge">Incident Registered Successfully</span>
                <button
                  type="button"
                  className="am-incident-summary__close"
                  aria-label="Dismiss incident summary"
                  onClick={() => setRegisteredPanelOpen(false)}
                >
                  ×
                </button>
              </div>
              <div className="am-incident-summary__grid">
                <div className="am-incident-summary__row">
                  <span>Incident ID</span>
                  <strong>#{registeredIncident.result?.id ?? "—"}</strong>
                </div>
                <div className="am-incident-summary__row">
                  <span>Incident Type</span>
                  <strong>{registeredIncident.result?.incident_type ?? "—"}</strong>
                </div>
                <div className="am-incident-summary__row">
                  <span>Severity</span>
                  <strong>{registeredIncident.result?.severity ?? "—"}</strong>
                </div>
                <div className="am-incident-summary__row">
                  <span>Affected Roads</span>
                  <strong>{registeredIncident.count ?? "—"}</strong>
                </div>
              </div>
              <ul className="am-incident-summary__checks">
                <li>Registered Incident Area — rendered on map</li>
                <li>Affected Roads — highlighted on map</li>
              </ul>
            </div>
          )}
        </div>
      </div>

      {incidentFlow && (
        <IncidentWizard
          step={incidentFlow}
          draft={incidentDraft}
          onChange={(patch) => setIncidentDraft((d) => ({ ...d, ...patch }))}
          errors={wizardErrors}
          busy={wizardBusy}
          registerError={wizardRegisterError}
          result={registerResult}
          affectedCount={incidentPreview?.count ?? null}
          onBack={() => {
            if (incidentFlow === "review") setIncidentFlow("details");
            else handleCloseWizard();
          }}
          onContinue={handleWizardContinue}
          onRegister={handleRegisterIncident}
          onClose={handleCloseWizard}
        />
      )}
    </div>
  );
};

export default AuthorityMap;