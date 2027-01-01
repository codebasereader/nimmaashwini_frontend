import { addDays, addMonths, todayISO } from "./calendar";

const lastMonths = (months) => () => {
  const today = todayISO();
  return {
    fromDate: `${addMonths(today, 1 - months).slice(0, 7)}-01`,
    toDate: today,
  };
};

export const ALL_DATES = {
  key: "all",
  label: "All Dates",
  tone: "row-btn-teal",
  getRange: () => ({ fromDate: "", toDate: "" }),
};

export const DATE_PRESETS = [
  {
    key: "today",
    label: "Today",
    tone: "row-btn-blue",
    getRange: () => ({ fromDate: todayISO(), toDate: todayISO() }),
  },
  {
    key: "yesterday",
    label: "Yesterday",
    tone: "row-btn-violet",
    getRange: () => {
      const date = addDays(todayISO(), -1);
      return { fromDate: date, toDate: date };
    },
  },
  { key: "this-month", label: "This Month", tone: "row-btn-green", getRange: lastMonths(1) },
  { key: "3-months", label: "3 Months", tone: "row-btn-amber", getRange: lastMonths(3) },
  { key: "6-months", label: "6 Months", tone: "row-btn-orange", getRange: lastMonths(6) },
  { key: "1-year", label: "1 Year", tone: "row-btn-red", getRange: lastMonths(12) },
];
