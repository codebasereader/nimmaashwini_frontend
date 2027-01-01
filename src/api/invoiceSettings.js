import { ORDERS_API_URL } from "../lib/demoMode";
import { apiRequest } from "./client";

export function fetchInvoiceSettings(token) {
  return apiRequest("/admin/invoice-settings", {
    token,
    baseUrl: ORDERS_API_URL,
  });
}

export function updateInvoiceSettings(payload, token) {
  return apiRequest("/admin/invoice-settings", {
    method: "PUT",
    body: payload,
    token,
    baseUrl: ORDERS_API_URL,
  });
}
