import { ORDERS_API_URL } from "../lib/demoMode";
import { apiRequest } from "./client";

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

/** List customers (phone-keyed CRM). */
export function fetchCustomers(params = {}, token) {
  return ordersRequest(`/admin/customers${buildQuery(params)}`, { token });
}

/** Full customer profile + orders + product aggregates. */
export function fetchCustomerById(id, token) {
  return ordersRequest(`/admin/customers/${id}`, { token });
}

/** Idempotent rebuild of customers from existing orders. */
export function backfillCustomers(token) {
  return ordersRequest("/admin/customers/backfill", {
    method: "POST",
    token,
  });
}

/** Changes the number on the customer and on all their orders. */
export function updateCustomerPhone(id, payload, token) {
  return ordersRequest(`/admin/customers/${id}/phone`, {
    method: "PUT",
    body: payload,
    token,
  });
}
