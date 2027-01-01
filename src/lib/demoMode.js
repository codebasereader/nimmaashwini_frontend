import { API_URL, UPI_API_URL } from "../../config.js";

/** Local only: orders and customers come from dev/upiDemoServer.js. */
export const DEMO_ORDERS =
  import.meta.env.DEV && import.meta.env.VITE_DEMO_ORDERS === "true";

export const ORDERS_API_URL = DEMO_ORDERS ? UPI_API_URL : API_URL;

/**
 * Delete, change number, resend for every order, and live viewer counts need
 * endpoints the backend doesn't have yet. Set to true once it does.
 * See docs/BACKEND_TODO.md
 */
export const ORDER_TOOLS_ENABLED = DEMO_ORDERS;
export const VIEWER_COUNT_ENABLED = DEMO_ORDERS;
