"use client";

import { useState } from "react";
import { OutlinedInput } from "@/components/ui/outlined-field";
import { OutlinedSelect } from "@/components/ui/outlined-select";
import { ActionDialog } from "@/components/ui/dialog";
import {
  bookableTimes,
  suggestVisitType,
  validateHold,
  type FieldErrors,
} from "@/lib/appointments";
import { appointmentsService } from "@/services/appointments";
import type { Appointment, BookingRequest, Doctor, Patient, VisitType } from "@/types/appointments";
import { AutoBadge, COMPACT_FORM_DIALOG, InfoNote, Segmented, SlotPicker } from "./AppointmentParts";
import PatientSearch from "./PatientSearch";
import RegisterPatientDialog from "./RegisterPatientDialog";
import { useDaySchedule } from "./useAppointments";

type Tab = "registered" | "new";

const VISIT_OPTIONS: { value: VisitType; label: string }[] = [
  { value: "new", label: "New" },
  { value: "follow-up", label: "Follow-up" },
];

const REMINDER_NOTE = "Confirmation now; reminders 24 hours and 2 hours before. The patient can reply to confirm or cancel.";
const WALK_IN_NOTE = "The patient is at the desk, so the booking starts as arrived.";
const HOLD_HELP = "Hold keeps only the name and mobile. Full registration happens at check-in.";

const doctorSessionLabel = (d: Doctor) => `${d.name} · ${d.department} · ${d.session?.label ?? "on leave"}`;

/**
 * Books a slot (Book a slot) or adds a walk-in. The patient is a registered one, or a new one who is registered in
 * a second step; a booking can also just hold the slot with a name and mobile. Walk-ins may use the slots kept for
 * walk-ins and start as arrived.
 */
export default function BookSlotDialog({
  walkIn = false,
  doctors,
  date,
  initialDoctorId,
  initialTime,
  version,
  onClose,
  onBooked,
}: {
  walkIn?: boolean;
  doctors: Doctor[];
  date: string;
  initialDoctorId: string | null;
  initialTime?: string;
  version: number;
  onClose: () => void;
  onBooked: (message: string) => void;
}) {
  const available = doctors.filter((d) => d.session);
  const [doctorId, setDoctorId] = useState(
    available.some((d) => d.id === initialDoctorId) ? initialDoctorId! : (available[0]?.id ?? ""),
  );
  const [tab, setTab] = useState<Tab>("registered");
  const [step, setStep] = useState<"book" | "register">("book");
  const [patient, setPatient] = useState<Patient | null>(null);
  const [hold, setHold] = useState({ name: "", mobile: "" }); // a new patient's name and mobile
  const [visitOverride, setVisitOverride] = useState<VisitType | null>(null);
  const [time, setTime] = useState(initialTime ?? "");
  const [errors, setErrors] = useState<FieldErrors<"name" | "mobile" | "patient" | "time">>({});

  const schedule = useDaySchedule(doctorId || null, date, version);
  const slots = schedule.data?.doctor.id === doctorId ? schedule.data.slots : [];
  const times = bookableTimes(slots, walkIn);
  const doctor = doctors.find((d) => d.id === doctorId);
  const autoVisit = tab === "registered" ? suggestVisitType(patient, doctorId) : "new";
  const visitType = visitOverride ?? autoVisit;

  const changeDoctor = (id: string) => {
    setDoctorId(id);
    setTime("");
    setVisitOverride(null);
  };

  const successMessage = (appointment: Appointment, name: string) =>
    walkIn ? `${name} added as a walk-in at ${appointment.time}.` : `Booked ${appointment.time} with ${doctor?.name} for ${name}.`;

  const request = (): Omit<BookingRequest, "patient" | "bookedVia"> => ({ doctorId, date, time, visitType, walkIn });

  const bookRegistered = async () => {
    const next: typeof errors = {};
    if (!patient) next.patient = "Search for the patient and select them.";
    if (!time) next.time = "Choose an open slot.";
    setErrors(next);
    if (!patient || !time) return;
    const appointment = await appointmentsService.book({ ...request(), bookedVia: "desk", patient: { patientId: patient.id } });
    onBooked(successMessage(appointment, patient.name));
  };

  const checkHold = () => {
    const next: typeof errors = validateHold(hold.name, hold.mobile);
    if (!time) next.time = "Choose an open slot.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const holdSlot = async () => {
    if (!checkHold()) return;
    const appointment = await appointmentsService.book({ ...request(), bookedVia: "phone", patient: hold });
    onBooked(successMessage(appointment, hold.name.trim()));
  };

  const toRegister = () => {
    if (checkHold()) setStep("register");
  };

  if (step === "register") {
    return (
      <RegisterPatientDialog
        title={walkIn ? "Register the walk-in" : "Register the patient and book"}
        note={`Slot ${time} with ${doctor?.name}. The slot is booked only when the registration is saved.`}
        saveLabel={`Save registration and ${walkIn ? "add" : "book"} ${time}`}
        initialName={hold.name}
        initialMobile={hold.mobile}
        onBack={() => setStep("book")}
        onClose={onClose}
        onSave={async (registration) => {
          const appointment = await appointmentsService.registerAndBook(registration, { ...request(), bookedVia: "desk" });
          return successMessage(appointment, registration.name.trim());
        }}
        onDone={onBooked}
      />
    );
  }

  const slotSuffix = time ? ` ${time}` : "";
  const primaryAction =
    tab === "registered"
      ? { label: `${walkIn ? "Add walk-in" : "Book"}${slotSuffix}`, onClick: bookRegistered }
      : { label: "Next", onClick: toRegister };
  // a booking ahead can just hold the slot with a name and mobile; a walk-in is registered now
  const extraActions = tab === "new" && !walkIn ? [{ label: `Hold${slotSuffix} with name and mobile`, onClick: holdSlot }] : [];

  return (
    <ActionDialog
      open
      onClose={onClose}
      {...COMPACT_FORM_DIALOG}
      title={walkIn ? "Add a walk-in" : "Book a slot"}
      description="Choose the patient, the doctor and an open slot."
      hideDescription
      errorFallback="The booking could not be saved. Try again."
      secondaryAction={{ label: "Cancel", onClick: onClose }}
      extraActions={extraActions}
      primaryAction={primaryAction}
    >
      <div>
        <Segmented<Tab>
          label="Patient"
          value={tab}
          onChange={(value) => {
            setTab(value);
            setErrors({});
            setVisitOverride(null);
          }}
          options={[
            { value: "registered", label: "Registered patient" },
            { value: "new", label: "Not registered yet" },
          ]}
        />
      </div>

      {tab === "registered" ? (
        <PatientSearch
          id="book-search"
          selectedId={patient?.id ?? null}
          onSelect={(p) => {
            setPatient(p);
            setVisitOverride(null);
            setErrors((e) => ({ ...e, patient: undefined }));
          }}
          error={errors.patient}
        />
      ) : (
        <div className="flex flex-col gap-2">
          <div className="grid gap-3 sm:grid-cols-2">
            <OutlinedInput
              id="hold-name"
              label="Name"
              error={errors.name}
              value={hold.name}
              onChange={(e) => setHold({ ...hold, name: e.target.value })}
              autoComplete="off"
            />
            <OutlinedInput
              id="hold-mobile"
              label="Mobile"
              error={errors.mobile}
              value={hold.mobile}
              onChange={(e) => setHold({ ...hold, mobile: e.target.value })}
              inputMode="tel"
              autoComplete="off"
            />
          </div>
          {!walkIn && <p className="text-xs text-muted-foreground">{HOLD_HELP}</p>}
        </div>
      )}

      <div className="grid gap-5">
        <OutlinedSelect
          id="book-doctor"
          label="Doctor and session"
          value={doctorId}
          onChange={changeDoctor}
          options={available.map((d) => ({ value: d.id, label: doctorSessionLabel(d) }))}
          placeholder="Choose a doctor"
        />
        <OutlinedSelect
          id="book-visit"
          label={
            <>
              Visit type
              {/* filled in from the patient's past visits with this doctor until someone changes it */}
              {visitOverride === null && <AutoBadge />}
            </>
          }
          value={visitType}
          onChange={(v) => setVisitOverride(v as VisitType)}
          options={VISIT_OPTIONS}
        />
      </div>

      <SlotPicker
        label={`Open slots · ${doctor?.name ?? ""}`}
        times={times}
        value={time}
        onChange={(t) => {
          setTime(t);
          setErrors((e) => ({ ...e, time: undefined }));
        }}
        loading={schedule.status === "loading" && slots.length === 0}
        error={errors.time}
      />
      {schedule.status === "error" && (
        <p role="alert" className="text-sm text-critical-text">
          The open slots could not be loaded.{" "}
          <button type="button" className="font-semibold underline" onClick={schedule.reload}>
            Try again
          </button>
        </p>
      )}

      <InfoNote auto>{walkIn ? WALK_IN_NOTE : REMINDER_NOTE}</InfoNote>
    </ActionDialog>
  );
}
