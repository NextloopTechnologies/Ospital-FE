// OPD doctor schedules: what each doctor's bookable slots are made from. Dates are "YYYY-MM-DD", times "HH:mm".
import type { Appointment, DoctorSession, VisitType } from "@/types/appointments";

/** As Date.getDay(): 0 is Sunday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type SessionPeriod = DoctorSession["label"];

/** A session that repeats every week. A day has at most one per period (morning, afternoon, evening). */
export type WeeklySession = Omit<DoctorSession, "label" | "moved"> & {
  weekday: Weekday;
  /** Whether patients can book it themselves on the booking link. */
  onlineBooking: boolean;
  /** A return visit within this many days is billed at the follow-up fee. */
  followUpDays: number;
};

/** Whole days, first and last included. */
export type Leave = { id: string; from: string; to: string };

export type BlockedTime = { id: string; date: string; start: string; end: string; reason: string };

/** A session moved on one day because the doctor is late. */
export type SessionMove = { date: string; sessionId: string; minutes: number; reason: string };

export type FeeVisit = VisitType | "emergency";
/** Payer categories that share a fee. Scheme patients pay the scheme's rate, so they have none here. */
export type FeePayer = "cash" | "insured";
/** In whole rupees. */
export type FeeTable = Record<FeePayer, Record<FeeVisit, number>>;

export type DoctorSchedule = {
  doctorId: string;
  sessions: WeeklySession[];
  /** Why the doctor has no OPD on a weekday, e.g. "Theatre day". */
  dayNotes: Partial<Record<Weekday, string>>;
  leaves: Leave[];
  blocks: BlockedTime[];
  moves: SessionMove[];
  fees: FeeTable;
};

/** One change to a schedule. A new item has an empty id. */
export type ScheduleChange =
  | { list: "sessions"; save: WeeklySession }
  | { list: "leaves"; save: Leave }
  | { list: "blocks"; save: BlockedTime }
  | { list: "sessions" | "leaves" | "blocks"; removeId: string };

export type NotifyChannel = "both" | "whatsapp" | "sms";

/** Upcoming bookings a change touches: `lost` ones no longer have a slot, `kept` ones stay in the edited session. */
export type ChangeImpact = { lost: Appointment[]; kept: Appointment[] };
