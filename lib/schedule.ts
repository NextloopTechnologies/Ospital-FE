// OPD doctor schedule rules, shared by the page and the mock services.
import { formatDayTitle, fromDateKey, overlaps, sessionTimes, shiftTime, toDateKey, toMinutes, type FieldErrors } from "@/lib/appointments";
import { WEEKDAYS } from "@/mocks/opdConfig";
import type { Appointment, DoctorSession } from "@/types/appointments";
import type {
  BlockedTime,
  DoctorSchedule,
  FeeTable,
  Leave,
  ScheduleChange,
  SessionPeriod,
  Weekday,
  WeeklySession,
} from "@/types/schedule";

export const weekdayOf = (date: string) => fromDateKey(date).getDay() as Weekday;
export const weekdayName = (weekday: Weekday) => WEEKDAYS.find((d) => d.value === weekday)!.label;

export function addDays(date: string, days: number): string {
  const day = fromDateKey(date);
  day.setDate(day.getDate() + days);
  return toDateKey(day);
}

/** "Thu 24 Dec". */
export const formatDay = (date: string) => formatDayTitle(date).split(" ").slice(0, 3).join(" ");
export const formatLeave = ({ from, to }: Pick<Leave, "from" | "to">) => (from === to ? formatDay(from) : `${formatDay(from)} – ${formatDay(to)}`);

/** The row of the week a session belongs to, from its start time. */
export const periodOf = (start: string): SessionPeriod => (start < "12:00" ? "morning" : start < "17:00" ? "afternoon" : "evening");

export const leaveOn = (schedule: DoctorSchedule, date: string) => schedule.leaves.find((l) => l.from <= date && date <= l.to) ?? null;
export const blocksOn = (schedule: DoctorSchedule, date: string) => schedule.blocks.filter((b) => b.date === date);

/** The next leave that covers `weekday`: its first and last such day, and whether that starts the next time the day comes round. */
export function leaveOnWeekday(schedule: DoctorSchedule, weekday: Weekday, today: string) {
  const next = addDays(today, (weekday - weekdayOf(today) + 7) % 7);
  for (const leave of [...schedule.leaves].sort((a, b) => a.from.localeCompare(b.from))) {
    let first = next;
    while (first < leave.from) first = addDays(first, 7);
    if (first > leave.to) continue;
    let last = first;
    while (addDays(last, 7) <= leave.to) last = addDays(last, 7);
    return { from: first, to: last, isNext: first === next };
  }
  return null;
}

/** The doctor's sessions on `date`, earliest first; none on leave or on a day without OPD. */
export function sessionsOn(schedule: DoctorSchedule, date: string): DoctorSession[] {
  if (leaveOn(schedule, date)) return [];
  const weekday = weekdayOf(date);
  return schedule.sessions
    .filter((s) => s.weekday === weekday)
    .map(({ id, start, end, slotMinutes, room, maxBookings, walkInSlots }): DoctorSession => {
      const session = { id, label: periodOf(start), start, end, slotMinutes, room, maxBookings, walkInSlots };
      const move = schedule.moves.find((m) => m.sessionId === id && m.date === date);
      if (!move) return session;
      const moved = { fromStart: start, fromEnd: end, reason: move.reason };
      return { ...session, start: shiftTime(start, move.minutes), end: shiftTime(end, move.minutes), moved };
    })
    .sort((a, b) => a.start.localeCompare(b.start));
}

/** The session with a slot at `time`, or null when there is none or it is blocked. */
export function sessionAt(schedule: DoctorSchedule, date: string, time: string): DoctorSession | null {
  const session = sessionsOn(schedule, date).find((s) => sessionTimes(s).includes(time));
  if (!session) return null;
  const slot = { start: time, end: shiftTime(time, session.slotMinutes) };
  return blocksOn(schedule, date).some((b) => overlaps(b, slot)) ? null : session;
}

export const hasOverlap = (sessions: { start: string; end: string }[]) =>
  sessions.some((a, i) => sessions.slice(i + 1).some((b) => overlaps(a, b)));

const upsert = <T extends { id: string }>(items: T[], item: T) => [...items.filter((i) => i.id !== item.id), item];
const without = <T extends { id: string }>(items: T[], id: string) => items.filter((i) => i.id !== id);

/** The schedule after `change`; the original is left as it was. */
export function applyChange(schedule: DoctorSchedule, change: ScheduleChange): DoctorSchedule {
  if ("removeId" in change) {
    if (change.list === "sessions") return { ...schedule, sessions: without(schedule.sessions, change.removeId) };
    if (change.list === "leaves") return { ...schedule, leaves: without(schedule.leaves, change.removeId) };
    return { ...schedule, blocks: without(schedule.blocks, change.removeId) };
  }
  if (change.list === "leaves") return { ...schedule, leaves: upsert(schedule.leaves, change.save) };
  if (change.list === "blocks") return { ...schedule, blocks: upsert(schedule.blocks, change.save) };
  const dayNotes = { ...schedule.dayNotes };
  delete dayNotes[change.save.weekday]; // a day with a session is a working day
  return { ...schedule, dayNotes, sessions: upsert(schedule.sessions, change.save) };
}

export const toNumber = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : NaN);
export const toTime = (text: string) => (/^\d:/.test(text.trim()) ? `0${text.trim()}` : text.trim());
const isTime = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
const isWhole = (value: number, min: number, max: number) => Number.isInteger(value) && value >= min && value <= max;

function timeErrors(start: string, end: string): FieldErrors<"start" | "end"> {
  const errors: FieldErrors<"start" | "end"> = {};
  if (!isTime(start)) errors.start = "Enter a time such as 10:00.";
  if (!isTime(end)) errors.end = "Enter a time such as 13:00.";
  else if (isTime(start) && end <= start) errors.end = "The end time must be later than the start time.";
  return errors;
}

export type SessionField = "start" | "end" | "room" | "slotMinutes" | "maxBookings" | "walkInSlots" | "followUpDays";

export function validateSession(session: WeeklySession, schedule: DoctorSchedule): FieldErrors<SessionField> {
  const errors: FieldErrors<SessionField> = timeErrors(session.start, session.end);
  if (!session.room.trim()) errors.room = "Enter the room.";
  if (!isWhole(session.slotMinutes, 1, 120)) errors.slotMinutes = "Enter a whole number from 1 to 120.";
  if (!isWhole(session.maxBookings, 1, 200)) errors.maxBookings = "Enter a whole number from 1 to 200.";
  if (!isWhole(session.walkInSlots, 0, 200)) errors.walkInSlots = "Enter a whole number from 0 to 200.";
  else if (!errors.maxBookings && session.walkInSlots > session.maxBookings) errors.walkInSlots = `Cannot be more than the maximum bookings (${session.maxBookings}).`;
  if (!isWhole(session.followUpDays, 0, 90)) errors.followUpDays = "Enter a whole number from 0 to 90.";

  if (!errors.start && !errors.end) {
    const sameDay = schedule.sessions.filter((s) => s.weekday === session.weekday && s.id !== session.id);
    const day = weekdayName(session.weekday);
    const clash = sameDay.find((s) => overlaps(s, session));
    const period = periodOf(session.start);
    if (clash) errors.start = `Overlaps the ${clash.start}–${clash.end} session on ${day}.`;
    else if (sameDay.some((s) => periodOf(s.start) === period)) errors.start = `${day} already has ${period === "morning" ? "a" : "an"} ${period} session.`;
    if (!errors.slotMinutes) {
      const slots = sessionTimes(session).length;
      if (slots === 0) errors.slotMinutes = "Longer than the session.";
      else if (!errors.walkInSlots && session.walkInSlots > slots) errors.walkInSlots = `The session has only ${slots} ${slots === 1 ? "slot" : "slots"}.`;
    }
  }
  return errors;
}

/** What changes for the patients already booked in a session, one line per setting; empty when nothing does. */
export function sessionImpact(before: WeeklySession, after: WeeklySession, bookings: Pick<Appointment, "date">[]): string[] {
  if (bookings.length === 0) return [];
  const perDay = [...new Set(bookings.map((a) => a.date))].map((date) => ({ date, count: bookings.filter((a) => a.date === date).length }));
  const busiest = perDay.reduce((most, day) => (day.count > most.count ? day : most));
  const lines: string[] = [];
  if (before.start !== after.start || before.end !== after.end) lines.push(`Time: ${before.start}–${before.end} to ${after.start}–${after.end}`);
  if (before.slotMinutes !== after.slotMinutes) lines.push(`Slot length: ${before.slotMinutes} to ${after.slotMinutes} minutes`);
  if (before.room !== after.room) lines.push(`Room: ${before.room} to ${after.room}`);
  if (after.maxBookings < before.maxBookings && after.maxBookings < busiest.count) {
    lines.push(`Maximum bookings: ${before.maxBookings} to ${after.maxBookings}, but ${busiest.count} are already booked on ${formatDay(busiest.date)}`);
  }
  return lines;
}

export function validateLeave(leave: Leave, schedule: DoctorSchedule, today: string): FieldErrors<"from" | "to"> {
  if (!leave.from || !leave.to) {
    return { ...(leave.from ? {} : { from: "Choose the first day." }), ...(leave.to ? {} : { to: "Choose the last day." }) };
  }
  const before = schedule.leaves.find((l) => l.id === leave.id);
  // leave that has already started keeps its first day
  if (leave.from < today && leave.from !== before?.from) return { from: "Choose today or a later day." };
  if (leave.to < leave.from) return { to: "The To date cannot be before the From date." };
  if (leave.to < today) return { to: "Choose today or a later day." };
  const clash = schedule.leaves.find((l) => l.id !== leave.id && l.from <= leave.to && leave.from <= l.to);
  return clash ? { from: `Overlaps the leave on ${formatLeave(clash)}.` } : {};
}

export function validateBlock(block: BlockedTime, schedule: DoctorSchedule, today: string): FieldErrors<"date" | "start" | "end" | "reason"> {
  const errors: FieldErrors<"date" | "start" | "end" | "reason"> = timeErrors(block.start, block.end);
  if (!block.reason.trim()) errors.reason = "Enter the reason, such as Ward round.";
  if (block.date < today) errors.date = "Choose today or a later day.";
  else if (leaveOn(schedule, block.date)) errors.date = "The doctor is on leave on this day.";
  else if (sessionsOn(schedule, block.date).length === 0) errors.date = "The doctor has no session on this day.";
  if (errors.date || errors.start || errors.end) return errors;
  const clash = blocksOn(schedule, block.date).find((b) => b.id !== block.id && overlaps(b, block));
  if (clash) errors.start = `Overlaps the ${clash.start}–${clash.end} blocked time.`;
  else if (!sessionsOn(schedule, block.date).some((s) => overlaps(s, block))) errors.start = "The doctor has no session at this time.";
  return errors;
}

/** Keyed "payer|visit", e.g. "cash|follow-up". */
export function validateFees(fees: FeeTable): FieldErrors<string> {
  const errors: FieldErrors<string> = {};
  for (const [payer, byVisit] of Object.entries(fees)) {
    for (const [visit, fee] of Object.entries(byVisit)) {
      if (!isWhole(fee, 0, 100_000)) errors[`${payer}|${visit}`] = "Enter whole rupees from 0 to 100000.";
    }
  }
  return errors;
}

/** What is wrong with `change`, as the services check it, or null. */
export function changeProblem(schedule: DoctorSchedule, change: ScheduleChange, today: string): string | null {
  if ("removeId" in change) return null;
  const errors: FieldErrors<string> =
    change.list === "sessions"
      ? validateSession(change.save, schedule)
      : change.list === "leaves"
        ? validateLeave(change.save, schedule, today)
        : validateBlock(change.save, schedule, today);
  const first = Object.values(errors).find(Boolean);
  if (first) return first;
  // a session moved today must not run into a changed one
  const next = applyChange(schedule, change);
  const clash = next.moves.find((m) => m.date >= today && hasOverlap(sessionsOn(next, m.date)));
  return clash ? `This overlaps the session moved on ${formatDay(clash.date)}.` : null;
}

export const minutesBetween = (from: string, to: string) => toMinutes(to) - toMinutes(from);
