import { useCallback, useEffect, useState } from "react";
import { fetchOrderConfirmation } from "../api/orders";

const FAST_POLL_MS = 3000;
const SLOW_POLL_MS = 10000;
const FAST_WINDOW_MS = 60 * 1000;
const GIVE_UP_MS = 5 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 15000;

function viewFromPaymentStatus(paymentStatus) {
  const status = String(paymentStatus || "").toUpperCase();
  if (status === "COMPLETED") return "success";
  if (status === "FAILED" || status === "EXPIRED") return "failed";
  return "pending";
}

/**
 * Payment outcome for an order, read from the backend and never from the URL.
 * PhonePe's webhook can settle a payment after the customer lands here, so an
 * unsettled order is re-checked for up to five minutes.
 *
 * view: loading | success | pending | failed | timeout | notfound
 */
export function usePaymentResult(merchantOrderId) {
  const [result, setResult] = useState({ id: "", view: "loading", order: null });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!merchantOrderId) return undefined;

    const startedAt = Date.now();
    let timer = 0;
    let stopped = false;
    let inFlight = false;

    const update = (view, order) => {
      setResult((prev) => ({
        id: merchantOrderId,
        view,
        order: order ?? (prev.id === merchantOrderId ? prev.order : null),
      }));
    };

    const scheduleNext = () => {
      const elapsed = Date.now() - startedAt;
      if (elapsed >= GIVE_UP_MS) {
        stopped = true;
        update("timeout");
        return;
      }
      // While hidden, wait for visibilitychange instead of polling.
      if (document.visibilityState === "hidden") return;
      timer = window.setTimeout(
        check,
        elapsed < FAST_WINDOW_MS ? FAST_POLL_MS : SLOW_POLL_MS,
      );
    };

    async function check() {
      if (stopped || inFlight) return;
      inFlight = true;
      try {
        const order = await fetchOrderConfirmation(merchantOrderId, {
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        if (stopped) return;
        const view = viewFromPaymentStatus(order?.paymentStatus);
        update(view, order);
        if (view === "pending") scheduleNext();
        else stopped = true;
      } catch (error) {
        if (stopped) return;
        if (error.status === 404 || error.status === 400) {
          stopped = true;
          update("notfound");
          return;
        }
        // Network blip or busy server: the outcome is unknown, so keep asking.
        update("pending");
        scheduleNext();
      } finally {
        inFlight = false;
      }
    }

    const handleVisibility = () => {
      if (document.visibilityState !== "visible") {
        window.clearTimeout(timer);
        return;
      }
      window.clearTimeout(timer);
      check();
    };

    document.addEventListener("visibilitychange", handleVisibility);
    check();

    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [merchantOrderId, attempt]);

  const refresh = useCallback(() => setAttempt((value) => value + 1), []);

  if (!merchantOrderId) return { view: "notfound", order: null, refresh };
  if (result.id !== merchantOrderId) {
    return { view: "loading", order: null, refresh };
  }
  return { view: result.view, order: result.order, refresh };
}
