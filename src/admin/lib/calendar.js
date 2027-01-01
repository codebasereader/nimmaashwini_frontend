/** Helpers for "YYYY-MM-DD" dates. UTC maths, so no time zone can shift a day. */
export const MONTHS =
  "January February March April May June July August September October November December".split(
    " ",
  );
export const WEEKDAYS = "Su Mo Tu We Th Fr Sa".split(" ");

const toISO = (time) => new Date(time).toISOString().slice(0, 10);

export function todayISO() {
  const now = new Date();
  return toISO(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

export function addDays(date, days) {
  return toISO(Date.parse(date) + days * 86_400_000);
}

/** Keeps the day where it can: 31 Jan + 1 month is the last day of February. */
export function addMonths(date, months) {
  const [year, month, day] = date.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return toISO(Date.UTC(year, month - 1 + months, Math.min(day, lastDay)));
}

/** Six full weeks, so the calendar never changes height. `month` is 1 to 12. */
export function getMonthDays(year, month) {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const start = addDays(toISO(first), -first.getUTCDay());
  return Array.from({ length: 42 }, (_, index) => addDays(start, index));
}

/** "2027-01-05" → "5 Jan 2027" */
export function formatDate(date) {
  const [year, month, day] = date.split("-").map(Number);
  return `${day} ${MONTHS[month - 1].slice(0, 3)} ${year}`;
}
