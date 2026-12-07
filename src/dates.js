// All dates are plain 'YYYY-MM-DD' strings. Arithmetic is done in UTC so
// the computer's own time zone never moves a date.

const DAY_MS = 24 * 60 * 60 * 1000;

/** Today's date in the given time zone, e.g. '2026-12-07'. */
function today(timeZone, now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

function isValidDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

function addDays(ymd, days) {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Whole days from `from` to `to` (negative if `to` is earlier). */
function daysBetween(from, to) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

/** Days late on `onDate` for a loan due on `dueDate` (0 if not late). */
function daysLate(dueDate, onDate) {
  return Math.max(0, daysBetween(dueDate, onDate));
}

module.exports = { today, isValidDate, addDays, daysBetween, daysLate };
