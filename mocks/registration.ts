// Mock data and form options for OPD Registration.
import { GENDER_LABEL, PAYER_LABEL, toDateKey } from "@/lib/appointments";
import type { PayerCategory } from "@/types/appointments";
import type { DeskTask, EmergencyRecord, Language, PatientRecord, ScanProfile } from "@/types/registration";

export { GENDER_LABEL, PAYER_LABEL };

export const LANGUAGE_LABEL: Record<Language, string> = { english: "English", hindi: "Hindi", marathi: "Marathi" };

export const DEFAULT_STATE = "Maharashtra";

export const SCAN_TOKEN_MINUTES = 30;
export const SCAN_QUEUE_REFRESH_MS = 15_000;

const minutesFromNow = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();

export const buildScanQueue = (): ScanProfile[] => [
  { id: "scan-neha", name: "Neha Pawar", age: 29, sex: "female", mobile: "9881022457", expiresAt: minutesFromNow(22) },
  { id: "scan-aarav", name: "Aarav Bhosale", age: 9, sex: "male", mobile: "9850077120", expiresAt: minutesFromNow(8) },
  { id: "scan-asha", name: "Asha Kadam", age: 39, sex: "female", mobile: "9850033120", expiresAt: minutesFromNow(SCAN_TOKEN_MINUTES + 1) },
];

export const EMERGENCY_RECORDS: EmergencyRecord[] = [
  { id: "EM-1042", name: null, age: null, sex: "male", mobile: null, arrivedAt: minutesFromNow(-95), missing: ["Name", "Age", "Mobile", "Allergies", "Privacy notice"] },
  { id: "EM-1043", name: "Lata Sawant", age: 63, sex: "female", mobile: "9822064718", arrivedAt: minutesFromNow(-40), missing: ["Allergies", "Privacy notice"] },
];

export const DESK_TASKS: DeskTask[] = [
  { id: "emergency-records", label: "Emergency records to complete", count: EMERGENCY_RECORDS.length, path: "/opd/emergency-records" },
];

type RecordDetails = Pick<PatientRecord, "payerCategory" | "allergies" | "lastVisit">;

const details = (payerCategory: PayerCategory, allergies: string, lastVisit: string | null): RecordDetails => ({ payerCategory, allergies, lastVisit });

export const buildRecordDetails = (): Record<string, RecordDetails> => ({
  "PN-20377": details("cash", "Penicillin", "2026-12-14"),
  "PN-19912": details("insurance", "", null),
  "PN-19744": details("cash", "", "2026-11-30"),
  "PN-20451": details("government", "Sulfa drugs", null),
  "PN-20470": details("cash", "", null),
  "PN-19650": details("corporate", "", "2026-12-08"),
  "PN-20118": details("insurance", "", null),
  "PN-18817": details("cash", "Aspirin", "2026-10-19"),
  "PN-20533": details("cash", "", null),
  "PN-20610": details("cash", "", null),
  "PN-20288": details("corporate", "", null),
  "PN-20011": details("government", "", "2026-12-15"),
  "PN-20460": details("cash", "Penicillin", toDateKey(new Date(minutesFromNow(-5 * 24 * 60)))),
  "PN-17702": details("cash", "", null),
  "PN-20102": details("cash", "", null),
  "PN-19830": details("insurance", "Penicillin", "2026-11-23"),
  "PN-20205": details("cash", "", null),
  "PN-20399": details("cash", "", "2026-12-01"),
  "PN-20144": details("insurance", "Peanuts", null),
  "PN-20066": details("government", "", "2026-12-10"),
  "PN-20512": details("cash", "", "2026-12-17"),
  "PN-20540": details("corporate", "", null),
  "PN-20318": details("cash", "", null),
});
