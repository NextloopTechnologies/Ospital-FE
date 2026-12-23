// OPD Appointments. Dates are "YYYY-MM-DD" (local day) and times are "HH:mm" (24 h).

export type Doctor = {
  id: string;
  name: string;
  /** The doctor's specialisation, e.g. "Orthopaedics". */
  department: string;
  /** Conditions the doctor sees, shown to help the desk pick the right doctor. */
  treats: string[];
  /** Today's OPD session. Null when the doctor is on leave that day. */
  session: DoctorSession | null;
};

export type DoctorSession = {
  label: "morning" | "afternoon" | "evening";
  start: string;
  end: string;
  slotMinutes: number;
  room: string;
  /** Set when the session was moved on the day, e.g. because the doctor is running late. */
  moved?: { fromStart: string; fromEnd: string; reason: string };
};

/** What a slot in the Day view is. Cancelled bookings free their slot, so the slot is open again. */
/** Offered: a cancelled slot held for a wait-list patient while their offer runs. */
export type SlotStatus = "open" | "offered" | "booked" | "arrived" | "blocked";

/** Completed: the consultation is over. No-show: the patient never came. */
export type AppointmentStatus = "booked" | "arrived" | "completed" | "no-show" | "cancelled";

export type BookedVia = "desk" | "phone" | "booking-link" | "walk-in" | "wait-list";

export type VisitType = "new" | "follow-up";

/** Reminders are sent automatically: a confirmation now, then 24 h and 2 h before. */
export type ReminderState = "none" | "24h-sent" | "24h-2h-sent" | "confirmed-by-reply";

export type CancelledBy = "reply" | "desk";

export type AppointmentPatient = {
  /** Null while the patient is not registered yet (a phone booking holds only name and mobile). */
  patientId: string | null;
  patientNumber: string | null;
  name: string;
  mobile: string;
};

export type Appointment = {
  id: string;
  doctorId: string;
  date: string;
  time: string;
  patient: AppointmentPatient;
  visitType: VisitType;
  bookedVia: BookedVia;
  reminder: ReminderState;
  status: AppointmentStatus;
  cancelledBy?: CancelledBy;
  cancelReason?: string;
};

export type Slot = {
  time: string;
  status: SlotStatus;
  /** Open slot held back for walk-ins; it is not offered for booking ahead. */
  keptForWalkIns?: boolean;
  /** Why a blocked slot is blocked, e.g. "Ward round". */
  blockReason?: string;
  /** The booking in a booked or arrived slot. */
  appointment?: Appointment;
  /** An open slot freed by a cancellation; it can be offered to the wait list. */
  freedBy?: Appointment;
  /** Who an offered slot is offered to. */
  offeredTo?: string;
};

export type DaySchedule = {
  doctor: Doctor;
  date: string;
  slots: Slot[];
};

export type Patient = {
  id: string;
  patientNumber: string;
  name: string;
  age: number;
  sex: Sex;
  mobile: string;
  /** Agreed to WhatsApp/SMS messages; only these patients can be offered a wait-list slot. */
  messageConsent: boolean;
  /** Doctors this patient has seen before, so the visit type can be filled in. */
  seenByDoctorIds: string[];
};

export type Sex = "female" | "male" | "other";

export type PayerCategory = "cash" | "insurance" | "corporate" | "government";

export type PatientRegistration = {
  name: string;
  sex: Sex | "";
  age: string;
  mobile: string;
  city: string;
  allergies: string;
  noKnownAllergies: boolean;
  payerCategory: PayerCategory;
  privacyNoticeShown: boolean;
};

/** A booking for a registered patient, or a hold with just name and mobile. */
export type BookingRequest = {
  doctorId: string;
  date: string;
  time: string;
  visitType: VisitType;
  bookedVia: BookedVia;
  patient: { patientId: string } | { name: string; mobile: string };
  /** A walk-in is at the desk, so the booking starts as arrived. */
  walkIn?: boolean;
};

export type WaitListStatus = "next" | "waiting" | "offered";

export type WaitListEntry = {
  id: string;
  doctorId: string;
  date: string;
  patient: Pick<Patient, "id" | "patientNumber" | "name" | "mobile" | "messageConsent">;
  /** The first in the queue is next, the others wait; offered while an offer to them is open. */
  status: WaitListStatus;
  /** The slot offered to this patient, while an offer is open. */
  offeredTime?: string;
  /** When that offer runs out (ISO date-time). */
  offerExpiresAt?: string;
  /** Slots whose offer this patient let run out; those are not offered to them again. */
  lapsedTimes: string[];
};

export type AppointmentFilters = {
  date: string;
  doctorId: string;
  status: AppointmentStatus | "all";
  patient: string;
};
