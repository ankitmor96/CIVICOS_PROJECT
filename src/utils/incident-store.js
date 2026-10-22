const STORAGE_KEY = "civicos_incident_previews";

// Incident preview reports are saved locally (no backend write endpoint
// exists yet), so they are kept in localStorage under one array.
export function loadIncidentPreviews() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

// Adds a report to the front of the list and caps the total count.
export function addIncidentPreview(entry, cap = 100) {
  const arr = loadIncidentPreviews();
  arr.unshift(entry);
  if (arr.length > cap) arr.length = cap;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(arr));
  } catch {
    // Ignore storage quota / private-mode failures.
  }
  return arr;
}

export function clearIncidentPreviews() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore.
  }
}