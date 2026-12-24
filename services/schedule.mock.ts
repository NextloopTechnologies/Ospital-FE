// Mock schedules service; schedules and bookings are kept in services/appointments.mock.ts.
import { duplicateBooking, sessionTimes, shiftTime, toMinutes } from "@/lib/appointments";
import { addDays, applyChange, changeProblem, hasOverlap, minutesBetween, sessionAt, sessionsOn, validateFees } from "@/lib/schedule";
import { bookingsOf, mockWait, saveSchedule, scheduleOf, shiftOffers, slotsFor, today } from "@/services/appointments.mock";
import type { ScheduleService } from "@/services/schedule";
import type { Appointment } from "@/types/appointments";
import type { DoctorSchedule, ScheduleChange } from "@/types/schedule";

const SEARCH_DAYS = 60;
let counter = 0;

const isActive = (a: Appointment) => a.status === "booked" || a.status === "arrived";

function changed(doctorId: string, change: ScheduleChange) {
  const schedule = scheduleOf(doctorId);
  const problem = changeProblem(schedule, change, today());
  if (problem) throw new Error(problem);
  return applyChange(schedule, change);
}

/** Bookings that have a slot now and would not have one in `next`, earliest first. */
function affectedBy(doctorId: string, next: DoctorSchedule): Appointment[] {
  const schedule = scheduleOf(doctorId);
  return bookingsOf(doctorId)
    .filter((a) => isActive(a) && a.date >= today() && sessionAt(schedule, a.date, a.time) && !sessionAt(next, a.date, a.time))
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
}

/** The next slot in `next` that `booking` can move to, looking up to `days` ahead. */
function nextOpenSlot(booking: Appointment, next: DoctorSchedule, days = SEARCH_DAYS): { date: string; time: string } {
  const { doctorId, patient } = booking;
  for (let day = 0; day <= days; day++) {
    const date = addDays(booking.date, day);
    const slots = slotsFor(doctorId, date, next);
    for (const session of sessionsOn(next, date)) {
      const times = sessionTimes(session);
      const inSession = bookingsOf(doctorId).filter((a) => times.includes(a.time));
      if (patient.patientId && duplicateBooking(inSession, patient.patientId, doctorId, date, booking.id)) continue;
      const slot = slots.find((s) => s.sessionId === session.id && s.status === "open" && !s.keptForWalkIns && !s.full && (day > 0 || s.time > booking.time));
      if (slot) return { date, time: slot.time };
    }
  }
  throw new Error(`No open slot is left for ${patient.name} ${days ? `in the next ${days} days` : "today"}. Nothing was moved.`);
}

export const mockScheduleService: ScheduleService = {
  async getSchedule(doctorId, options) {
    await mockWait(options?.signal);
    return structuredClone(scheduleOf(doctorId));
  },

  async getChangeImpact(doctorId, change, options) {
    await mockWait(options?.signal);
    const schedule = scheduleOf(doctorId);
    const lost = affectedBy(doctorId, changed(doctorId, change));
    const sessionId = change.list === "sessions" && "save" in change ? change.save.id : "";
    const inSession = (a: Appointment) => isActive(a) && a.date >= today() && !!sessionId && sessionAt(schedule, a.date, a.time)?.id === sessionId;
    return structuredClone({ lost, kept: bookingsOf(doctorId).filter((a) => inSession(a) && !lost.includes(a)) });
  },

  async moveAffectedBookings(doctorId, change) {
    await mockWait();
    const next = changed(doctorId, change);
    const affected = affectedBy(doctorId, next);
    const arrived = affected.find((a) => a.status === "arrived");
    if (arrived) throw new Error(`${arrived.patient.name} has already arrived for ${arrived.time}, so the booking cannot be moved.`);
    const before = affected.map(({ date, time, reminder }) => ({ date, time, reminder }));
    try {
      for (const booking of affected) Object.assign(booking, nextOpenSlot(booking, next), { reminder: "none" });
    } catch (e) {
      affected.forEach((booking, i) => Object.assign(booking, before[i])); // all of them or none
      throw e;
    }
    return affected.length;
  },

  async saveChange(doctorId, change) {
    await mockWait();
    const next = changed(doctorId, "save" in change && !change.save.id ? ({ ...change, save: { ...change.save, id: `new-${++counter}` } } as ScheduleChange) : change);
    const count = affectedBy(doctorId, next).length;
    if (count > 0) throw new Error(`${count} ${count === 1 ? "booking is" : "bookings are"} affected. Move them first.`);
    saveSchedule(next);
  },

  async saveFees(doctorId, fees) {
    await mockWait();
    const problem = Object.values(validateFees(fees)).find(Boolean);
    if (problem) throw new Error(problem);
    saveSchedule({ ...scheduleOf(doctorId), fees: structuredClone(fees) });
  },

  async moveSession(doctorId, date, sessionId, minutes, channel) {
    await mockWait();
    const schedule = scheduleOf(doctorId);
    const now = sessionsOn(schedule, date).find((s) => s.id === sessionId);
    const planned = schedule.sessions.find((s) => s.id === sessionId);
    if (!now || !planned) throw new Error("This session is no longer in the doctor's schedule.");
    if (toMinutes(planned.end) + minutes >= 24 * 60) throw new Error("The session would run past midnight. Choose a shorter time.");

    const others = schedule.moves.filter((m) => m.date !== date || m.sessionId !== sessionId);
    const next = { ...schedule, moves: minutes > 0 ? [...others, { date, sessionId, minutes, reason: "Doctor running late" }] : others };
    if (hasOverlap(sessionsOn(next, date))) throw new Error("The session would run into the doctor's next session. Choose a shorter time.");

    // bookings move with the session; one that lands on blocked time takes the next open slot of the day
    const shift = minutes - minutesBetween(planned.start, now.start);
    const times = sessionTimes(now);
    const bookings = bookingsOf(doctorId).filter((a) => a.date === date && times.includes(a.time));
    const before = bookings.map((a) => a.time);
    for (const booking of bookings) booking.time = shiftTime(booking.time, shift);
    try {
      const blocked = bookings.filter((a) => isActive(a) && !sessionAt(next, date, a.time)).sort((a, b) => a.time.localeCompare(b.time));
      for (const booking of blocked) booking.time = nextOpenSlot(booking, next, 0).time;
    } catch (e) {
      bookings.forEach((booking, i) => (booking.time = before[i]));
      throw e;
    }
    shiftOffers(doctorId, date, times, shift);
    saveSchedule(next);
    const told = bookings.filter((a) => a.status === "booked");
    for (const booking of told) booking.delayNotice = { time: booking.time, channel };
    return told.length;
  },
};
