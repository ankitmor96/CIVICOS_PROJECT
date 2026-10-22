import { Route } from "lucide-react";
import { formatDistance } from "../../utils/geo";

function roadName(feature) {
  const name = feature?.properties?.name;
  return name && String(name).trim() ? String(name) : "Unnamed Road";
}

const RoadMeta = ({ feature }) => {
  const { osm_id: osmId, highway_type: highwayType } = feature?.properties || {};

  return (
    <dl className="am-meta-list">
      <div className="am-meta-list__row">
        <dt>OSM ID</dt>
        <dd>{osmId != null && osmId !== "" ? osmId : "—"}</dd>
      </div>
      <div className="am-meta-list__row">
        <dt>Type</dt>
        <dd>
          {highwayType ? String(highwayType).charAt(0).toUpperCase() + String(highwayType).slice(1) : "Unknown"}
        </dd>
      </div>
    </dl>
  );
};

const RoadPanel = ({
  hasSelectedPoint,
  roadsLoaded,
  roadsLoading,
  nearestRoad,
  selectedRoad,
  selectedRoadDistance,
  onSelectRoad,
  onClearRoad,
}) => {
  const isSelected = Boolean(
    selectedRoad &&
      nearestRoad &&
      (selectedRoad === nearestRoad.feature ||
        (selectedRoad.properties?.osm_id != null &&
          selectedRoad.properties?.osm_id === nearestRoad.feature?.properties?.osm_id))
  );

  return (
    <>
      <section className="am-panel">
        <h2 className="am-panel__title">Nearest Road</h2>

        {!hasSelectedPoint && <p className="am-hint">Select a location to find the nearest road.</p>}

        {hasSelectedPoint && roadsLoading && !nearestRoad && <p className="am-hint">Loading roads…</p>}

        {hasSelectedPoint &&
          !roadsLoading &&
          !nearestRoad &&
          (roadsLoaded ? (
            <p className="am-hint">No nearby road found in the current view.</p>
          ) : (
            <p className="am-hint">Road data is not available yet.</p>
          ))}

        {nearestRoad && (
          <div className="am-road-card">
            <div className="am-road-card__name">
              <Route size={15} aria-hidden="true" />
              <span>{roadName(nearestRoad.feature)}</span>
            </div>
            <RoadMeta feature={nearestRoad.feature} />
            <p className="am-road-card__distance">
              Distance: <strong>{formatDistance(nearestRoad.distance)}</strong>
            </p>
            <button
              type="button"
              className="am-btn am-btn--primary am-btn--block"
              onClick={onSelectRoad}
              disabled={Boolean(isSelected)}
            >
              {isSelected ? "Road Selected" : "Select Road"}
            </button>
          </div>
        )}
      </section>

      {selectedRoad && (
        <section className="am-panel am-panel--selected">
          <h2 className="am-panel__title am-panel__title--accent">Selected Road</h2>
          <div className="am-road-card__name am-road-card__name--selected">
            <span>{roadName(selectedRoad)}</span>
          </div>
          <RoadMeta feature={selectedRoad} />
          <p className="am-road-card__distance">
            Distance: <strong>{formatDistance(selectedRoadDistance)}</strong>
          </p>
          <button type="button" className="am-btn am-btn--secondary am-btn--block" onClick={onClearRoad}>
            Clear Selection
          </button>
        </section>
      )}
    </>
  );
};

export default RoadPanel;