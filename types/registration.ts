import type { Patient, PatientRegistration, PayerCategory, Sex } from "@/types/appointments";

export type Language = "english" | "hindi" | "marathi";

/** `age` holds the typed age; it is worked out from `dateOfBirth` (dd-mm-yyyy) when that is given. */
export type NewPatient = PatientRegistration & {
  dateOfBirth: string;
  state: string;
  pinCode: string;
  language: Language;
  messageConsent: boolean;
};

/** Null values were never recorded; empty `allergies` means no known allergies. */
export type PatientRecord = Patient & {
  payerCategory: PayerCategory | null;
  allergies: string | null;
  lastVisit: string | null;
  bookedDoctorId: string | null;
};

/** A profile sent by a patient who scanned the counter QR; it becomes a patient only when a clerk saves it. */
export type ScanProfile = { id: string; name: string; age: number; sex: Sex; mobile: string; expiresAt: string };

/** An emergency patient treated before registration; `missing` lists the details still to be filled in. */
export type EmergencyRecord = {
  id: string;
  name: string | null;
  age: number | null;
  sex: Sex | null;
  mobile: string | null;
  arrivedAt: string;
  missing: string[];
};

/** `path` is the screen that opens the task; without one the task cannot be opened yet. */
export type DeskTask = { id: string; label: string; count: number; path?: string };
