import axios from "axios";

// One shared connection to the Django backend.
// The address comes from the .env file, so we never hardcode it.
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
});

// Send the admin's login token with every request.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("sf_token");
  if (token) config.headers.Authorization = `Token ${token}`;
  return config;
});

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const serverAsleep = (error) => !error.response || [502, 503, 504].includes(error.response.status);

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;
    const isRead = config && ["get", "head"].includes((config.method || "").toLowerCase());

    // The free server sleeps when idle and needs up to a minute to wake up.
    // For page loads (GET), try again every 6 seconds instead of showing an error.
    if (isRead && serverAsleep(error) && (config._tries || 0) < 10) {
      config._tries = (config._tries || 0) + 1;
      await wait(6000);
      return api(config);
    }

    // If the token is no longer valid, sign out and go to the login page.
    const onLoginPage = window.location.pathname === "/admin/login";
    if (error.response?.status === 401 && !onLoginPage) {
      localStorage.removeItem("sf_token");
      window.location.href = "/admin/login";
    }
    return Promise.reject(error);
  }
);

// Turns a Django error response into one readable sentence.
export function errorMessage(error) {
  const data = error.response?.data;
  if (!data) return "Can't reach the server. It may be waking up, so wait a minute and try again.";
  if (typeof data.detail === "string") return data.detail;
  const first = Object.values(data)[0];
  return Array.isArray(first) ? first[0] : String(first);
}

export default api;
