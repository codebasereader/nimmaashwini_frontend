import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { iconProps } from "../../lib/icons";
import {
  addDays,
  addMonths,
  formatDate,
  getMonthDays,
  MONTHS,
  todayISO,
  WEEKDAYS,
} from "../lib/calendar";

const NAV_BUTTON =
  "focus-ring flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800 transition-colors hover:bg-emerald-700 hover:text-white";

const KEY_STEPS = {
  ArrowLeft: (date) => addDays(date, -1),
  ArrowRight: (date) => addDays(date, 1),
  ArrowUp: (date) => addDays(date, -7),
  ArrowDown: (date) => addDays(date, 7),
  PageUp: (date) => addMonths(date, -1),
  PageDown: (date) => addMonths(date, 1),
};

function Calendar({ value, min, range, clearable, onPick }) {
  // The day the keyboard is on; its month is the one shown.
  const [cursor, setCursor] = useState(value || todayISO());
  const gridRef = useRef(null);
  const moveFocus = useRef(true);
  const today = todayISO();
  const [year, month] = cursor.split("-").map(Number);
  const isBlocked = (date) => Boolean(min && date < min);

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    gridRef.current
      ?.querySelector(`[data-date="${cursor}"]`)
      ?.focus({ preventScroll: true });
  }, [cursor]);

  const goTo = (nextYear, nextMonth) =>
    setCursor(`${nextYear}-${String(nextMonth).padStart(2, "0")}-01`);

  const firstYear = Math.min(year, Number(today.slice(0, 4)) - 10);
  const lastYear = Math.max(year, Number(today.slice(0, 4)) + 1);

  const getDayClass = (date) => {
    if (date === value) return "bg-emerald-700 font-bold text-white";
    if (date === range?.from || date === range?.to) {
      return "bg-emerald-200 font-bold text-emerald-900 hover:bg-emerald-300";
    }
    if (range?.from && range?.to && date > range.from && date < range.to) {
      return "bg-emerald-50 text-emerald-900 hover:bg-emerald-200";
    }
    if (date === today) {
      return "font-bold text-emerald-800 ring-1 ring-emerald-700 ring-inset hover:bg-emerald-100";
    }
    return date.slice(0, 7) === cursor.slice(0, 7)
      ? "text-brown-900 hover:bg-emerald-100"
      : "text-brown-400 hover:bg-emerald-50";
  };

  return (
    <>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setCursor(addMonths(cursor, -1))}
          aria-label="Previous month"
          className={NAV_BUTTON}
        >
          <ChevronLeft {...iconProps(18)} />
        </button>
        <select
          value={month}
          onChange={(event) => goTo(year, Number(event.target.value))}
          aria-label="Month"
          className="admin-select focus-ring"
        >
          {MONTHS.map((name, index) => (
            <option key={name} value={index + 1}>
              {name.slice(0, 3)}
            </option>
          ))}
        </select>
        <select
          value={year}
          onChange={(event) => goTo(Number(event.target.value), month)}
          aria-label="Year"
          className="admin-select focus-ring"
        >
          {Array.from({ length: lastYear - firstYear + 1 }, (_, index) => (
            <option key={index} value={lastYear - index}>
              {lastYear - index}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setCursor(addMonths(cursor, 1))}
          aria-label="Next month"
          className={NAV_BUTTON}
        >
          <ChevronRight {...iconProps(18)} />
        </button>
      </div>

      <div className="mt-3 grid grid-cols-7 text-center text-xs font-bold text-emerald-800">
        {WEEKDAYS.map((day) => (
          <span key={day} className="py-1.5">
            {day}
          </span>
        ))}
      </div>
      <div
        ref={gridRef}
        className="grid grid-cols-7 gap-y-1"
        onKeyDown={(event) => {
          const step = KEY_STEPS[event.key];
          if (!step) return;
          event.preventDefault();
          moveFocus.current = true;
          setCursor(step(cursor));
        }}
      >
        {getMonthDays(year, month).map((date) => (
          <button
            key={date}
            type="button"
            data-date={date}
            tabIndex={date === cursor ? 0 : -1}
            aria-label={formatDate(date)}
            aria-pressed={date === value}
            aria-current={date === today ? "date" : undefined}
            aria-disabled={isBlocked(date)}
            onClick={() => {
              if (!isBlocked(date)) onPick(date);
            }}
            className={`focus-ring h-9 rounded-lg text-sm tabular-nums transition-colors aria-disabled:cursor-not-allowed aria-disabled:opacity-35 ${getDayClass(date)}`}
          >
            {Number(date.slice(8))}
          </button>
        ))}
      </div>

      <div className="mt-3 flex justify-between gap-2 border-t border-cream-300 pt-3">
        {clearable && value ? (
          <button
            type="button"
            onClick={() => onPick("")}
            className="row-btn row-btn-red focus-ring"
          >
            Clear
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={() => onPick(today)}
          disabled={isBlocked(today)}
          className="row-btn row-btn-green focus-ring"
        >
          Today
        </button>
      </div>
    </>
  );
}

/**
 * Date field with its own calendar, because the browser's can't be styled.
 * Dates are "YYYY-MM-DD" strings, as in <input type="date">.
 * `range`: { from, to } to shade between two dates.
 */
export default function AdminDatePicker({
  value,
  onChange,
  min,
  range,
  clearable = false,
  plain = false,
  label = "Date",
  className = "",
}) {
  const id = useId();
  const buttonRef = useRef(null);
  const panelRef = useRef(null);
  const [open, setOpen] = useState(false);

  // The panel is in the browser's top layer, so it must be placed by hand.
  useEffect(() => {
    if (!open) return undefined;
    const panel = panelRef.current;
    const place = () => {
      const button = buttonRef.current.getBoundingClientRect();
      const { offsetWidth: width, offsetHeight: height } = panel;
      const below = button.bottom + 6;
      const fits = below + height <= window.innerHeight - 8;
      const top = fits ? below : button.top - height - 6;
      const left = Math.min(button.left, document.documentElement.clientWidth - width - 8);
      panel.style.top = `${Math.max(8, Math.min(top, window.innerHeight - height - 8))}px`;
      panel.style.left = `${Math.max(8, left)}px`;
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        popoverTarget={id}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`${label}: ${value ? formatDate(value) : "not chosen"}`}
        className={`focus-ring flex items-center gap-2 text-body-sm font-medium whitespace-nowrap transition-colors ${
          plain
            ? "rounded-md px-2 py-1.5 hover:bg-emerald-100"
            : "w-full justify-between rounded-lg border border-olive-200 bg-white px-3.5 py-2.5 hover:border-emerald-700 hover:bg-emerald-50"
        } ${open ? "bg-emerald-100" : ""} ${value ? "text-brown-900" : "text-brown-500"} ${className}`}
      >
        {value ? formatDate(value) : "Choose date"}
        <CalendarDays {...iconProps(16)} className="shrink-0 text-emerald-700" />
      </button>
      <div
        ref={panelRef}
        id={id}
        popover="auto"
        role="dialog"
        aria-label={`Choose ${label.toLowerCase()}`}
        onToggle={(event) => {
          // The month and year lists inside send their own toggle events.
          if (event.target === panelRef.current) {
            setOpen(event.newState === "open");
          }
        }}
        className="fixed inset-auto m-0 w-80 max-w-[calc(100vw-1rem)] rounded-xl border border-olive-200 bg-white p-3 shadow-[var(--shadow-card-hover)]"
      >
        {open ? (
          <Calendar
            value={value}
            min={min}
            range={range}
            clearable={clearable}
            onPick={(date) => {
              onChange(date);
              panelRef.current.hidePopover();
            }}
          />
        ) : null}
      </div>
    </>
  );
}
