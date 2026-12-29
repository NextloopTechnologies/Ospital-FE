// For the real API, implement RegistrationService and change the assignment below.
import type { AppointmentsOptions } from "@/services/appointments";
import { mockRegistrationService } from "@/services/registration.mock";
import type { DeskTask, EmergencyRecord, NewPatient, PatientRecord, ScanProfile } from "@/types/registration";

export interface RegistrationService {
  searchPatients(query: string, options?: AppointmentsOptions): Promise<PatientRecord[]>;
  getRecord(patientId: string, options?: AppointmentsOptions): Promise<PatientRecord>;
  /** `profileId` is the Scan and Share profile the patient came from; it leaves the queue once saved. */
  register(patient: NewPatient, profileId?: string): Promise<PatientRecord>;
  /** Marks the patient arrived, along with today's next booking if there is one. */
  checkIn(patientId: string): Promise<PatientRecord>;
  getScanQueue(options?: AppointmentsOptions): Promise<ScanProfile[]>;
  removeProfile(profileId: string): Promise<void>;
  getDeskTasks(options?: AppointmentsOptions): Promise<DeskTask[]>;
  getEmergencyRecords(options?: AppointmentsOptions): Promise<EmergencyRecord[]>;
}

export const registrationService: RegistrationService = mockRegistrationService;
