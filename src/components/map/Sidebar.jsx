import SearchBox from "./SearchBox.jsx";
import MapControls from "./MapControls.jsx";
import LocationPanel from "./LocationPanel.jsx";
import RoadPanel from "./RoadPanel.jsx";

const Sidebar = ({
  open,
  onClose,
  roadsLoading,
  roadsError,
  onRetryRoads,
  onSelectSearchResult,
  selectedPoint,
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
  nearestRoad,
  selectedRoad,
  selectedRoadDistance,
  onSelectRoad,
  onClearRoad,
  roadsLoaded,
  noRoadsInViewport,
}) => {
  return (
    <>
      {open && (
        <button type="button" className="am-sidebar-backdrop" onClick={onClose} aria-label="Close sidebar" />
      )}

      <aside className={`am-sidebar${open ? " is-open" : ""}`} aria-label="Map tools and information">
        {roadsLoading && <div className="am-status am-status--loading">Loading roads…</div>}

        {noRoadsInViewport && (
          <div className="am-status am-status--info">No roads found in this viewport.</div>
        )}

        {roadsError && (
          <div className="am-status am-status--error">
            <p>{roadsError}</p>
            <button type="button" className="am-btn am-btn--secondary am-btn--sm" onClick={onRetryRoads}>
              Retry
            </button>
          </div>
        )}

        <SearchBox onSelectResult={onSelectSearchResult} />

        <MapControls
          onUseMyLocation={onUseMyLocation}
          locationBusy={locationBusy}
          locationError={locationError}
          drawMode={drawMode}
          drawnFeature={drawnFeature}
          drawVertexCount={drawVertexCount}
          onStartDrawArea={onStartDrawArea}
          onStartDrawLine={onStartDrawLine}
          onFinishDraw={onFinishDraw}
          onCancelDraw={onCancelDraw}
          onClearDrawing={onClearDrawing}
        />

        <LocationPanel selectedPoint={selectedPoint} />

        <RoadPanel
          hasSelectedPoint={Boolean(selectedPoint)}
          roadsLoaded={roadsLoaded}
          roadsLoading={roadsLoading}
          nearestRoad={nearestRoad}
          selectedRoad={selectedRoad}
          selectedRoadDistance={selectedRoadDistance}
          onSelectRoad={onSelectRoad}
          onClearRoad={onClearRoad}
        />
      </aside>
    </>
  );
};

export default Sidebar;