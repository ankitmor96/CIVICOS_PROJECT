import { MapPin } from "lucide-react";

const LocationPanel = ({ selectedPoint }) => {
  return (
    <section className="am-panel">
      <h2 className="am-panel__title">Selected Location</h2>
      {selectedPoint ? (
        <div className="am-location-coords">
          <MapPin size={15} className="am-location-coords__icon" aria-hidden="true" />
          <span>
            {selectedPoint.lon.toFixed(5)}, {selectedPoint.lat.toFixed(5)}
          </span>
        </div>
      ) : (
        <p className="am-hint">Click on the map or use My Location to select a point.</p>
      )}
    </section>
  );
};

export default LocationPanel;