import { useState } from "react";
import { Search, X } from "lucide-react";
import { searchRoads } from "../../api/roads";
import { parseSearchResults, searchPlacesFallback } from "../../utils/search";

const SearchBox = ({ onSelectResult }) => {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searched, setSearched] = useState(false);

  const runSearch = async (event) => {
    event.preventDefault();
    const q = query.trim();

    if (!q) {
      setResults([]);
      setSearched(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    setSearched(true);

    try {
      const res = await searchRoads(q);
      let items = parseSearchResults(res.data);

      if (items.length === 0) {
        try {
          items = await searchPlacesFallback(q);
        } catch {
          items = [];
        }
      }

      setResults(items);
    } catch {
      // Backend unavailable — fall back to the public place geocoder.
      try {
        const items = await searchPlacesFallback(q);
        setResults(items);
      } catch {
        setResults([]);
        setError("Search could not be completed. Please check the backend connection.");
      }
    } finally {
      setLoading(false);
    }
  };

  const clearSearch = () => {
    setQuery("");
    setResults([]);
    setError(null);
    setSearched(false);
  };

  return (
    <section className="am-panel">
      <h2 className="am-panel__title">Search</h2>
      <form className="am-search-box" onSubmit={runSearch}>
        <div className="am-search-box__row">
          <div className="am-search-box__input-wrap">
            <Search size={15} className="am-search-box__icon" aria-hidden="true" />
            <input
              type="search"
              className="am-search-box__input"
              placeholder="Search road, place or area..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search road, place or area"
            />
            {query && (
              <button
                type="button"
                className="am-search-box__clear"
                onClick={clearSearch}
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>
          <button type="submit" className="am-btn am-btn--primary" disabled={loading}>
            Search
          </button>
        </div>
      </form>

      {loading && <p className="am-hint">Searching…</p>}
      {error && <p className="am-error-text">{error}</p>}
      {!loading && !error && searched && results.length === 0 && (
        <p className="am-hint">No results found.</p>
      )}

      {results.length > 0 && (
        <ul className="am-result-list">
          {results.map((result, index) => (
            <li key={`${result.label}-${result.osmId ?? index}-${index}`}>
              <button type="button" className="am-result-list__item" onClick={() => onSelectResult(result)}>
                <span className="am-result-list__label">{result.label}</span>
                <span className="am-result-list__meta">
                  {result.kind === "place" ? "Place" : "Road"}
                  {result.highwayType ? ` · ${result.highwayType}` : ""}
                  {result.lon != null && result.lat != null
                    ? ` · ${result.lon.toFixed(4)}, ${result.lat.toFixed(4)}`
                    : ""}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default SearchBox;