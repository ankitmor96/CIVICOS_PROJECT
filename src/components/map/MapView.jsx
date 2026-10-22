import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Map as MapLibreMap, NavigationControl, ScaleControl, Marker, Popup } from "maplibre-gl";
import { createRoot } from "react-dom/client";
import "maplibre-gl/dist/maplibre-gl.css";

const EMPTY_FC = { type: "FeatureCollection", features: [] };

// Keyless open-source base map (OpenFreeMap / OpenStreetMap).
const BASE_MAP_STYLE = "https://tiles.openfreemap.org/styles/liberty";

// Default view: Rajkot, Gujarat.
const DEFAULT_CENTER = [72.5797, 22.3039];
const DEFAULT_ZOOM = 12;

// Debounce so we do not hit /roads/viewport on every pan frame.
const VIEWPORT_DEBOUNCE_MS = 300;

const NAMED_ROAD_FILTER = ["all", ["!=", ["get", "name"], null], ["!=", ["get", "name"], ""]];

const UNNAMED_ROAD_FILTER = ["any", ["==", ["get", "name"], null], ["==", ["get", "name"], ""]];

function roadColorExpression() {
  return [
    "match",
    ["get", "highway_type"],
    "motorway",
    "#e8590c",
    "motorway_link",
    "#e8590c",
    "trunk",
    "#f08c00",
    "primary",
    "#f59f00",
    "secondary",
    "#1c7ed6",
    "tertiary",
    "#1c7ed6",
    "residential",
    "#3b5bdb",
    "living_street",
    "#9775fa",
    "service",
    "#74c0fc",
    "unclassified",
    "#74c0fc",
    "#5c7cfa",
  ];
}

function addSourcesAndLayers(map) {
  map.addSource("roads", { type: "geojson", data: EMPTY_FC });

  map.addLayer({
    id: "roads-line",
    type: "line",
    source: "roads",
    filter: NAMED_ROAD_FILTER,
    paint: {
      "line-color": roadColorExpression(),
      "line-width": 3,
      "line-opacity": 0.9,
    },
  });

  map.addLayer({
    id: "roads-unnamed",
    type: "line",
    source: "roads",
    filter: UNNAMED_ROAD_FILTER,
    paint: {
      "line-color": "#94a3b8",
      "line-width": 2,
      "line-opacity": 0.85,
    },
  });

  map.addLayer({
    id: "roads-label",
    type: "symbol",
    source: "roads",
    filter: NAMED_ROAD_FILTER,
    minzoom: 13,
    layout: {
      "text-field": ["get", "name"],
      "text-size": 11,
      "symbol-placement": "line",
      "text-rotation-alignment": "map",
      "text-pitch-alignment": "viewport",
      "text-optional": true,
    },
    paint: {
      "text-color": "#334155",
      "text-halo-color": "#ffffff",
      "text-halo-width": 1.2,
    },
  });

  map.addSource("nearest-road", { type: "geojson", data: EMPTY_FC });
  map.addLayer({
    id: "nearest-road-line",
    type: "line",
    source: "nearest-road",
    paint: {
      "line-color": "#f59e0b",
      "line-width": 5,
      "line-opacity": 0.9,
      "line-dasharray": [3, 2],
    },
  });

  // ---- Registered incident visualization (after POST /incidents) ----
  // These layers only exist for a registered incident: translucent red area
  // overlay + a very prominent red casing/inner highlight for every affected
  // road. They sit above the normal roads but below the selection/popup UI.
  map.addSource("registered-area", { type: "geojson", data: EMPTY_FC });
  map.addLayer({
    id: "registered-area-fill",
    type: "fill",
    source: "registered-area",
    filter: ["in", ["geometry-type"], ["literal", ["Polygon", "MultiPolygon"]]],
    paint: {
      "fill-color": "#dc2626",
      "fill-opacity": 0.18,
    },
  });
  map.addLayer({
    id: "registered-area-line",
    type: "line",
    source: "registered-area",
    filter: ["in", ["geometry-type"], ["literal", ["Polygon", "MultiPolygon"]]],
    paint: {
      "line-color": "#991b1b",
      "line-width": 3,
      "line-opacity": 0.95,
    },
  });

  map.addSource("registered-affected", { type: "geojson", data: EMPTY_FC });
  map.addLayer({
    id: "registered-affected-casing",
    type: "line",
    source: "registered-affected",
    paint: {
      "line-color": "#7f1d1d",
      "line-width": 14,
      "line-opacity": 0.6,
      "line-blur": 2,
    },
  });
  map.addLayer({
    id: "registered-affected-line",
    type: "line",
    source: "registered-affected",
    paint: {
      "line-color": "#ef4444",
      "line-width": 6,
      "line-opacity": 1,
    },
  });

  map.addSource("selected-road", { type: "geojson", data: EMPTY_FC });
  map.addLayer({
    id: "selected-road-line",
    type: "line",
    source: "selected-road",
    paint: {
      "line-color": "#e11d48",
      "line-width": 6,
      "line-opacity": 0.95,
    },
  });

  map.addSource("draw-shape", { type: "geojson", data: EMPTY_FC });
  map.addLayer({
    id: "draw-fill",
    type: "fill",
    source: "draw-shape",
    filter: ["==", ["geometry-type"], "Polygon"],
    paint: {
      "fill-color": "#dc2626",
      "fill-opacity": 0.18,
    },
  });
  map.addLayer({
    id: "draw-outline",
    type: "line",
    source: "draw-shape",
    paint: {
      "line-color": "#dc2626",
      "line-width": 3,
      "line-dasharray": [2, 1],
    },
  });

  map.addSource("draw-preview", { type: "geojson", data: EMPTY_FC });
  map.addLayer({
    id: "draw-preview-fill",
    type: "fill",
    source: "draw-preview",
    filter: ["==", ["geometry-type"], "Polygon"],
    paint: {
      "fill-color": "#dc2626",
      "fill-opacity": 0.15,
    },
  });
  map.addLayer({
    id: "draw-preview-line",
    type: "line",
    source: "draw-preview",
    filter: ["in", ["geometry-type"], ["literal", ["LineString", "Polygon"]]],
    paint: {
      "line-color": "#dc2626",
      "line-width": 2.5,
      "line-dasharray": [2, 1.5],
    },
  });
  map.addLayer({
    id: "draw-preview-points",
    type: "circle",
    source: "draw-preview",
    filter: ["==", ["geometry-type"], "Point"],
    paint: {
      "circle-color": "#ffffff",
      "circle-radius": 5,
      "circle-stroke-color": "#dc2626",
      "circle-stroke-width": 2,
    },
  });

  // Temporary incident-preview highlight: roads the backend calculated as
  // affected by the selected area. This layer does NOT modify the normal roads
  // layer — it is cleared as soon as the selection/preview is gone.
  map.addSource("affected-roads", { type: "geojson", data: EMPTY_FC });
  map.addLayer({
    id: "affected-roads-line",
    type: "line",
    source: "affected-roads",
    paint: {
      "line-color": "#f59e0b",
      "line-width": 5,
      "line-opacity": 0.95,
    },
  });
}

function featureCollection(feature) {
  return feature ? { type: "FeatureCollection", features: [feature] } : EMPTY_FC;
}

function formatDistance(m) {
  if (!Number.isFinite(m)) return "—";
  return m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${Math.round(m)} m`;
}

// Collects every [lon, lat] pair from a geometry and returns their centroid.
function collectCenter(geometry) {
  const pts = [];
  if (!geometry) return null;
  const walk = (c) => {
    if (Array.isArray(c)) {
      if (c.length === 2 && Number.isFinite(c[0]) && Number.isFinite(c[1])) pointsPush(pts, c);
      else c.forEach(walk);
    }
  };
  walk(geometry.coordinates);
  if (pts.length === 0) return null;
  let lon = 0;
  let lat = 0;
  for (const [x, y] of pts) {
    lon += x;
    lat += y;
  }
  return [lon / pts.length, lat / pts.length];
}

function pointsPush(pts, p) {
  pts.push(p);
}

// Form rendered inside the map popup when a road/shape is selected: read-only
// road details plus the live incident preview result from the backend. The
// "Continue" action opens the incident details wizard.
function PopupContent({ road, distance, preview, busy, error, onClose, onContinue }) {
  const props = road?.properties || {};
  const rows = [
    ["Road", props.name || "Unnamed Road"],
    ["Type", props.highway_type || "—"],
    ["OSM ID", props.osm_id || "—"],
    ["Distance", formatDistance(distance)],
    ["City", "Bhavnagar"],
  ];

  return (
    <div className="am-road-popup">
      <div className="am-road-popup__head">
        <strong>{props.name || "Unnamed Road"}</strong>
        <button type="button" className="am-road-popup__close" aria-label="Close preview" onClick={onClose}>
          ×
        </button>
      </div>
      <dl className="am-road-popup__rows">
        {rows.map(([k, v]) => (
          <div className="am-road-popup__row" key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>

      <div className="am-road-popup__preview">
        <div className="am-road-popup__preview-title">Incident Preview</div>
        {busy && <div className="am-road-popup__preview-status">Calculating affected roads…</div>}
        {!busy && error && <div className="am-road-popup__preview-status">{error}</div>}
        {!busy && !error && preview && (
          <>
            <div className="am-road-popup__preview-count">
              {preview.count} affected road{preview.count === 1 ? "" : "s"}
            </div>
            {preview.roads.length > 0 && (
              <ul className="am-road-popup__preview-list">
                {preview.roads.slice(0, 5).map((r) => (
                  <li key={r.id}>
                    <span className="am-road-popup__preview-name">{r.name || "Unnamed"}</span>
                    <span className="am-road-popup__preview-type">{r.highway_type || ""}</span>
                  </li>
                ))}
              </ul>
            )}
            <div className="am-road-popup__preview-actions">
              <button type="button" className="am-btn am-btn--primary am-btn--block" onClick={onContinue}>
                Continue — Incident Details
              </button>
            </div>
          </>
        )}
        {!busy && !error && !preview && (
          <div className="am-road-popup__preview-status">No incident preview yet.</div>
        )}
      </div>
    </div>
  );
}

// Interactive MapLibre map: base map, road layers from FastAPI,
// click/location markers, nearest & selected road highlights,
// and polygon/line drawing for affected geography.
const MapView = forwardRef(function MapView(
{
    roads,
    selectedPoint,
    userLocation,
    nearestRoadFeature,
    selectedRoad,
    selectedRoadFeatures,
    selectedRoadDistance,
    incidentPreview,
    incidentAffectedFeatures,
    registeredAreaFeatures,
    registeredAffectedFeatures,
    previewBusy,
    previewError,
    onClosePreview,
    onContinuePreview,
    drawnFeature,
    drawMode,
    onMapClick,
    onBoundsChange,
    onMapReady,
    onDrawFinish,
    onDrawCancel,
    onDrawVertexCount,
  },
  ref
) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const loadedRef = useRef(false);
  const verticesRef = useRef([]);
  const selectedMarkerRef = useRef(null);
  const userMarkerRef = useRef(null);
  const popupRef = useRef(null);
  const popupRootRef = useRef(null);

  // Always-fresh props for long-lived map event handlers.
  const propsRef = useRef({});
  propsRef.current = {
    roads,
    selectedPoint,
    userLocation,
    nearestRoadFeature,
    selectedRoad,
    selectedRoadFeatures,
    selectedRoadDistance,
    incidentPreview,
    incidentAffectedFeatures,
    registeredAreaFeatures,
    registeredAffectedFeatures,
    previewBusy,
    previewError,
    onClosePreview,
    onContinuePreview,
    drawnFeature,
    drawMode,
    onMapClick,
    onBoundsChange,
    onMapReady,
    onDrawFinish,
    onDrawCancel,
    onDrawVertexCount,
  };

  const [vertexCount, setVertexCount] = useState(0);

  const setSourceData = (sourceId, data) => {
    const map = mapRef.current;
    if (!map || !loadedRef.current) return;
    const source = map.getSource(sourceId);
    if (source) source.setData(data);
  };

  const syncRoads = () => setSourceData("roads", propsRef.current.roads || EMPTY_FC);
  const syncSelectedRoad = () => {
    const many = propsRef.current.selectedRoadFeatures;
    const single = propsRef.current.selectedRoad;
    setSourceData(
      "selected-road",
      many && Array.isArray(many.features) && many.features.length > 0
        ? many
        : featureCollection(single)
    );
  };
  const syncNearestRoad = () =>
    setSourceData("nearest-road", featureCollection(propsRef.current.nearestRoadFeature));
  const syncDrawnFeature = () =>
    setSourceData("draw-shape", featureCollection(propsRef.current.drawnFeature));
  const syncAffectedRoads = () =>
    setSourceData("affected-roads", propsRef.current.incidentAffectedFeatures || EMPTY_FC);
  const syncRegisteredArea = () =>
    setSourceData("registered-area", propsRef.current.registeredAreaFeatures || EMPTY_FC);
  const syncRegisteredAffected = () =>
    setSourceData("registered-affected", propsRef.current.registeredAffectedFeatures || EMPTY_FC);

  const syncMarkers = () => {
    const map = mapRef.current;
    if (!map) return;

    const nextSelected = propsRef.current.selectedPoint;
    if (selectedMarkerRef.current) {
      selectedMarkerRef.current.remove();
      selectedMarkerRef.current = null;
    }
    if (nextSelected) {
      const el = document.createElement("div");
      el.className = "am-marker am-marker--selected";
      el.setAttribute("aria-label", "Selected location");
      selectedMarkerRef.current = new Marker({ element: el, anchor: "bottom" })
        .setLngLat([nextSelected.lon, nextSelected.lat])
        .addTo(map);
    }

    const nextUser = propsRef.current.userLocation;
    if (userMarkerRef.current) {
      userMarkerRef.current.remove();
      userMarkerRef.current = null;
    }
    if (nextUser) {
      const el = document.createElement("div");
      el.className = "am-marker am-marker--user";
      el.setAttribute("aria-label", "Your location");
      userMarkerRef.current = new Marker({ element: el, anchor: "center" })
        .setLngLat([nextUser.lon, nextUser.lat])
        .addTo(map);
    }
  };

  const reportVertexCount = (count) => {
    setVertexCount(count);
    propsRef.current.onDrawVertexCount?.(count);
  };

  const renderPreview = () => {
    const verts = verticesRef.current;
    const mode = propsRef.current.drawMode;
    const features = [];

    if (verts.length >= 2) {
      features.push({
        type: "Feature",
        properties: {},
        geometry: { type: "LineString", coordinates: verts },
      });
    }
    if (mode === "polygon" && verts.length >= 3) {
      features.push({
        type: "Feature",
        properties: {},
        geometry: { type: "Polygon", coordinates: [[...verts, verts[0]]] },
      });
    }
    for (const v of verts) {
      features.push({
        type: "Feature",
        properties: {},
        geometry: { type: "Point", coordinates: v },
      });
    }

    setSourceData("draw-preview", { type: "FeatureCollection", features });
    reportVertexCount(verts.length);
  };

  const clearVertices = () => {
    verticesRef.current = [];
    setSourceData("draw-preview", EMPTY_FC);
    reportVertexCount(0);
  };

  const addVertex = (lngLat) => {
    const coords = [lngLat.lng, lngLat.lat];
    const verts = verticesRef.current;
    const last = verts[verts.length - 1];
    // Ignore duplicate points produced by double-click finishing.
    if (last && Math.abs(last[0] - coords[0]) < 1e-7 && Math.abs(last[1] - coords[1]) < 1e-7) {
      return;
    }
    verts.push(coords);
    renderPreview();
  };

  const finishDraw = () => {
    const mode = propsRef.current.drawMode;
    const verts = verticesRef.current;

    if (mode === "polygon" && verts.length >= 3) {
      const feature = {
        type: "Feature",
        properties: { kind: "affected-area", label: "Affected area" },
        geometry: { type: "Polygon", coordinates: [[...verts, verts[0]]] },
      };
      clearVertices();
      propsRef.current.onDrawFinish?.(feature);
      return true;
    }

    if (mode === "line" && verts.length >= 2) {
      const feature = {
        type: "Feature",
        properties: { kind: "affected-line", label: "Affected line" },
        geometry: { type: "LineString", coordinates: verts },
      };
      clearVertices();
      propsRef.current.onDrawFinish?.(feature);
      return true;
    }

    return false;
  };

  useImperativeHandle(
    ref,
    () => ({
      finishDraw,
      getBoundsParams: () => {
        const map = mapRef.current;
        if (!map) return null;
        const b = map.getBounds();
        return {
          minLon: b.getWest(),
          minLat: b.getSouth(),
          maxLon: b.getEast(),
          maxLat: b.getNorth(),
        };
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // ---- Map lifecycle (created once) ----
  useEffect(() => {
    const map = new MapLibreMap({
      container: containerRef.current,
      style: BASE_MAP_STYLE,
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      attributionControl: { compact: true },
    });

    map.addControl(new NavigationControl({ showCompass: true }), "top-right");
    map.addControl(new ScaleControl({ maxWidth: 120, unit: "metric" }), "bottom-left");

    mapRef.current = map;

    let moveTimer = null;
    const emitBounds = () => {
      const b = map.getBounds();
      propsRef.current.onBoundsChange?.({
        minLon: b.getWest(),
        minLat: b.getSouth(),
        maxLon: b.getEast(),
        maxLat: b.getNorth(),
      });
    };
    const scheduleBounds = () => {
      clearTimeout(moveTimer);
      moveTimer = setTimeout(emitBounds, VIEWPORT_DEBOUNCE_MS);
    };

    const handleLoad = () => {
      if (mapRef.current !== map) return;
      addSourcesAndLayers(map);
      loadedRef.current = true;
      syncRoads();
      syncSelectedRoad();
      syncNearestRoad();
      syncDrawnFeature();
      syncMarkers();
      // Re-render any in-progress drawing preview once sources are ready,
      // so points added before the style finished loading are not lost.
      if (propsRef.current.drawMode) {
        renderPreview();
        map.getCanvas().style.cursor = "crosshair";
        map.doubleClickZoom.disable();
      }
      emitBounds();
      propsRef.current.onMapReady?.(map);
    };

    const handleClick = (e) => {
      if (propsRef.current.drawMode) {
        addVertex(e.lngLat);
        return;
      }
      propsRef.current.onMapClick?.({ lon: e.lngLat.lng, lat: e.lngLat.lat });
    };

    const handleDoubleClick = (e) => {
      if (propsRef.current.drawMode) {
        e.preventDefault();
        finishDraw();
      }
    };

    map.on("load", handleLoad);
    map.on("click", handleClick);
    map.on("dblclick", handleDoubleClick);
    map.on("moveend", scheduleBounds);

    return () => {
      clearTimeout(moveTimer);
      map.off("load", handleLoad);
      map.off("click", handleClick);
      map.off("dblclick", handleDoubleClick);
      map.off("moveend", scheduleBounds);
      if (selectedMarkerRef.current) selectedMarkerRef.current.remove();
      if (userMarkerRef.current) userMarkerRef.current.remove();
      if (popupRef.current) popupRef.current.remove();
      if (popupRootRef.current) popupRootRef.current.unmount();
      selectedMarkerRef.current = null;
      userMarkerRef.current = null;
      popupRef.current = null;
      popupRootRef.current = null;
      loadedRef.current = false;
      mapRef.current = null;
      map.remove();
      propsRef.current.onMapReady?.(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- Keep sources in sync with props ----
  useEffect(syncRoads, [roads]);
  useEffect(syncSelectedRoad, [selectedRoad, selectedRoadFeatures]);
  useEffect(syncNearestRoad, [nearestRoadFeature]);
  useEffect(syncDrawnFeature, [drawnFeature]);
  useEffect(syncAffectedRoads, [incidentAffectedFeatures]);
  useEffect(syncRegisteredArea, [registeredAreaFeatures]);
  useEffect(syncRegisteredAffected, [registeredAffectedFeatures]);
  useEffect(syncMarkers, [selectedPoint, userLocation]);

  // ---- Incident preview popup (opens for the current road/shape selection) ----
  const popupAnchorRef = useRef(null);
  useEffect(() => {
    const map = mapRef.current;
    const pr = propsRef.current;
    const anchor = pr.selectedRoadFeatures?.features?.[0] || pr.selectedRoad || null;

    if (!anchor) {
      if (popupRef.current) {
        popupRef.current.remove();
        popupRef.current = null;
      }
      if (popupRootRef.current) {
        popupRootRef.current.unmount();
        popupRootRef.current = null;
      }
      popupAnchorRef.current = null;
      return;
    }

    const center = collectCenter(anchor.geometry);
    if (!center) return;

    const content = (
      <PopupContent
        road={anchor}
        distance={pr.selectedRoadDistance}
        preview={pr.incidentPreview}
        busy={pr.previewBusy}
        error={pr.previewError}
        onClose={pr.onClosePreview}
        onContinue={pr.onContinuePreview}
      />
    );

    // Same anchor as before: just re-render the form (busy/result updates).
    if (popupRef.current && popupAnchorRef.current === anchor) {
      popupRootRef.current?.render(content);
      return;
    }

    // Anchor changed (or popup not open yet): build a fresh popup.
    if (popupRef.current) {
      popupRef.current.remove();
      popupRef.current = null;
    }
    if (popupRootRef.current) {
      popupRootRef.current.unmount();
      popupRootRef.current = null;
    }
    popupAnchorRef.current = anchor;

    const el = document.createElement("div");
    popupRootRef.current = createRoot(el);
    popupRootRef.current.render(content);

    popupRef.current = new Popup({
      closeButton: false,
      closeOnClick: false,
      offset: 14,
      maxWidth: "340px",
    })
      .setLngLat(center)
      .setDOMContent(el)
      .addTo(map);
  }, [
    selectedRoad,
    selectedRoadFeatures,
    selectedRoadDistance,
    incidentPreview,
    previewBusy,
    previewError,
    onClosePreview,
    onContinuePreview,
  ]);

  // ---- Drawing mode ----
  useEffect(() => {
    const map = mapRef.current;
    verticesRef.current = [];
    setSourceData("draw-preview", EMPTY_FC);
    setVertexCount(0);
    propsRef.current.onDrawVertexCount?.(0);

    if (!map) return;
    if (drawMode) {
      map.getCanvas().style.cursor = "crosshair";
      map.doubleClickZoom.disable();
    } else {
      map.getCanvas().style.cursor = "";
      map.doubleClickZoom.enable();
    }
  }, [drawMode]);

  const minVertices = drawMode === "polygon" ? 3 : 2;
  const canFinish = vertexCount >= minVertices;

  return (
    <div className="am-map-view">
      <div ref={containerRef} className="am-map-container" />

      {drawMode && (
        <div className="am-draw-banner" role="status">
          <span className="am-draw-banner__text">
            <strong>{drawMode === "polygon" ? "Draw Area" : "Draw Line"}</strong>
            {" — "}
            {vertexCount} point{vertexCount === 1 ? "" : "s"}
            {vertexCount < minVertices ? ` (min ${minVertices})` : ""}
            {" · Click the map to add points"}
          </span>
          <button type="button" className="am-btn am-btn--banner" onClick={finishDraw} disabled={!canFinish}>
            Finish
          </button>
          <button
            type="button"
            className="am-btn am-btn--banner-ghost"
            onClick={() => propsRef.current.onDrawCancel?.()}
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  );
});

export default MapView;