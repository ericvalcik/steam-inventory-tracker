// Shared helpers for the recharts line charts (portfolio history and per-item
// price history), which plot the same shape: cents over YYYY-MM-DD snapshots.

export const RANGES = [
  { label: "7D", days: 7 },
  { label: "30D", days: 30 },
  { label: "90D", days: 90 },
  { label: "1Y", days: 365 },
  { label: "All", days: null },
] as const;

export type RangeLabel = (typeof RANGES)[number]["label"];

export const DEFAULT_RANGE: RangeLabel = "All";

export const DAY_MS = 24 * 60 * 60 * 1000;

// Parse a YYYY-MM-DD string as local midnight. `new Date(iso)` would parse it
// as UTC midnight and shift the rendered day in negative-offset timezones.
export function toTimestamp(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).getTime();
}

export function formatDate(ts: number) {
  return new Date(ts).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "2-digit",
  });
}

// Trim `data` (sorted ASC by date) to the last `days`. If the earliest point is
// newer than the range start, a backfill point is prepended at the range start
// carrying the oldest values — this draws a flat line back to the axis edge.
export function getFilteredData<T extends { date: string }>(
  data: T[],
  days: number | null,
): T[] {
  if (days === null) return data;
  if (data.length === 0) return data;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const startDate = new Date(today);
  startDate.setDate(today.getDate() - days);
  const startStr = startDate.toISOString().slice(0, 10);

  const inRange = data.filter((d) => d.date >= startStr);
  const firstActual = data[0]; // data is sorted ASC

  if (firstActual.date > startStr) {
    return [{ ...firstActual, date: startStr }, ...inRange];
  }

  return inRange;
}

// Round `range` to a 1/2/5×10ⁿ "nice" number — the values people expect to see
// on an axis. `round` picks the nearest such number rather than the next one up.
function niceNum(range: number, round: boolean) {
  const exponent = Math.floor(Math.log10(range));
  const fraction = range / Math.pow(10, exponent);

  let niceFraction: number;
  if (round) {
    if (fraction < 1.5) niceFraction = 1;
    else if (fraction < 3) niceFraction = 2;
    else if (fraction < 7) niceFraction = 5;
    else niceFraction = 10;
  } else {
    if (fraction <= 1) niceFraction = 1;
    else if (fraction <= 2) niceFraction = 2;
    else if (fraction <= 5) niceFraction = 5;
    else niceFraction = 10;
  }

  return niceFraction * Math.pow(10, exponent);
}

export interface NiceAxis {
  domain: [number, number];
  ticks: number[];
  /** Gap between ticks, in cents — tells the caller whether cents matter. */
  step: number;
}

// Build a Y axis whose ticks land on round values ($400, $425, $450 …) instead
// of on whatever the data's min/max happen to be.
export function getNiceAxis(values: number[], tickCount = 5): NiceAxis {
  const min = Math.min(...values);
  const max = Math.max(...values);

  // A flat series has no range to divide — open a window around the value.
  const spread = max - min || Math.abs(max) * 0.2 || 1;
  const step = niceNum(niceNum(spread, false) / (tickCount - 1), true);

  let niceMin = Math.floor(min / step) * step;
  let niceMax = Math.ceil(max / step) * step;
  // A value sitting exactly on a tick can collapse the domain to a point.
  if (niceMin === niceMax) {
    niceMin -= step;
    niceMax += step;
  }

  const ticks: number[] = [];
  const tickTotal = Math.round((niceMax - niceMin) / step);
  for (let i = 0; i <= tickTotal; i++) {
    // Multiply out from niceMin rather than accumulating, so float drift
    // can't push a tick off its round value.
    ticks.push(niceMin + i * step);
  }

  return { domain: [niceMin, niceMax], ticks, step };
}

// A time axis needs a non-degenerate domain — pad a single point by a day.
export function getXDomain(timestamps: number[]): [number, number] {
  const first = timestamps.length > 0 ? timestamps[0] : 0;
  const last = timestamps.length > 0 ? timestamps[timestamps.length - 1] : 0;
  return first === last
    ? [first - DAY_MS / 2, last + DAY_MS / 2]
    : [first, last];
}
