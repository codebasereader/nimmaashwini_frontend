import { useEffect, useState } from "react";
import { pingProductViewer } from "../api/productViewers";
import { VIEWER_COUNT_ENABLED } from "../lib/demoMode";

const PING_MS = 30_000;
const VISITOR_KEY = "ashwini_visitor_id";

/** Random per browser tab session; it says nothing about who the visitor is. */
function getVisitorId() {
  try {
    const saved = sessionStorage.getItem(VISITOR_KEY);
    if (saved) return saved;
    const id = crypto.randomUUID();
    sessionStorage.setItem(VISITOR_KEY, id);
    return id;
  } catch {
    return null;
  }
}

/** Real visitors on this product: { now, today }, or null while unknown. */
export function useProductViewers(slug) {
  const [result, setResult] = useState(null);

  useEffect(() => {
    const visitorId = VIEWER_COUNT_ENABLED && slug ? getVisitorId() : null;
    if (!visitorId) return undefined;
    let active = true;
    const ping = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const counts = await pingProductViewer(slug, visitorId);
        if (active) setResult({ slug, counts });
      } catch {
        // Keep the page quiet; the count is only extra information.
      }
    };
    ping();
    const timer = window.setInterval(ping, PING_MS);
    document.addEventListener("visibilitychange", ping);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", ping);
    };
  }, [slug]);

  return result?.slug === slug ? result.counts : null;
}
