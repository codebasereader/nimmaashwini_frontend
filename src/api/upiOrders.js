import { UPI_API_URL } from "../../config.js";
import { apiRequest } from "./client";

function upiRequest(path, options = {}) {
  return apiRequest(path, { ...options, baseUrl: UPI_API_URL });
}

export function createUpiOrder(payload) {
  return upiRequest("/upi-orders", { method: "POST", body: payload });
}

export function fetchUpiOrder(id, { signal } = {}) {
  return upiRequest(`/upi-orders/${encodeURIComponent(id)}`, { signal });
}

/** @param {{ method: "upload" | "whatsapp", screenshot?: string, utr?: string }} payload */
export function submitUpiProof(id, payload) {
  return upiRequest(`/upi-orders/${encodeURIComponent(id)}/proof`, {
    method: "POST",
    body: payload,
  });
}

export function fetchAdminUpiOrders(token) {
  return upiRequest("/admin/upi-orders", { token });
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
