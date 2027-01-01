import { ORDERS_API_URL } from "../lib/demoMode";
import { apiRequest } from "./client";

function upiRequest(path, options = {}) {
  return apiRequest(path, { ...options, baseUrl: ORDERS_API_URL });
}

export function createUpiOrder(payload) {
  return upiRequest("/upi-orders", { method: "POST", body: payload });
}

export function fetchUpiOrder(id, { signal } = {}) {
  return upiRequest(`/upi-orders/${encodeURIComponent(id)}`, { signal });
}

/** Tells the team the customer is sending the screenshot on WhatsApp. */
export function markUpiProofSent(id) {
  return upiRequest(`/upi-orders/${encodeURIComponent(id)}/proof`, {
    method: "POST",
    body: { method: "whatsapp" },
  });
}

/** UPI ID, account name and scanner picture shown to customers. */
export function fetchPaymentSettings({ signal } = {}) {
  return upiRequest("/payment-settings", { signal });
}

export function fetchAdminPaymentSettings(token) {
  return upiRequest("/admin/payment-settings", { token });
}

export function savePaymentSettings(settings, token) {
  return upiRequest("/admin/payment-settings", {
    method: "PUT",
    body: settings,
    token,
  });
}

/** All pages, because the screen searches and counts in the browser. */
export async function fetchAdminUpiOrders(token) {
  const items = [];
  let pagination;
  let page = 1;
  do {
    const data = await upiRequest(`/admin/upi-orders?page=${page}&limit=50`, {
      token,
    });
    items.push(...data.items);
    pagination = data.pagination;
    page += 1;
  } while (pagination?.hasNextPage);
  return { items };
}

export function fetchAdminUpiOrderById(id, token) {
  return upiRequest(`/admin/upi-orders/${encodeURIComponent(id)}`, { token });
}

export function confirmUpiOrder(id, token) {
  return upiRequest(`/admin/upi-orders/${encodeURIComponent(id)}/confirm`, {
    method: "POST",
    body: {},
    token,
  });
}

export function rejectUpiOrder(id, reason, token) {
  return upiRequest(`/admin/upi-orders/${encodeURIComponent(id)}/reject`, {
    method: "POST",
    body: { reason },
    token,
  });
}
