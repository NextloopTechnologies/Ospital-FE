import { emptyRegistration, validateRegistration, type FieldErrors, type RegistrationField } from "@/lib/appointments";
import { DEFAULT_STATE } from "@/mocks/registration";
import type { NewPatient } from "@/types/registration";

export type NewPatientField = RegistrationField | "dateOfBirth" | "pinCode";

export const emptyNewPatient = (): NewPatient => ({
  ...emptyRegistration(),
  dateOfBirth: "",
  state: DEFAULT_STATE,
  pinCode: "",
  language: "english",
  messageConsent: true,
});

/** "05091997" or "05-09-1997" as "05-09-1997", also while it is being typed. */
export function formatBirthDate(text: string): string {
  const digits = text.replace(/\D/g, "").slice(0, 8);
  return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join("-");
}

/** Full years since a dd-mm-yyyy date, or null when it is not a real past date. */
function ageOn(dateOfBirth: string, today = new Date()): number | null {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(dateOfBirth);
  if (!match) return null;
  const [day, month, year] = match.slice(1).map(Number);
  const born = new Date(year, month - 1, day);
  if (born.getDate() !== day || born.getMonth() !== month - 1 || born > today) return null;
  const hadBirthday = today.getMonth() > month - 1 || (today.getMonth() === month - 1 && today.getDate() >= day);
  return today.getFullYear() - year - (hadBirthday ? 0 : 1);
}

/** The age to save: from the date of birth when there is one, else as typed. */
export const ageOf = ({ dateOfBirth, age }: Pick<NewPatient, "dateOfBirth" | "age">) =>
  dateOfBirth ? String(ageOn(dateOfBirth) ?? "") : age;

export function validateNewPatient(patient: NewPatient): FieldErrors<NewPatientField> {
  const errors: FieldErrors<NewPatientField> = validateRegistration({ ...patient, age: ageOf(patient) });
  if (patient.dateOfBirth && errors.age) {
    delete errors.age;
    errors.dateOfBirth = "Enter a real past date as dd-mm-yyyy.";
  } else if (!patient.age.trim() && errors.age) {
    errors.age = "Enter the date of birth or the age.";
  }
  if (patient.pinCode && !/^\d{6}$/.test(patient.pinCode)) errors.pinCode = "Enter a 6-digit PIN code.";
  return errors;
}

/** What was searched for, put in the field it belongs to. */
export function fromSearch(query: string): Partial<NewPatient> {
  if (!/\d/.test(query)) return { name: query };
  return /\p{L}/u.test(query) ? {} : { mobile: query };
}

export const minutesLeft = (expiresAt: string, now: number) => Math.max(0, Math.ceil((Date.parse(expiresAt) - now) / 60_000));
