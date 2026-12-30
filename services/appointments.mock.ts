// MOCK implementation of the Appointments service. Everything is kept in memory (gone on reload).
// Today is the demo day: bookings in every state and a wait list for Dr. Meera Joshi. Other days start empty.
// Wait-list offers run on the clock: an offer that has run out moves on the next time the day is read.
import {
  OFFER_MINUTES,
  buildDaySlots,
  duplicateBooking,
  filterAppointments,
  fromDateKey,
  isPastDay,
  isSunday,
  nextForOffer,
  normalizeMobile,
  offerProblem,
  slotProblem,
  toDateKey,
  validateHold,
  validateRegistration,
} from "@/lib/appointments";
import { DEMO_DOCTORS, DEMO_LATE, DEMO_LAYOUTS, DEMO_LEAVE, buildDemoAppointments, buildDemoPatients, buildDemoWaitList, buildNearbyAppointments } from "@/mocks/appointments";
import type { AppointmentsOptions, AppointmentsService } from "@/services/appointments";
import type { Appointment, BookingRequest, Doctor, Patient, PatientRegistration, Slot, WaitListEntry } from "@/types/appointments";

const DELAY_MS = 300;

/** A wait-list entry as stored; its status comes from its place in the queue (see waitListOf). */
type QueueEntry = Omit<WaitListEntry, "status">;

let delayMs = DELAY_MS;
let demoDay = toDateKey(new Date());
let patients: Patient[] = [];
let appointments: Appointment[] = [];
let waitList: QueueEntry[] = [];
let seeded = new Set<string>();
let counter = 0;

/** Starts the mock again, with `day` as the demo day. Tests pass a delay of 0. */
export function resetMockAppointments(day = toDateKey(new Date()), delay = DELAY_MS) {
  delayMs = delay;
  demoDay = day;
  patients = buildDemoPatients();
  appointments = [];
  waitList = [];
  seeded = new Set();
  counter = 0;
}
resetMockAppointments();

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException("Aborted", "AbortError"));
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  });

export const mockWait = (signal?: AbortSignal) => wait(delayMs, signal);

/** The working day (Monday to Saturday) `step` days from `date`, skipping Sundays. */
function workingDay(date: string, step: 1 | -1) {
  const day = fromDateKey(date);
  do day.setDate(day.getDate() + step);
  while (day.getDay() === 0);
  return toDateKey(day);
}

// bookings appear the first time a day is asked for: the demo day, and the working days either side of it
function seed(date: string) {
  if (seeded.has(date)) return;
  seeded.add(date);
  if (date === workingDay(demoDay, -1)) appointments.push(...buildNearbyAppointments("previous", date, patients));
  if (date === workingDay(demoDay, 1)) appointments.push(...buildNearbyAppointments("next", date, patients));
  if (date !== demoDay) return;
  appointments.push(...buildDemoAppointments(date, patients));
  waitList.push(...buildDemoWaitList(date, patients));
}

// on the demo day one doctor is on leave and one doctor's session has moved
const doctorsOn = (date: string): Doctor[] =>
  DEMO_DOCTORS.map((d) => {
    if (date !== demoDay || !d.session) return d;
    if (DEMO_LEAVE[d.id]) return { ...d, session: null };
    const late = DEMO_LATE[d.id];
    if (!late) return d;
    const { start, end, reason } = late;
    return { ...d, session: { ...d.session, start, end, moved: { fromStart: d.session.start, fromEnd: d.session.end, reason } } };
  });

export function doctorOn(doctorId: string, date: string): Doctor {
  const doctor = doctorsOn(date).find((d) => d.id === doctorId);
  if (!doctor) throw new Error("This doctor was not found.");
  return doctor;
}

function slotsFor(doctorId: string, date: string) {
  seed(date);
  const doctor = doctorOn(doctorId, date);
  const layout = DEMO_LAYOUTS[doctorId] ?? { blocks: [], walkInTimes: [] };
  settleOffers(doctorId, date);
  const queue = queueOf(doctorId, date);
  return buildDaySlots(doctor.session, layout, appointments.filter((a) => a.doctorId === doctorId && a.date === date)).map((slot): Slot => {
    const offer = queue.find((w) => w.offeredTime === slot.time);
    return offer ? { ...slot, status: "offered", offeredTo: offer.patient.name } : slot;
  });
}

const queueOf = (doctorId: string, date: string) => waitList.filter((w) => w.doctorId === doctorId && w.date === date);

function startOffer(entry: QueueEntry, time: string, from: number) {
  entry.offeredTime = time;
  entry.offerExpiresAt = new Date(from + OFFER_MINUTES * 60_000).toISOString();
}

function endOffer(entry: QueueEntry) {
  delete entry.offeredTime;
  delete entry.offerExpiresAt;
}

/** Moves every offer that has run out to the next eligible patient, whose 15 minutes start when the last ones ended. */
function settleOffers(doctorId: string, date: string) {
  const firstExpired = () =>
    queueOf(doctorId, date)
      .filter((w) => w.offerExpiresAt && Date.parse(w.offerExpiresAt) <= Date.now())
      .sort((a, b) => a.offerExpiresAt!.localeCompare(b.offerExpiresAt!))[0];
  for (let entry = firstExpired(); entry; entry = firstExpired()) {
    const time = entry.offeredTime!;
    const endedAt = Date.parse(entry.offerExpiresAt!);
    endOffer(entry);
    entry.lapsedTimes.push(time);
    const next = nextForOffer(queueOf(doctorId, date), time);
    if (next) startOffer(next, time, endedAt);
  }
}

function appointmentOf(id: string): Appointment {
  const appointment = appointments.find((a) => a.id === id);
  if (!appointment) throw new Error("This booking was not found.");
  return appointment;
}

const today = () => toDateKey(new Date());

function checkSlot(doctorId: string, date: string, time: string, walkIn = false) {
  if (isPastDay(date, today())) throw new Error("Bookings can only be made for today or a later day.");
  const doctor = doctorOn(doctorId, date);
  if (!doctor.session) throw new Error(`${doctor.name} is on leave on this day.`);
  const problem = slotProblem(slotsFor(doctorId, date), time, walkIn);
  if (problem) throw new Error(problem);
}

function checkDuplicate(patientId: string, doctorId: string, date: string, exceptId?: string) {
  const existing = duplicateBooking(appointments, patientId, doctorId, date, exceptId);
  if (existing) throw new Error(`This patient already has the ${existing.time} booking with this doctor today.`);
}

function firstError(errors: Record<string, string | undefined>) {
  const message = Object.values(errors).find(Boolean);
  if (message) throw new Error(message);
}

export function createPatient(reg: PatientRegistration): Patient {
  firstError(validateRegistration(reg));
  const id = `PN-${30000 + patients.length + 1}`;
  const created: Patient = {
    id,
    patientNumber: id,
    name: reg.name.trim(),
    age: Number(reg.age),
    sex: reg.sex || "other",
    mobile: normalizeMobile(reg.mobile),
    messageConsent: true,
    seenByDoctorIds: [],
  };
  patients.push(created);
  return created;
}

const appointmentPatient = (p: Patient): Appointment["patient"] => ({ patientId: p.id, patientNumber: p.patientNumber, name: p.name, mobile: p.mobile });

export function registeredPatient(id: string): Patient {
  const patient = patients.find((p) => p.id === id);
  if (!patient) throw new Error("This patient was not found.");
  return patient;
}

/** The patient's booked and arrived bookings today, earliest first. */
export function bookingsToday(patientId: string): Appointment[] {
  seed(today());
  return appointments
    .filter((a) => a.patient.patientId === patientId && a.date === today() && (a.status === "booked" || a.status === "arrived"))
    .sort((a, b) => a.time.localeCompare(b.time));
}

/** A booking that still waits for its registration. */
function unregisteredBooking(id: string): Appointment {
  const appointment = appointmentOf(id);
  if (appointment.patient.patientId) throw new Error("This patient is already registered.");
  if (appointment.status !== "booked") throw new Error("Only a booking that is still to come can be updated.");
  return appointment;
}

function addAppointment(request: Omit<BookingRequest, "patient">, patient: Appointment["patient"]): Appointment {
  const appointment: Appointment = {
    id: `apt-new-${++counter}`,
    doctorId: request.doctorId,
    date: request.date,
    time: request.time,
    patient,
    visitType: request.visitType,
    bookedVia: request.walkIn ? "walk-in" : request.bookedVia,
    reminder: "none",
    status: request.walkIn ? "arrived" : "booked",
  };
  appointments.push(appointment);
  return structuredClone(appointment);
}

function waitListOf(doctorId: string, date: string): WaitListEntry[] {
  seed(date);
  settleOffers(doctorId, date);
  return queueOf(doctorId, date).map((w, index) => ({
    ...structuredClone(w),
    status: w.offeredTime ? "offered" : index === 0 ? "next" : "waiting",
  }));
}

export const mockAppointmentsService: AppointmentsService = {
  async getDoctors(date, options?: AppointmentsOptions) {
    await wait(delayMs, options?.signal);
    return structuredClone(doctorsOn(date));
  },

  async getDaySchedule(doctorId, date, options?: AppointmentsOptions) {
    await wait(delayMs, options?.signal);
    return structuredClone({ doctor: doctorOn(doctorId, date), date, slots: slotsFor(doctorId, date) });
  },

  async listAppointments(filters, options?: AppointmentsOptions) {
    await wait(delayMs, options?.signal);
    if (isSunday(filters.date)) return []; // no OPD sessions on Sunday
    seed(filters.date);
    const name = (id: string) => DEMO_DOCTORS.find((d) => d.id === id)?.name ?? "";
    return structuredClone(filterAppointments(appointments, filters, name));
  },

  async searchPatients(query, options?: AppointmentsOptions) {
    await wait(delayMs, options?.signal);
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const digits = /[a-z]/.test(q) ? "" : normalizeMobile(q); // "PN-20118" is a patient number, not part of a mobile
    return structuredClone(
      patients
        .filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.patientNumber.toLowerCase().includes(q) ||
            (digits.length >= 3 && p.mobile.includes(digits)),
        )
        .slice(0, 8),
    );
  },

  async findDuplicatePatients(mobile, options?: AppointmentsOptions) {
    await wait(delayMs, options?.signal);
    return structuredClone(patients.filter((p) => p.mobile === normalizeMobile(mobile)));
  },

  async book(request) {
    await wait(delayMs);
    checkSlot(request.doctorId, request.date, request.time, request.walkIn);
    if ("patientId" in request.patient) {
      const p = registeredPatient(request.patient.patientId);
      checkDuplicate(p.id, request.doctorId, request.date);
      return addAppointment(request, appointmentPatient(p));
    }
    const { name, mobile } = request.patient;
    firstError(validateHold(name, mobile));
    return addAppointment(request, { patientId: null, patientNumber: null, name: name.trim(), mobile: normalizeMobile(mobile) });
  },

  async registerAndBook(registration, request) {
    await wait(delayMs);
    // both are checked before anything is saved, so a taken slot does not leave a half-done registration
    firstError(validateRegistration(registration));
    checkSlot(request.doctorId, request.date, request.time, request.walkIn);
    return addAppointment(request, appointmentPatient(createPatient(registration)));
  },

  async completeRegistration(appointmentId, registration) {
    await wait(delayMs);
    const appointment = unregisteredBooking(appointmentId);
    appointment.patient = appointmentPatient(createPatient(registration));
    return structuredClone(appointment);
  },

  async linkPatient(appointmentId, patientId) {
    await wait(delayMs);
    const appointment = unregisteredBooking(appointmentId);
    const p = registeredPatient(patientId);
    checkDuplicate(p.id, appointment.doctorId, appointment.date);
    appointment.patient = appointmentPatient(p);
    return structuredClone(appointment);
  },

  async checkIn(appointmentId) {
    await wait(delayMs);
    const appointment = appointmentOf(appointmentId);
    if (appointment.status !== "booked") throw new Error("Only a booked patient can be checked in.");
    if (!appointment.patient.patientId) throw new Error("Complete the registration before check-in.");
    appointment.status = "arrived";
    return structuredClone(appointment);
  },

  async move(appointmentId, newTime, reason) {
    await wait(delayMs);
    if (!reason.trim()) throw new Error("Choose a reason for moving the booking.");
    const appointment = appointmentOf(appointmentId);
    if (appointment.status !== "booked") throw new Error("Only a booking that has not arrived can be moved.");
    checkSlot(appointment.doctorId, appointment.date, newTime);
    appointment.time = newTime;
    appointment.reminder = "none";
    return structuredClone(appointment);
  },

  async cancel(appointmentId, reason) {
    await wait(delayMs);
    if (!reason.trim()) throw new Error("Choose a reason for cancelling the booking.");
    const appointment = appointmentOf(appointmentId);
    if (appointment.status !== "booked") throw new Error("Only a booking that has not arrived can be cancelled.");
    appointment.status = "cancelled";
    appointment.cancelledBy = "desk";
    appointment.cancelReason = reason;
    // last in the list, so a slot cancelled more than once shows its latest cancellation
    appointments = [...appointments.filter((a) => a !== appointment), appointment];
    // a new cancellation, so everyone can be offered this slot again
    for (const w of queueOf(appointment.doctorId, appointment.date)) w.lapsedTimes = w.lapsedTimes.filter((t) => t !== appointment.time);
    return structuredClone(appointment);
  },

  async getWaitList(doctorId, date, options?: AppointmentsOptions) {
    await wait(delayMs, options?.signal);
    return waitListOf(doctorId, date);
  },

  async addToWaitList(doctorId, date, patientId) {
    await wait(delayMs);
    seed(date);
    const p = registeredPatient(patientId);
    if (queueOf(doctorId, date).some((w) => w.patient.id === patientId)) throw new Error("This patient is already on the wait list.");
    waitList.push({
      id: `wl-new-${++counter}`,
      doctorId,
      date,
      patient: { id: p.id, patientNumber: p.patientNumber, name: p.name, mobile: p.mobile, messageConsent: p.messageConsent },
      lapsedTimes: [],
    });
    return waitListOf(doctorId, date);
  },

  async removeFromWaitList(entryId) {
    await wait(delayMs);
    const entry = waitList.find((w) => w.id === entryId);
    if (!entry) throw new Error("This wait-list entry was not found.");
    waitList = waitList.filter((w) => w.id !== entryId);
    return waitListOf(entry.doctorId, entry.date);
  },

  async offerSlot(doctorId, date, time) {
    await wait(delayMs);
    const slot = slotsFor(doctorId, date).find((s) => s.time === time);
    if (slot?.status === "offered") throw new Error(`The ${time} slot is already offered to ${slot.offeredTo}.`);
    if (slot?.status !== "open" || !slot.freedBy || slot.keptForWalkIns) throw new Error(`The ${time} slot can no longer be offered.`);
    const queue = queueOf(doctorId, date);
    const next = nextForOffer(queue, time);
    if (!next) throw new Error(offerProblem(queue, time)!);
    startOffer(next, time, Date.now());
    return waitListOf(doctorId, date);
  },
};
