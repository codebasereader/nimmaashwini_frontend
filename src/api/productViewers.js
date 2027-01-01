import { ORDERS_API_URL } from "../lib/demoMode";
import { apiRequest } from "./client";

/** Counts this visitor and returns { now, today }. @see docs/PRODUCT_VIEWERS_BACKEND.md */
export function pingProductViewer(slug, visitorId) {
  return apiRequest(`/product-viewers/${encodeURIComponent(slug)}`, {
    method: "POST",
    body: { visitorId },
    baseUrl: ORDERS_API_URL,
  });
}
