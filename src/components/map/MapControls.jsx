import { LocateFixed, Square, Spline, Trash2, Check, X } from "lucide-react";

const MapControls = ({
  onUseMyLocation,
  locationBusy,
  locationError,
  drawMode,
  drawnFeature,
  drawVertexCount,
  onStartDrawArea,
  onStartDrawLine,
  onFinishDraw,
  onCancelDraw,
  onClearDrawing,
}) => {
  const minVertices = drawMode === "polygon" ? 3 : 2;

  return (
    <section className="am-panel">
      <h2 className="am-panel__title">Quick Actions</h2>

      <div className="am-quick-actions">
        <button type="button" className="am-btn am-btn--secondary" onClick={onUseMyLocation} disabled={locationBusy}>
          <LocateFixed size={15} />
          {locationBusy ? "Locating…" : "Use My Location"}
        </button>

        <button
          type="button"
          className={`am-btn am-btn--secondary${drawMode === "polygon" ? " is-active" : ""}`}
          onClick={onStartDrawArea}
        >
          <Square size={15} />
          Draw Area
        </button>

        <button
          type="button"
          className={`am-btn am-btn--secondary${drawMode === "line" ? " is-active" : ""}`}
          onClick={onStartDrawLine}
        >
          <Spline size={15} />
          Draw Line
        </button>

        <button
          type="button"
          className="am-btn am-btn--secondary"
          onClick={onClearDrawing}
          disabled={!drawMode && !drawnFeature}
        >
          <Trash2 size={15} />
          Clear Drawing
        </button>
      </div>

      {locationError && <p className="am-error-text">{locationError}</p>}

      {drawMode && (
        <div className="am-draw-status">
          <p className="am-draw-status__text">
            Drawing mode active — {drawMode === "polygon" ? "area" : "line"} · {drawVertexCount}{" "}
            point{drawVertexCount === 1 ? "" : "s"} (min {minVertices}). Click the map to add points.
          </p>
          <div className="am-draw-status__actions">
            <button
              type="button"
              className="am-btn am-btn--primary am-btn--sm"
              onClick={onFinishDraw}
              disabled={drawVertexCount < minVertices}
            >
              <Check size={14} />
              Finish
            </button>
            <button type="button" className="am-btn am-btn--secondary am-btn--sm" onClick={onCancelDraw}>
              <X size={14} />
              Cancel
            </button>
          </div>
        </div>
      )}

      {!drawMode && drawnFeature && (
        <p className="am-hint">
          {drawnFeature.properties?.label || "Affected geography"} drawn on the map
          {" · "}
          use Clear Drawing to remove it.
        </p>
      )}
    </section>
  );
};

export default MapControls;