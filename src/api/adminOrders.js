import { ORDERS_API_URL } from "../lib/demoMode";
import { apiDownload, apiRequest } from "./client";

function ordersRequest(path, options) {
  return apiRequest(path, { ...options, baseUrl: ORDERS_API_URL });
}

function buildQuery(params = {}) {
  const searchParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      searchParams.set(key, String(value));
    }
  });
  const query = searchParams.toString();
  return query ? `?${query}` : "";
}

export function fetchAdminOrders(params = {}, token) {
  return ordersRequest(`/admin/orders${buildQuery(params)}`, { token });
}

/**
 * Server export — same filters as list. format: "xlsx".
 * @see docs/ADMIN_ORDERS_EXPORT_SCHEMA.md
 */
export function downloadAdminOrdersExport(params = {}, token) {
  const { format = "xlsx", ...filters } = params;
  return apiDownload(`/admin/orders/export${buildQuery({ format, ...filters })}`, {
    token,
    baseUrl: ORDERS_API_URL,
    fallbackFilename: `orders_export.${format}`,
  });
}

export function fetchAdminOrderById(id, token) {
  return ordersRequest(`/admin/orders/${id}`, { token });
}

export function updateAdminOrderStatus(id, payload, token) {
  return ordersRequest(`/admin/orders/${id}/status`, {
    method: "PUT",
    body: payload,
    token,
  });
}

/**
 * Admin role only. Returns the updated whatsappConfirmation.
 * confirmPossibleDuplicate: only after the admin agrees the customer may get it twice.
 */
export function resendWhatsAppConfirmation(
  id,
  { confirmPossibleDuplicate = false } = {},
  token,
) {
  return ordersRequest(`/admin/orders/${id}/whatsapp-confirmation/resend`, {
    method: "POST",
    body: confirmPossibleDuplicate ? { confirmPossibleDuplicate: true } : {},
    token,
  });
}

/** Create a manual / offline order from the admin panel. */
export function createAdminOrder(payload, token) {
  return ordersRequest("/admin/orders", {
    method: "POST",
    body: payload,
    token,
  });
}

/** Fixes a wrong number on one order. @see docs/ORDER_ACTIONS_BACKEND.md */
export function updateAdminOrderPhone(id, payload, token) {
  return ordersRequest(`/admin/orders/${id}/phone`, {
    method: "PUT",
    body: payload,
    token,
  });
}

/** Manually added orders only. */
export function deleteAdminOrder(id, token) {
  return ordersRequest(`/admin/orders/${id}`, { method: "DELETE", token });
}
