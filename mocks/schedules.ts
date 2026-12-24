// Demo schedules, the one source of sessions, leave, blocked time and fees for every OPD screen (mock services only).
import { weekdayOf } from "@/lib/schedule";
import type { DoctorSchedule, SessionPeriod, Weekday, WeeklySession } from "@/types/schedule";

const MON_TO_SAT: Weekday[] = [1, 2, 3, 4, 5, 6];

type Hours = Pick<WeeklySession, "start" | "end" | "slotMinutes" | "room" | "maxBookings" | "walkInSlots">;

const sessions = (doctorId: string, period: SessionPeriod, days: Weekday[], hours: Hours): WeeklySession[] =>
  [...new Set(days)].map((weekday) => ({ id: `${doctorId}-${weekday}-${period}`, weekday, onlineBooking: true, followUpDays: 7, ...hours }));

const fees = (cash: [number, number, number], insured: [number, number, number]): DoctorSchedule["fees"] => ({
  cash: { new: cash[0], "follow-up": cash[1], emergency: cash[2] },
  insured: { new: insured[0], "follow-up": insured[1], emergency: insured[2] },
});

/** Every doctor works on the demo day and the working days beside it, as the demo bookings are on them. */
export function buildDemoSchedules(demoDay: string, nearbyDays: string[]): DoctorSchedule[] {
  const today = weekdayOf(demoDay);
  const booked = [today, ...nearbyDays.map(weekdayOf)];
  const theatreDay = ([4, 2, 6] as Weekday[]).find((day) => !booked.includes(day))!;
  const shared = { dayNotes: {}, leaves: [], blocks: [], moves: [] };
  return [
    {
      ...shared,
      doctorId: "doc-meera",
      sessions: [
        ...sessions("doc-meera", "morning", [...MON_TO_SAT, today].filter((day) => day !== theatreDay), { start: "10:00", end: "13:00", slotMinutes: 10, room: "4", maxBookings: 18, walkInSlots: 4 }),
        ...sessions("doc-meera", "evening", [1, 3, 5], { start: "17:00", end: "19:00", slotMinutes: 10, room: "4", maxBookings: 12, walkInSlots: 2 }),
      ],
      dayNotes: { [theatreDay]: "Theatre day" },
      blocks: [{ id: "block-meera", date: demoDay, start: "11:10", end: "11:20", reason: "Ward round" }],
      fees: fees([500, 300, 700], [600, 400, 800]),
    },
    {
      ...shared,
      doctorId: "doc-sneha",
      sessions: sessions("doc-sneha", "morning", [...MON_TO_SAT, today], { start: "09:00", end: "12:00", slotMinutes: 10, room: "2", maxBookings: 18, walkInSlots: 2 }),
      blocks: [{ id: "block-sneha", date: demoDay, start: "10:50", end: "11:00", reason: "Ward round" }],
      fees: fees([400, 250, 600], [500, 300, 700]),
    },
    {
      ...shared,
      doctorId: "doc-anil",
      sessions: sessions("doc-anil", "evening", [1, 3, 5, ...booked], { start: "17:00", end: "19:00", slotMinutes: 15, room: "6", maxBookings: 8, walkInSlots: 1 }),
      leaves: [{ id: "leave-anil", from: demoDay, to: demoDay }],
      fees: fees([450, 300, 650], [550, 350, 750]),
    },
    {
      ...shared,
      doctorId: "doc-rahul",
      sessions: sessions("doc-rahul", "morning", [2, 4, 6, ...booked], { start: "10:30", end: "12:30", slotMinutes: 15, room: "7", maxBookings: 8, walkInSlots: 1 }),
      blocks: [{ id: "block-rahul", date: demoDay, start: "12:30", end: "12:45", reason: "Procedure" }],
      moves: [{ date: demoDay, sessionId: `doc-rahul-${today}-morning`, minutes: 60, reason: "Doctor running late" }],
      fees: fees([500, 350, 700], [600, 450, 800]),
    },
  ];
}
