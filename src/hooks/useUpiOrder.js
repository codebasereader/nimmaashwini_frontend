import { useEffect, useState } from "react";
import { fetchUpiOrder } from "../api/upiOrders";

const REVIEW_POLL_MS = 10_000;

/** A UPI order that re-checks itself while the team is verifying the payment. */
export function useUpiOrder(id) {
  const [result, setResult] = useState({ id: null, order: null, error: null });
  const order = result.id === id ? result.order : null;
  const error = result.id === id ? result.error : null;
  const waiting = order?.status === "under_review";

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const next = await fetchUpiOrder(id, { signal: controller.signal });
        setResult({ id, order: next, error: null });
      } catch (loadError) {
        if (controller.signal.aborted) return;
        // A failed re-check must not replace an order already on screen.
        setResult((prev) =>
          prev.id === id && prev.order
            ? prev
            : { id, order: null, error: loadError },
        );
      }
    };
    const loadIfVisible = () => {
      if (document.visibilityState === "visible") load();
    };

    load();
    if (waiting) {
      const timer = window.setInterval(loadIfVisible, REVIEW_POLL_MS);
      document.addEventListener("visibilitychange", loadIfVisible);
      controller.signal.addEventListener("abort", () => {
        window.clearInterval(timer);
        document.removeEventListener("visibilitychange", loadIfVisible);
      });
    }
    return () => controller.abort();
  }, [id, waiting]);

  const setOrder = (next) => setResult({ id, order: next, error: null });
  return { order, error, setOrder };
}
