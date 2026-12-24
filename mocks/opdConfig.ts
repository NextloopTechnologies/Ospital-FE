// Mock config for every OPD screen: labels, dropdown options, fee rows, periods and form defaults.
import type { StatusTone } from "@/components/ui/status-chip";
import type { SessionField } from "@/lib/schedule";
import type { AppointmentStatus, BookedVia, PayerCategory, ReminderState, Sex, Slot, VisitType, WaitListStatus } from "@/types/appointments";
import type { FeePayer, FeeVisit, NotifyChannel, SessionPeriod, Weekday } from "@/types/schedule";

export const SLOT_STATUS_LABEL: Record<Slot["status"], string> = {
  open: "Open",
  offered: "Offered",
  booked: "Booked",
  arrived: "Arrived",
  blocked: "Blocked",
};

export const APPOINTMENT_STATUS_LABEL: Record<AppointmentStatus, string> = {
  booked: "Booked",
  arrived: "Arrived",
  completed: "Completed",
  "no-show": "No-show",
  cancelled: "Cancelled",
};

export const APPOINTMENT_STATUS_TONE: Record<AppointmentStatus, StatusTone> = {
  booked: "info",
  arrived: "success",
  completed: "completed",
  "no-show": "inactive",
  cancelled: "warning",
};

export const BOOKED_VIA_LABEL: Record<BookedVia, string> = {
  desk: "Desk",
  phone: "Phone",
  "booking-link": "Booking link",
  "walk-in": "Walk-in",
  "wait-list": "Wait list",
};

export const REMINDER_LABEL: Record<ReminderState, string> = {
  none: "—",
  "24h-sent": "24 h sent",
  "24h-2h-sent": "24 h and 2 h sent",
  "confirmed-by-reply": "Confirmed by reply",
};

export const VISIT_TYPE_LABEL: Record<VisitType, string> = { new: "new", "follow-up": "follow-up" };

export const GENDER_LABEL: Record<Sex, string> = { female: "Female", male: "Male", other: "Other" };

export const PAYER_LABEL: Record<PayerCategory, string> = {
  cash: "Cash",
  insurance: "Insurance (TPA)",
  corporate: "Corporate",
  government: "Government scheme",
};

export const CHANGE_REASONS = ["Patient asked", "Doctor is late or unavailable", "Patient could not be reached", "Booked by mistake", "Other"];

/** How long a wait-list patient has to answer an offer. */
export const OFFER_MINUTES = 15;

export const APPOINTMENT_RULES = [
  "Two bookings for the last slot: one wins, the other is told it is taken",
  "One active booking per patient per doctor per session",
  "A phone booking can hold just a name and mobile; full registration at check-in",
  "Booked patients not checked in become No-show when the session closes",
];

export const VIEW_OPTIONS: { value: "day" | "list"; label: string }[] = [
  { value: "day", label: "Day" },
  { value: "list", label: "List" },
];

export const VISIT_OPTIONS: { value: VisitType; label: string }[] = [
  { value: "new", label: "New" },
  { value: "follow-up", label: "Follow-up" },
];

export const WAIT_STATUS_CHIP: Record<Exclude<WaitListStatus, "offered">, { label: string; tone: "info" | "neutral" | "warning" }> = {
  next: { label: "Next", tone: "info" },
  waiting: { label: "Waiting", tone: "neutral" },
};

export const WEEKDAYS: { value: Weekday; label: string }[] = [
  { value: 1, label: "Monday" },
  { value: 2, label: "Tuesday" },
  { value: 3, label: "Wednesday" },
  { value: 4, label: "Thursday" },
  { value: 5, label: "Friday" },
  { value: 6, label: "Saturday" },
];

export const PERIODS: SessionPeriod[] = ["morning", "afternoon", "evening"];

export const FEE_VISITS: { key: FeeVisit; label: string }[] = [
  { key: "new", label: "New" },
  { key: "follow-up", label: "Follow-up" },
  { key: "emergency", label: "Emergency" },
];

/** The fee table's rows; together they cover every payer category. Without a key the scheme's own rate applies. */
export const FEE_ROWS: { key?: FeePayer; label: string; payers: PayerCategory[] }[] = [
  { key: "cash", label: "Cash", payers: ["cash"] },
  { key: "insured", label: "Insurer, TPA, corporate", payers: ["insurance", "corporate"] },
  { label: "PM-JAY, state scheme, CGHS", payers: ["government"] },
];

export const NOTIFY_LABEL: Record<NotifyChannel, string> = {
  both: "SMS and WhatsApp, in each patient's language",
  whatsapp: "WhatsApp only, in each patient's language",
  sms: "SMS only, in each patient's language",
};

export const LATE_MINUTES = [15, 30, 45, 60];

export const ONLINE_OPTIONS = [
  { value: "open", label: "Open on the link" },
  { value: "closed", label: "Closed" },
];

export const SESSION_FIELDS: { key: SessionField; label: string; numeric?: boolean; placeholder?: string }[] = [
  { key: "start", label: "Start", placeholder: "10:00" },
  { key: "end", label: "End", placeholder: "13:00" },
  { key: "room", label: "Room" },
  { key: "slotMinutes", label: "Slot length (min)", numeric: true },
  { key: "maxBookings", label: "Maximum bookings", numeric: true },
  { key: "walkInSlots", label: "Kept for walk-ins", numeric: true },
];

/** What the form starts with when a session is added. */
export const NEW_SESSION = { slotMinutes: 10, walkInSlots: 0, followUpDays: 7 };
