// Shared display formatting for claim screens: dates, rupees, missing values and time limits.

export const NOT_SET = "Not set";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** null, undefined, "" and whitespace-only text count as missing. */
export const isMissing = (value: unknown) =>
  value === null || value === undefined || (typeof value === "string" && value.trim() === "");

/** The text, or "Not set" when it is missing. */
export const textOrNotSet = (value: unknown): string => (isMissing(value) ? NOT_SET : String(value).trim());

/** A date-only string ("2026-11-28") is read as that local day, not as UTC midnight. */
function toDate(value: unknown): Date | null {
  if (isMissing(value)) return null;
  const text = String(value).trim();
  const dateOnly = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const date = dateOnly ? new Date(+dateOnly[1], +dateOnly[2] - 1, +dateOnly[3]) : new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "28 Nov 2026", or "Not set". */
export function formatDate(value: unknown): string {
  const date = toDate(value);
  if (!date) return NOT_SET;
  return `${String(date.getDate()).padStart(2, "0")} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** "24-Oct-2026 10:00 PM" (history timestamps), or "Not set". */
export function formatHistoryTime(value: unknown): string {
  const date = toDate(value);
  if (!date) return NOT_SET;
  const hours = date.getHours();
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  const day = `${String(date.getDate()).padStart(2, "0")}-${MONTHS[date.getMonth()]}-${date.getFullYear()}`;
  return `${day} ${String(hour12).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")} ${hours < 12 ? "AM" : "PM"}`;
}

/** "₹1,80,000" (Indian grouping), or "Not set". */
export function formatINR(value: unknown): string {
  if (isMissing(value)) return NOT_SET;
  const amount = Number(value);
  if (!Number.isFinite(amount)) return NOT_SET;
  const [whole, fraction] = Math.abs(amount).toFixed(2).split(".");
  const last3 = whole.slice(-3);
  const rest = whole.slice(0, -3);
  const grouped = rest ? `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${last3}` : last3;
  return `${amount < 0 ? "-" : ""}₹${grouped}${fraction === "00" ? "" : `.${fraction}`}`;
}

/** "Rs 2,96,400" (Indian grouping, as the rejection card shows it), or "Not set". */
export function formatRs(value: unknown): string {
  const text = formatINR(value);
  return text === NOT_SET ? text : text.replace("₹", "Rs ");
}

/** "04 Dec 2026, 10:15" (24-hour time), or "Not set". */
export function formatReceived(value: unknown): string {
  const date = toDate(value);
  if (!date) return NOT_SET;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${formatDate(value)}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * Minutes as "1 h 50 min", "45 min" or "2 h"; "Not set" when missing. With `padMinutes` the minutes after an hour have
 * two digits ("1 h 05 min"), as the Discharge tab shows them.
 */
export function formatDuration(minutes: unknown, options: { padMinutes?: boolean } = {}): string {
  if (isMissing(minutes)) return NOT_SET;
  const total = Math.round(Number(minutes));
  if (!Number.isFinite(total) || total < 0) return NOT_SET;
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} min`;
  const shownMinutes = options.padMinutes ? String(m).padStart(2, "0") : String(m);
  return m === 0 ? `${h} h` : `${h} h ${shownMinutes} min`;
}

/** "1 day" or "31 days"; "Not set" when missing. */
export function formatDays(days: unknown): string {
  if (isMissing(days)) return NOT_SET;
  const n = Math.round(Number(days));
  if (!Number.isFinite(n) || n < 0) return NOT_SET;
  return `${n} ${n === 1 ? "day" : "days"}`;
}

export type TimeLeft = {
  /** "24 min left", "2 h 5 min left", "3 days left" or "Time limit passed" */
  text: string;
  /** ok: more than an hour left; soon: an hour or less; expired: the limit has passed */
  state: "ok" | "soon" | "expired";
};

/** Time remaining until `dueAt`; null when there is no (valid) time limit. */
export function timeLeft(dueAt: unknown, now: Date = new Date()): TimeLeft | null {
  const due = toDate(dueAt);
  if (!due) return null;
  const diff = due.getTime() - now.getTime();
  if (diff <= 0) return { text: "Time limit passed", state: "expired" };
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return { text: "Less than 1 min left", state: "soon" };
  if (minutes < 60) return { text: `${minutes} min left`, state: "soon" };
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    const rest = minutes % 60;
    return { text: `${hours} h${rest ? ` ${rest} min` : ""} left`, state: "ok" };
  }
  const days = Math.floor(hours / 24);
  return { text: `${days} ${days === 1 ? "day" : "days"} left`, state: "ok" };
}
