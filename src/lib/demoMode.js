import { API_URL } from "../../config.js";

/**
 * Local only: orders, customers, UPI payments and payment settings come from
 * dev/upiDemoServer.js, so testing never touches real ones.
 */
export const DEMO_ORDERS =
  import.meta.env.DEV && import.meta.env.VITE_DEMO_ORDERS === "true";

export const ORDERS_API_URL = DEMO_ORDERS ? "/demo-api" : API_URL;
