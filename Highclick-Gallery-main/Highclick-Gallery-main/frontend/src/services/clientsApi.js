import api from "./api";

// Studio side: get (or create) a client's portal link, or replace it with a new one.
export const getPortalToken = (clientId) =>
  api.get(`/admin/clients/${clientId}/portal/`).then((r) => r.data.token);
export const resetPortalToken = (clientId) =>
  api.post(`/admin/clients/${clientId}/portal/reset/`).then((r) => r.data.token);

// Deletes a client with all their galleries and photos.
export const deleteClient = (clientId) => api.delete(`/admin/clients/${clientId}/`);

// Removes clients that have no galleries, so the dashboard count is accurate.
export const cleanupClients = () => api.post("/admin/clients/cleanup/").then((r) => r.data);
