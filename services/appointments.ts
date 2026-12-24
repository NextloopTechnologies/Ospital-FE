// For the real API, implement AppointmentsService and change the assignment at the bottom.
import type {
  Appointment,
  AppointmentFilters,
  BookingRequest,
  DaySchedule,
  Doctor,
  Patient,
  PatientRegistration,
  WaitListEntry,
} from "@/types/appointments";
import { mockAppointmentsService } from "@/services/appointments.mock";

export type AppointmentsOptions = { signal?: AbortSignal };

export interface AppointmentsService {
  /** Doctors with their sessions on `date`; none on leave. */
  getDoctors(date: string, options?: AppointmentsOptions): Promise<Doctor[]>;
  getDaySchedule(doctorId: string, date: string, options?: AppointmentsOptions): Promise<DaySchedule>;
  listAppointments(filters: AppointmentFilters, options?: AppointmentsOptions): Promise<Appointment[]>;
  searchPatients(query: string, options?: AppointmentsOptions): Promise<Patient[]>;

  /** Registered patients with the same mobile number, checked before a new patient is registered. */
  findDuplicatePatients(mobile: string, options?: AppointmentsOptions): Promise<Patient[]>;

  /** Refuses a slot that is no longer open, and a second active booking for the same patient and doctor. */
  book(request: BookingRequest): Promise<Appointment>;
  /** Registers the patient and books the slot together: the slot is booked only when the registration is saved. */
  registerAndBook(registration: PatientRegistration, request: Omit<BookingRequest, "patient">): Promise<Appointment>;
  /** Completes the registration of a booking that holds only a name and mobile. */
  completeRegistration(appointmentId: string, registration: PatientRegistration): Promise<Appointment>;
  /** Puts a patient who is already registered on a booking that holds only a name and mobile. */
  linkPatient(appointmentId: string, patientId: string): Promise<Appointment>;
  checkIn(appointmentId: string): Promise<Appointment>;
  move(appointmentId: string, newTime: string, reason: string, note: string): Promise<Appointment>;
  cancel(appointmentId: string, reason: string, note: string): Promise<Appointment>;

  // Wait list (proposed)
  getWaitList(doctorId: string, date: string, options?: AppointmentsOptions): Promise<WaitListEntry[]>;
  /** Refuses a patient who is already on this list. */
  addToWaitList(doctorId: string, date: string, patientId: string): Promise<WaitListEntry[]>;
  /** Also withdraws an offer the patient still has open. */
  removeFromWaitList(entryId: string): Promise<WaitListEntry[]>;
  /** Offers a cancelled slot to the first eligible patient for 15 minutes, then to the next one. */
  offerSlot(doctorId: string, date: string, time: string): Promise<WaitListEntry[]>;
}

export const appointmentsService: AppointmentsService = mockAppointmentsService;
