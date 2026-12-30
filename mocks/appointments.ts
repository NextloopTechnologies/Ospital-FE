// Demo data for the OPD Appointments page (mock service only). The demo day has bookings in every state;
// other days have the same sessions with nothing booked yet.
import type { Appointment, Doctor, Patient, WaitListEntry } from "@/types/appointments";
import type { SessionLayout } from "@/lib/appointments";

export const DEMO_DOCTORS: Doctor[] = [
  {
    id: "doc-meera",
    name: "Dr. Meera Joshi",
    department: "Orthopaedics",
    treats: ["fracture", "joint pain", "knee pain", "back pain", "sprain", "arthritis", "bone injury", "shoulder pain"],
    session: { label: "morning", start: "10:00", end: "13:00", slotMinutes: 10, room: "4" },
  },
  {
    id: "doc-sneha",
    name: "Dr. Sneha Deshpande",
    department: "Medicine",
    treats: ["fever", "diabetes", "blood pressure", "thyroid", "infections", "cough and cold", "stomach pain"],
    session: { label: "morning", start: "09:00", end: "12:00", slotMinutes: 10, room: "2" },
  },
  {
    id: "doc-anil",
    name: "Dr. Anil Kale",
    department: "Ophthalmology",
    treats: ["cataract", "glaucoma", "eye infection", "blurred vision", "dry eyes", "spectacle check"],
    session: { label: "afternoon", start: "14:00", end: "16:00", slotMinutes: 15, room: "6" },
  },
  {
    id: "doc-rahul",
    name: "Dr. Rahul Patil",
    department: "Dermatology",
    treats: ["acne", "eczema", "psoriasis", "skin allergy", "fungal infection", "hair loss"],
    session: { label: "morning", start: "10:30", end: "12:30", slotMinutes: 15, room: "7" },
  },
];

/** Dr. Anil Kale is on leave on the demo day. */
export const DEMO_LEAVE: Record<string, "demo-day"> = { "doc-anil": "demo-day" };

/** Dr. Rahul Patil is running late on the demo day, so his session moved an hour later. */
export const DEMO_LATE: Record<string, { start: string; end: string; reason: string }> = {
  "doc-rahul": { start: "11:30", end: "13:30", reason: "Doctor running late" },
};

export const DEMO_LAYOUTS: Record<string, SessionLayout> = {
  "doc-meera": { blocks: [{ time: "11:10", reason: "Ward round" }], walkInTimes: ["10:50", "11:50", "12:20", "12:50"] },
  "doc-sneha": { blocks: [{ time: "10:50", reason: "Ward round" }], walkInTimes: ["11:30", "11:50"] },
  "doc-anil": { blocks: [], walkInTimes: ["15:45"] },
  "doc-rahul": { blocks: [{ time: "12:30", reason: "Procedure" }], walkInTimes: ["13:15"] },
};

const patient = (
  id: string,
  name: string,
  age: number,
  sex: Patient["sex"],
  mobile: string,
  seenByDoctorIds: string[] = [],
  messageConsent = true,
): Patient => ({ id, patientNumber: id, name, age, sex, mobile, messageConsent, seenByDoctorIds });

export const buildDemoPatients = (): Patient[] => [
  patient("PN-20377", "Ramesh Kulkarni", 58, "male", "9822011873", ["doc-meera"]),
  patient("PN-19912", "Shobha Gore", 46, "female", "9823044106"),
  patient("PN-19744", "Asha Kadam", 39, "female", "9850033120", ["doc-meera"]),
  patient("PN-20451", "Lata Bhosale", 63, "female", "9822090412"),
  patient("PN-20470", "Vijay Pawar", 41, "male", "9890877451"),
  patient("PN-19650", "Prakash Mane", 52, "male", "9881234567", ["doc-meera"]),
  patient("PN-20118", "Sunita Rao", 34, "female", "9876544821"),
  patient("PN-18817", "Sunita Rao", 61, "female", "9876510937", ["doc-sneha"]),
  patient("PN-20533", "Sunita Rathi", 29, "female", "9876525560", [], false),
  patient("PN-20610", "Sunanda Jadhav", 44, "female", "9890122710"),
  patient("PN-20288", "Rahul Shinde", 36, "male", "9822055019"),
  patient("PN-20011", "Mohan Chavan", 67, "male", "9822310045", ["doc-sneha"]),
  patient("PN-20460", "Ganesh More", 55, "male", "9850022314", ["doc-meera"]),
  patient("PN-17702", "Ganesh S. More", 55, "male", "9850022314"),
  patient("PN-20102", "Seema Kulkarni", 51, "female", "9850441290"),
  patient("PN-19830", "Anil Deshmukh", 48, "male", "9763018822", ["doc-sneha"]),
  patient("PN-20205", "Priya Nair", 31, "female", "9920045671"),
  patient("PN-20399", "Dilip Patil", 55, "male", "9881907734", ["doc-sneha"]),
  patient("PN-20144", "Rekha Sawant", 42, "female", "9604412378"),
  patient("PN-20066", "Vinod Shah", 59, "male", "9823377104", ["doc-sneha"]),
  patient("PN-20512", "Neha Joshi", 27, "female", "9765012384", ["doc-rahul"]),
  patient("PN-20540", "Sachin Gaikwad", 33, "male", "9822741109"),
  patient("PN-20318", "Meena Kale", 49, "female", "9850192273"),
];

type Seed = Omit<Appointment, "id" | "date" | "patient"> & { patientId?: string; hold?: { name: string; mobile: string } };

const MEERA: Seed[] = [
  { doctorId: "doc-meera", time: "10:00", patientId: "PN-20377", visitType: "follow-up", bookedVia: "booking-link", reminder: "confirmed-by-reply", status: "arrived" },
  { doctorId: "doc-meera", time: "10:10", patientId: "PN-19912", visitType: "new", bookedVia: "desk", reminder: "24h-2h-sent", status: "arrived" },
  { doctorId: "doc-meera", time: "10:20", patientId: "PN-19744", visitType: "follow-up", bookedVia: "phone", reminder: "24h-2h-sent", status: "booked" },
  { doctorId: "doc-meera", time: "10:30", hold: { name: "Kiran Bhosale", mobile: "9850077120" }, visitType: "new", bookedVia: "phone", reminder: "24h-sent", status: "booked" },
  { doctorId: "doc-meera", time: "11:00", patientId: "PN-20451", visitType: "new", bookedVia: "booking-link", reminder: "24h-sent", status: "cancelled", cancelledBy: "reply", cancelReason: "Patient replied to cancel" },
  { doctorId: "doc-meera", time: "11:20", patientId: "PN-20470", visitType: "new", bookedVia: "booking-link", reminder: "24h-sent", status: "booked" },
  { doctorId: "doc-meera", time: "11:30", patientId: "PN-19650", visitType: "follow-up", bookedVia: "desk", reminder: "24h-sent", status: "booked" },
];

const SNEHA: Seed[] = [
  { doctorId: "doc-sneha", time: "09:00", patientId: "PN-20011", visitType: "follow-up", bookedVia: "desk", reminder: "confirmed-by-reply", status: "arrived" },
  { doctorId: "doc-sneha", time: "09:10", patientId: "PN-20102", visitType: "new", bookedVia: "booking-link", reminder: "24h-2h-sent", status: "arrived" },
  { doctorId: "doc-sneha", time: "09:20", patientId: "PN-19830", visitType: "follow-up", bookedVia: "phone", reminder: "24h-2h-sent", status: "arrived" },
  { doctorId: "doc-sneha", time: "09:30", patientId: "PN-20205", visitType: "new", bookedVia: "booking-link", reminder: "24h-2h-sent", status: "booked" },
  { doctorId: "doc-sneha", time: "09:40", patientId: "PN-20399", visitType: "follow-up", bookedVia: "desk", reminder: "24h-sent", status: "booked" },
  { doctorId: "doc-sneha", time: "10:00", patientId: "PN-20144", visitType: "new", bookedVia: "phone", reminder: "24h-sent", status: "booked" },
  { doctorId: "doc-sneha", time: "10:10", patientId: "PN-20066", visitType: "follow-up", bookedVia: "desk", reminder: "24h-sent", status: "booked" },
  { doctorId: "doc-sneha", time: "10:20", patientId: "PN-20318", visitType: "new", bookedVia: "wait-list", reminder: "confirmed-by-reply", status: "booked" },
];

// times are in the moved session (11:30–13:30)
const RAHUL: Seed[] = [
  { doctorId: "doc-rahul", time: "11:30", patientId: "PN-20512", visitType: "follow-up", bookedVia: "booking-link", reminder: "confirmed-by-reply", status: "arrived" },
  { doctorId: "doc-rahul", time: "11:45", patientId: "PN-20540", visitType: "new", bookedVia: "desk", reminder: "24h-2h-sent", status: "booked" },
  { doctorId: "doc-rahul", time: "12:00", hold: { name: "Farah Shaikh", mobile: "9930126648" }, visitType: "new", bookedVia: "phone", reminder: "24h-sent", status: "booked" },
];

// the working day before the demo day: visits are over, so they are completed, no-shows or cancelled
const PREVIOUS_DAY: Seed[] = [
  { doctorId: "doc-sneha", time: "09:00", patientId: "PN-20102", visitType: "follow-up", bookedVia: "booking-link", reminder: "confirmed-by-reply", status: "completed" },
  { doctorId: "doc-meera", time: "10:00", patientId: "PN-19650", visitType: "follow-up", bookedVia: "desk", reminder: "24h-2h-sent", status: "completed" },
  { doctorId: "doc-rahul", time: "10:30", patientId: "PN-20512", visitType: "new", bookedVia: "phone", reminder: "24h-2h-sent", status: "completed" },
  { doctorId: "doc-sneha", time: "09:20", hold: { name: "Ganesh More", mobile: "9822450016" }, visitType: "new", bookedVia: "phone", reminder: "24h-2h-sent", status: "no-show" },
  { doctorId: "doc-meera", time: "10:20", patientId: "PN-20288", visitType: "new", bookedVia: "wait-list", reminder: "confirmed-by-reply", status: "completed" },
  { doctorId: "doc-anil", time: "14:00", patientId: "PN-20144", visitType: "new", bookedVia: "booking-link", reminder: "24h-sent", status: "no-show" },
  { doctorId: "doc-meera", time: "10:40", patientId: "PN-20205", visitType: "new", bookedVia: "desk", reminder: "24h-sent", status: "cancelled", cancelledBy: "desk", cancelReason: "Patient asked" },
  { doctorId: "doc-anil", time: "14:15", patientId: "PN-20399", visitType: "follow-up", bookedVia: "desk", reminder: "24h-2h-sent", status: "completed" },
];

// the working day after the demo day: bookings made ahead
const NEXT_DAY: Seed[] = [
  { doctorId: "doc-anil", time: "14:00", patientId: "PN-20451", visitType: "new", bookedVia: "booking-link", reminder: "24h-sent", status: "booked" },
  { doctorId: "doc-sneha", time: "09:10", patientId: "PN-20470", visitType: "new", bookedVia: "phone", reminder: "none", status: "booked" },
  { doctorId: "doc-meera", time: "10:10", hold: { name: "Pooja Iyer", mobile: "9867012245" }, visitType: "new", bookedVia: "phone", reminder: "none", status: "booked" },
  { doctorId: "doc-rahul", time: "10:30", patientId: "PN-20540", visitType: "follow-up", bookedVia: "desk", reminder: "24h-sent", status: "booked" },
  { doctorId: "doc-meera", time: "10:30", patientId: "PN-20610", visitType: "new", bookedVia: "wait-list", reminder: "24h-sent", status: "booked" },
  { doctorId: "doc-sneha", time: "09:30", patientId: "PN-20118", visitType: "new", bookedVia: "booking-link", reminder: "none", status: "cancelled", cancelledBy: "reply", cancelReason: "Patient replied to cancel" },
  { doctorId: "doc-anil", time: "14:30", hold: { name: "Imran Khan", mobile: "9930887123" }, visitType: "new", bookedVia: "booking-link", reminder: "none", status: "booked" },
];

const toAppointments = (seeds: Seed[], date: string, patients: Patient[], prefix: string): Appointment[] =>
  seeds.map(({ patientId, hold, ...seed }, index) => {
    const p = patients.find((x) => x.id === patientId);
    return {
      ...seed,
      id: `${prefix}-${date}-${index + 1}`,
      date,
      patient: p
        ? { patientId: p.id, patientNumber: p.patientNumber, name: p.name, mobile: p.mobile }
        : { patientId: null, patientNumber: null, name: hold?.name ?? "", mobile: hold?.mobile ?? "" },
    };
  });

/** The demo day's bookings, for patients from `buildDemoPatients`. */
export const buildDemoAppointments = (date: string, patients: Patient[] = buildDemoPatients()): Appointment[] =>
  toAppointments([...MEERA, ...SNEHA, ...RAHUL], date, patients, "apt");

/** Bookings on the working days either side of the demo day, so the List view has other days to show. */
export const buildNearbyAppointments = (when: "previous" | "next", date: string, patients: Patient[] = buildDemoPatients()) =>
  toAppointments(when === "previous" ? PREVIOUS_DAY : NEXT_DAY, date, patients, `apt-${when}`);

export function buildDemoWaitList(date: string, patients: Patient[] = buildDemoPatients()): Omit<WaitListEntry, "status">[] {
  return (["PN-20610", "PN-20288"] as const).map((id, index) => {
    const p = patients.find((x) => x.id === id)!;
    return {
      id: `wl-${date}-${index + 1}`,
      doctorId: "doc-meera",
      date,
      patient: { id: p.id, patientNumber: p.patientNumber, name: p.name, mobile: p.mobile, messageConsent: p.messageConsent },
      lapsedTimes: [],
    };
  });
}
