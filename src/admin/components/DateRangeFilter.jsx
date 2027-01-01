import { Check } from "lucide-react";
import { iconProps } from "../../lib/icons";
import AdminDatePicker from "./AdminDatePicker";

/**
 * Start / end date filter used on Insights sections.
 */
export default function DateRangeFilter({
  fromDate,
  toDate,
  onFromChange,
  onToChange,
  onApply,
  applying = false,
  className = "",
}) {
  const invalid = Boolean(fromDate && toDate && fromDate > toDate);

  return (
    <div
      className={`flex flex-wrap items-center gap-2 ${className}`}
    >
      <div className="flex max-w-full flex-wrap items-center gap-1 rounded-lg border border-olive-200 bg-white px-1.5 py-1">
        <AdminDatePicker
          value={fromDate}
          onChange={onFromChange}
          range={{ from: fromDate, to: toDate }}
          label="Start date"
          plain
        />
        <span className="text-body-sm font-bold text-emerald-700">→</span>
        <AdminDatePicker
          value={toDate}
          min={fromDate || undefined}
          onChange={onToChange}
          range={{ from: fromDate, to: toDate }}
          label="End date"
          plain
        />
      </div>
      {onApply && (
        <button
          type="button"
          onClick={onApply}
          disabled={applying || invalid || !fromDate || !toDate}
          className="row-btn row-btn-green row-btn-lg focus-ring"
        >
          <Check {...iconProps(16)} className="shrink-0" />
          {applying ? "Loading..." : "Apply"}
        </button>
      )}
      {invalid && (
        <p className="text-xs text-terracotta-600">
          Start date must be before end date
        </p>
      )}
    </div>
  );
}

export function defaultMonthRange(reference = new Date()) {
  const year = reference.getFullYear();
  const month = reference.getMonth();
  const from = new Date(year, month, 1);
  const to = new Date(year, month + 1, 0);
  return {
    fromDate: toISODate(from),
    toDate: toISODate(to),
  };
}

export function lastNDaysRange(days = 7, reference = new Date()) {
  const to = new Date(reference);
  const from = new Date(reference);
  from.setDate(from.getDate() - (days - 1));
  return {
    fromDate: toISODate(from),
    toDate: toISODate(to),
  };
}

function toISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
