import { motion } from "motion/react";
import { useEffect, useState } from "react";

// Measured from the start of the page load, so a slow download shortens the
// logo screen instead of adding to it.
const TARGET_EXIT_MS = 1400;
const MIN_VISIBLE_MS = 350;
const EXIT_DURATION_MS = 250;

function getVisibleDuration() {
  return Math.max(MIN_VISIBLE_MS, TARGET_EXIT_MS - performance.now());
}

export default function LogoLoader({ onComplete }) {
  const [progress, setProgress] = useState(0);
  const [exiting, setExiting] = useState(false);
  const [visibleMs] = useState(getVisibleDuration);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    let rafId = 0;
    const start = performance.now();

    const tick = (now) => {
      const elapsed = now - start;
      const next = Math.min(
        100,
        Math.round((elapsed / visibleMs) * 100),
      );
      setProgress(next);

      if (next < 100) rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      document.body.style.overflow = previousOverflow;
    };
  }, [visibleMs]);

  // Timers, not animation callbacks: a stalled animation must never keep
  // customers out of the site.
  useEffect(() => {
    const exitTimer = window.setTimeout(() => setExiting(true), visibleMs);
    const doneTimer = window.setTimeout(
      onComplete,
      visibleMs + EXIT_DURATION_MS,
    );
    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete, visibleMs]);

  return (
    <motion.div
      className="logo-loader fixed inset-0 z-[500] flex items-center justify-center bg-cream-100"
      initial={false}
      animate={{ opacity: exiting ? 0 : 1 }}
      transition={{ duration: EXIT_DURATION_MS / 1000, ease: [0.4, 0, 0.2, 1] }}
    >
      <div className="flex w-full max-w-md flex-col items-center px-6 sm:max-w-lg">
        <motion.img
          src="/anp_logo_sm.webp"
          alt="Nimma Ashwini"
          className="h-44 w-auto object-contain sm:h-56 lg:h-64"
          initial={{ opacity: 0, scale: 0.92, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
        />

        <div className="mt-10 w-full sm:mt-12">
          <div
            className="logo-loader-track h-1.5 w-full overflow-hidden rounded-full"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
            aria-label="Loading"
          >
            <motion.div
              className="logo-loader-fill h-full rounded-full"
              initial={{ width: "0%" }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.15, ease: "linear" }}
            />
          </div>

          <p className="mt-3 text-center text-caption font-semibold tracking-[0.2em] text-olive-700 uppercase">
            {progress}%
          </p>
        </div>
      </div>
    </motion.div>
  );
}
