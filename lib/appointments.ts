// OPD Appointments rules and display text. Pure functions, shared by the page, the mock service and the tests.
import type { StatusTone } from "@/components/ui/status-chip";
import { BOOKED_VIA_LABEL, GENDER_LABEL, VISIT_TYPE_LABEL } from "@/mocks/opdConfig";
import type {
  Appointment,
  AppointmentFilters,
  Doctor,
  DoctorSession,
  Patient,
  PatientRegistration,
  Slot,
  VisitType,
  WaitListEntry,
} from "@/types/appointments";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n: number) => String(n).padStart(2, "0");

/** "2026-12-14" for the local day of `date`. */
export const toDateKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** The local day a "YYYY-MM-DD" key stands for. */
export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** "Mon 14 Dec 2026". */
export function formatDayTitle(key: string): string {
  const date = fromDateKey(key);
  return `${DAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** "14-12-2026". */
export const formatDateShort = (key: string) => key.split("-").reverse().join("-");

export const toMinutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};
const fromMinutes = (minutes: number) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

export const shiftTime = (time: string, minutes: number) => fromMinutes(toMinutes(time) + minutes);

type TimeRange = { start: string; end: string };
export const overlaps = (a: TimeRange, b: TimeRange) => a.start < b.end && b.start < a.end;

/** Slot start times from the session start up to (not including) its end. */
export function sessionTimes(session: Pick<DoctorSession, "start" | "end" | "slotMinutes">): string[] {
  const times: string[] = [];
  for (let t = toMinutes(session.start); t + session.slotMinutes <= toMinutes(session.end); t += session.slotMinutes) {
    times.push(fromMinutes(t));
  }
  return times;
}

/** "10:00–10:10": a slot from its start time and the session's slot length. */
export const slotRange = (time: string, slotMinutes: number) => `${time}–${shiftTime(time, slotMinutes)}`;

/** "10:00–13:00 · 10 min slots · Room 4". */
export const sessionTimeLine = (session: DoctorSession) =>
  `${session.start}–${session.end} · ${session.slotMinutes} min slots · Room ${session.room}`;

/** "4", or "4, 6" when the sessions are in different rooms. */
export const roomsOf = (sessions: DoctorSession[]) => [...new Set(sessions.map((s) => s.room))].join(", ") || null;

export const specialisationsOf = (doctors: Doctor[]) => [...new Set(doctors.map((d) => d.department))].sort();

export const doctorsIn = (doctors: Doctor[], specialisation: string) =>
  specialisation ? doctors.filter((d) => d.department === specialisation) : doctors;

/** The doctor the Day view opens on: the first with a session that day, else the first. */
export const defaultDoctorId = (doctors: Doctor[]) => (doctors.find((d) => d.sessions.length > 0) ?? doctors[0])?.id ?? null;

const isActive = (a: Pick<Appointment, "status">) => a.status === "booked" || a.status === "arrived";

/** The doctor's day, one row per slot; a slot freed by a cancellation keeps that booking in `freedBy`. */
export function buildDaySlots(sessions: DoctorSession[], blocks: (TimeRange & { reason: string })[], appointments: Appointment[]): Slot[] {
  return sessions.flatMap((session) => {
    const times = sessionTimes(session);
    const blockAt = (time: string) => blocks.find((b) => overlaps(b, { start: time, end: shiftTime(time, session.slotMinutes) }));
    const unblocked = times.filter((time) => !blockAt(time));
    const walkInTimes = unblocked.slice(Math.max(0, unblocked.length - session.walkInSlots));
    const slots = times.map((time): Slot => {
      const base = { time, minutes: session.slotMinutes, sessionId: session.id };
      const atTime = appointments.filter((a) => a.time === time);
      const active = atTime.find((a) => isActive(a) || a.status === "completed");
      if (active) return { ...base, status: active.status === "booked" ? "booked" : "arrived", appointment: active };
      const block = blockAt(time);
      if (block) return { ...base, status: "blocked", blockReason: block.reason };
      const freedBy = atTime.filter((a) => a.status === "cancelled").at(-1);
      return {
        ...base,
        status: "open",
        ...(walkInTimes.includes(time) ? { keptForWalkIns: true } : {}),
        ...(freedBy ? { freedBy } : {}),
      };
    });
    const isFull = slots.filter((s) => s.appointment).length >= session.maxBookings;
    return isFull ? slots.map((s) => (s.status === "open" ? { ...s, full: true } : s)) : slots;
  });
}

export type SessionSummary = { total: number; booked: number; arrived: number; keptForWalkIns: number; open: number };

/** Counts for the "This session" card. Booked includes patients who have arrived. */
export function summarizeSession(slots: Slot[]): SessionSummary {
  const count = (test: (s: Slot) => boolean) => slots.filter(test).length;
  return {
    total: slots.length,
    booked: count((s) => s.status === "booked" || s.status === "arrived"),
    arrived: count((s) => s.status === "arrived"),
    keptForWalkIns: count((s) => s.status === "open" && !!s.keptForWalkIns),
    open: count((s) => s.status === "open" && !s.keptForWalkIns),
  };
}

/** Open slots that can be booked ahead. A walk-in may also take a slot kept for walk-ins. */
export const bookableTimes = (slots: Slot[], walkIn = false) =>
  slots.filter((s) => s.status === "open" && !s.full && (walkIn || !s.keptForWalkIns)).map((s) => s.time);

/** Why `time` cannot be booked, or null when it can. */
export function slotProblem(slots: Slot[], time: string, walkIn = false): string | null {
  const slot = slots.find((s) => s.time === time);
  if (!slot) return "This slot is not in the doctor's session.";
  if (slot.status === "blocked") return `The ${time} slot is blocked${slot.blockReason ? ` (${slot.blockReason.toLowerCase()})` : ""}.`;
  if (slot.status === "offered") return `The ${time} slot is on offer to the wait list.`;
  if (slot.status !== "open") return `The ${time} slot was just taken. Choose another slot.`;
  if (slot.full) return "This session has reached its maximum bookings.";
  if (slot.keptForWalkIns && !walkIn) return `The ${time} slot is kept for walk-ins.`;
  return null;
}

/** One active booking per patient per doctor per session. */
export function duplicateBooking(appointments: Appointment[], patientId: string, doctorId: string, date: string, exceptId?: string) {
  return (
    appointments.find(
      (a) => a.id !== exceptId && isActive(a) && a.doctorId === doctorId && a.date === date && a.patient.patientId === patientId,
    ) ?? null
  );
}

/** Bookings can be made for today or a later day. */
export const isPastDay = (date: string, today: string) => date < today;

/** Follow-up when the patient has seen this doctor before. */
export const suggestVisitType = (patient: Pick<Patient, "seenByDoctorIds"> | null, doctorId: string): VisitType =>
  patient?.seenByDoctorIds.includes(doctorId) ? "follow-up" : "new";

export const offerMinutesLeft = (expiresAt: string, now = Date.now()) => Math.max(0, Math.ceil((Date.parse(expiresAt) - now) / 60_000));

/** The first in the queue who agreed to messages, has no open offer and has not let this slot's offer run out. */
export const nextForOffer = <T extends Omit<WaitListEntry, "status">>(entries: T[], time: string): T | null =>
  entries.find((w) => w.patient.messageConsent && !w.offeredTime && !w.lapsedTimes.includes(time)) ?? null;

/** Why `time` cannot be offered to anyone on the wait list, or null when it can. */
export function offerProblem(entries: Omit<WaitListEntry, "status">[], time: string): string | null {
  if (entries.length === 0) return "No one is on this doctor's wait list.";
  if (nextForOffer(entries, time)) return null;
  return "No one on the wait list can be offered this slot: they have not agreed to messages, already have an offer, or let this slot's offer run out.";
}

/** A slot freed by a cancellation is still open but flagged, so the desk can offer it on. */
export function slotTone(slot: Slot): StatusTone {
  if (slot.status === "arrived") return "success";
  if (slot.status === "booked") return "info";
  if (slot.status === "blocked") return "inactive";
  return slot.status === "offered" || slot.freedBy ? "warning" : "neutral";
}

/** Booked chips are teal (the brand colour) in OPD; this goes on the chip's className over its "info" tone. */
export const BOOKED_CHIP_CLASS = "bg-accent text-primary";

/** The "Booked via" cell; a cancelled booking says how it was cancelled. */
export function bookedViaText(a: Pick<Appointment, "status" | "bookedVia" | "cancelledBy">): string {
  if (a.status === "cancelled") return a.cancelledBy === "reply" ? "Cancelled by reply" : "Cancelled at desk";
  return BOOKED_VIA_LABEL[a.bookedVia];
}

/** "PN-20377 · follow-up", or the note for a hold that is not registered yet. */
export const patientSubline = (a: Appointment) =>
  a.patient.patientNumber ? `${a.patient.patientNumber} · ${VISIT_TYPE_LABEL[a.visitType]}` : "Not registered · name and mobile only";

/** "PN-20377", or "Not registered · 98765 44821" for a hold. */
export const patientIdLine = ({ patient }: Pick<Appointment, "patient">) =>
  patient.patientNumber ?? ["Not registered", patient.mobile && formatMobile(patient.mobile)].filter(Boolean).join(" · ");

/** "34 years · Female · PN-20118 · 98765 44821". */
export const patientSearchLine = (p: Patient) => `${p.age} years · ${GENDER_LABEL[p.sex]} · ${p.patientNumber} · ${formatMobile(p.mobile)}`;

/** Digits only, without a leading +91 or 0. */
export function normalizeMobile(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) return digits.slice(1);
  return digits;
}

/** An Indian mobile number: 10 digits starting with 6 to 9. */
export const isValidMobile = (value: string) => /^[6-9]\d{9}$/.test(normalizeMobile(value));

/** "98765 44821". */
export function formatMobile(value: string): string {
  const digits = normalizeMobile(value);
  return digits.length === 10 ? `${digits.slice(0, 5)} ${digits.slice(5)}` : value;
}

export type FieldErrors<K extends string> = Partial<Record<K, string>>;

export function validateHold(name: string, mobile: string): FieldErrors<"name" | "mobile"> {
  const errors: FieldErrors<"name" | "mobile"> = {};
  if (!name.trim()) errors.name = "Enter the patient's name.";
  if (!mobile.trim()) errors.mobile = "Enter a mobile number.";
  else if (!isValidMobile(mobile)) errors.mobile = "Enter a 10-digit mobile number starting with 6, 7, 8 or 9.";
  return errors;
}

export type RegistrationField = "name" | "sex" | "age" | "mobile" | "allergies" | "privacyNoticeShown";

export function validateRegistration(reg: PatientRegistration): FieldErrors<RegistrationField> {
  const errors: FieldErrors<RegistrationField> = validateHold(reg.name, reg.mobile);
  if (!reg.sex) errors.sex = "Choose the patient's sex.";
  const age = Number(reg.age);
  if (!reg.age.trim()) errors.age = "Enter the age in years.";
  else if (!Number.isInteger(age) || age < 0 || age > 120) errors.age = "Enter a whole number from 0 to 120.";
  if (!reg.noKnownAllergies && !reg.allergies.trim()) errors.allergies = "Enter the allergies, or tick No known allergies.";
  if (!reg.privacyNoticeShown) errors.privacyNoticeShown = "Show the privacy notice to the patient, then tick this box.";
  return errors;
}

export const emptyRegistration = (name = "", mobile = ""): PatientRegistration => ({
  name,
  sex: "",
  age: "",
  mobile,
  city: "",
  allergies: "",
  noKnownAllergies: false,
  payerCategory: "cash",
  privacyNoticeShown: false,
});

/** Name or patient number, in part and in any case; a patient who is not registered yet by mobile too. */
const matchesPatient = (a: Appointment, query: string) => {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (a.patient.name.toLowerCase().includes(q) || (a.patient.patientNumber ?? "").toLowerCase().includes(q)) return true;
  const digits = q.replace(/\D/g, "");
  return !a.patient.patientNumber && digits.length >= 3 && a.patient.mobile.includes(digits);
};

/** The list view rows for the filters, by slot time and then doctor name. */
export function filterAppointments(
  appointments: Appointment[],
  filters: AppointmentFilters,
  doctorName: (id: string) => string,
): Appointment[] {
  return appointments
    .filter(
      (a) =>
        a.date === filters.date &&
        (!filters.doctorId || a.doctorId === filters.doctorId) &&
        (filters.status === "all" || a.status === filters.status) &&
        matchesPatient(a, filters.patient),
    )
    .sort((a, b) => a.time.localeCompare(b.time) || doctorName(a.doctorId).localeCompare(doctorName(b.doctorId)));
}
