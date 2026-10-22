import axios from "axios";

const envBase = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1").replace(/\/+$/, "");

// Central Axios instance for general CIVICOS API calls (tenants, users, cities, auth).
const api = axios.create({
  baseURL: envBase,
  timeout: 15000,
  headers: {
    Accept: "application/json",
  },
});

// The FastAPI roads router is mounted at the app root (/roads/*, not /api/v1/roads/*).
// Derive the origin from the same .env variable so nothing is hard-coded in components.
const roadsBase = `${envBase.replace(/\/api\/v1$/, "")}/roads`;

const roadsApi = axios.create({
  baseURL: roadsBase,
  timeout: 20000,
  headers: {
    Accept: "application/json",
  },
});

// The incidents router is mounted at the app root too (/incidents/*).
const incidentsBase = `${envBase.replace(/\/api\/v1$/, "")}/incidents`;

const incidentsApi = axios.create({
  baseURL: incidentsBase,
  timeout: 20000,
  headers: {
    Accept: "application/json",
  },
});

export default api;
export { roadsApi, incidentsApi };