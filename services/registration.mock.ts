// Mock registration service; patients and bookings are kept in services/appointments.mock.ts.
import { ageOf, minutesLeft, validateNewPatient } from "@/lib/registration";
import { DESK_TASKS, EMERGENCY_RECORDS, SCAN_TOKEN_MINUTES, buildRecordDetails, buildScanQueue } from "@/mocks/registration";
import { bookingsToday, createPatient, mockAppointmentsService, mockWait, registeredPatient } from "@/services/appointments.mock";
import type { RegistrationService } from "@/services/registration";
import type { PatientRecord } from "@/types/registration";

const details = buildRecordDetails();
const arrived = new Set<string>();
let queue = buildScanQueue();

function recordOf(patientId: string): PatientRecord {
  const bookings = bookingsToday(patientId);
  const checkedIn = bookings.length > 0 ? bookings.every((a) => a.status === "arrived") : arrived.has(patientId);
  return structuredClone({ ...registeredPatient(patientId), ...(details[patientId] ?? { payerCategory: null, allergies: null, lastVisit: null }), checkedIn });
}

export const mockRegistrationService: RegistrationService = {
  async searchPatients(query, options) {
    const found = await mockAppointmentsService.searchPatients(query, options);
    return found.map(({ id }) => recordOf(id));
  },

  async getRecord(patientId, options) {
    await mockWait(options?.signal);
    return recordOf(patientId);
  },

  async register(patient, profileId) {
    await mockWait();
    const problem = Object.values(validateNewPatient(patient)).find(Boolean);
    if (problem) throw new Error(problem);
    const created = createPatient({ ...patient, age: ageOf(patient) });
    created.messageConsent = patient.messageConsent;
    details[created.id] = { payerCategory: patient.payerCategory, allergies: patient.noKnownAllergies ? "" : patient.allergies.trim(), lastVisit: null };
    queue = queue.filter((p) => p.id !== profileId);
    return recordOf(created.id);
  },

  async checkIn(patientId) {
    await mockWait();
    const { name, checkedIn } = recordOf(patientId);
    if (checkedIn) throw new Error(`${name} is already checked in.`);
    const booking = bookingsToday(patientId).find((a) => a.status === "booked");
    if (booking) booking.status = "arrived";
    arrived.add(patientId);
    return recordOf(patientId);
  },

  async getScanQueue(options) {
    await mockWait(options?.signal);
    queue = queue.filter((p) => Date.parse(p.expiresAt) > Date.now());
    // a profile with more than a full token left has not been sent yet
    return structuredClone(queue.filter((p) => minutesLeft(p.expiresAt, Date.now()) <= SCAN_TOKEN_MINUTES));
  },

  async removeProfile(profileId) {
    await mockWait();
    queue = queue.filter((p) => p.id !== profileId);
  },

  async getDeskTasks(options) {
    await mockWait(options?.signal);
    return structuredClone(DESK_TASKS);
  },

  async getEmergencyRecords(options) {
    await mockWait(options?.signal);
    return structuredClone(EMERGENCY_RECORDS);
  },
};
