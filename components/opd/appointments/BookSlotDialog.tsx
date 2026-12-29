"use client";

import { useState } from "react";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ActionDialog, type DialogAction } from "@/components/ui/dialog";
import { bookableTimes, formatDayTitle, suggestVisitType, validateHold, type FieldErrors } from "@/lib/appointments";
import { appointmentsService } from "@/services/appointments";
import type { Appointment, BookingRequest, Doctor, Patient, PatientRegistration, VisitType } from "@/types/appointments";
import { AutoBadge, COMPACT_FORM_DIALOG, ErrorText, InfoNote, LABEL_CLASS, Segmented, SelectField, SimpleSelect, SlotPicker } from "./AppointmentParts";
import PatientSearch from "./PatientSearch";
import RegisterPatientDialog from "./RegisterPatientDialog";
import { errorMessage, useDaySchedule } from "./useAppointments";

type Tab = "registered" | "new";

const VISIT_OPTIONS: { value: VisitType; label: string }[] = [
  { value: "new", label: "New" },
  { value: "follow-up", label: "Follow-up" },
];

const REMINDER_NOTE = "Confirmation now; reminders 24 hours and 2 hours before. The patient can reply to confirm or cancel.";
const WALK_IN_NOTE = "The patient is at the desk, so the booking starts as arrived.";
const HOLD_HELP = "Only name and mobile are held. Full registration happens at check-in.";

const SAVE_FAILED = "The booking could not be saved. Try again.";
const NO_MATCH_HELP = "Not a patient yet? Switch to “Not registered yet”.";

const doctorSessionLabel = (d: Doctor) => `${d.name} · ${d.department} · ${d.session?.label ?? "on leave"}`;

/**
 * Books a slot (Book a slot) or adds a walk-in. The patient is a registered one, or a new one who is registered in
 * a second step. Walk-ins may use the slots kept for walk-ins and start as arrived.
 */
export default function BookSlotDialog({
  walkIn = false,
  doctors,
  date,
  initialDoctorId,
  initialTime,
  initialPatient = null,
  version,
  onClose,
  onBooked,
}: {
  walkIn?: boolean;
  doctors: Doctor[];
  date: string;
  initialDoctorId: string | null;
  initialTime?: string;
  initialPatient?: Patient | null;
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
  const [patient, setPatient] = useState<Patient | null>(initialPatient);
  const [hold, setHold] = useState({ name: "", mobile: "" }); // a new patient's name and mobile
  const [visitOverride, setVisitOverride] = useState<VisitType | null>(null);
  const [draft, setDraft] = useState<PatientRegistration>(); // the registration form, kept when going back
  const [pickedTime, setPickedTime] = useState(initialTime ?? "");
  const [errors, setErrors] = useState<FieldErrors<"name" | "mobile" | "patient" | "time" | "booking">>({});

  const schedule = useDaySchedule(doctorId || null, date, version);
  const slots = schedule.data?.doctor.id === doctorId ? schedule.data.slots : [];
  const times = bookableTimes(slots, walkIn);
  // a picked slot that someone else has taken since no longer counts
  const time = schedule.status === "ready" && !times.includes(pickedTime) ? "" : pickedTime;
  const doctor = doctors.find((d) => d.id === doctorId);
  const autoVisit = tab === "registered" ? suggestVisitType(patient, doctorId) : "new";
  const visitType = visitOverride ?? autoVisit;

  const changeDoctor = (id: string) => {
    setDoctorId(id);
    setPickedTime("");
    setVisitOverride(null);
    setErrors((e) => ({ ...e, time: undefined, booking: undefined }));
  };

  const successMessage = (appointment: Appointment, name: string) =>
    walkIn ? `${name} added as a walk-in at ${appointment.time}.` : `Booked ${appointment.time} with ${doctor?.name} for ${name}.`;

  const request = (): Omit<BookingRequest, "patient" | "bookedVia"> => ({ doctorId, date, time: pickedTime, visitType, walkIn });

  /** Saves the booking and returns the success message. */
  const saveBooking = async (work: Promise<Appointment>) => {
    try {
      const appointment = await work;
      return successMessage(appointment, appointment.patient.name);
    } catch (e) {
      schedule.reload(); // the slot may just have been taken
      throw e;
    }
  };

  const bookPatient = (p: Patient, visit: VisitType) =>
    saveBooking(appointmentsService.book({ ...request(), visitType: visit, bookedVia: "desk", patient: { patientId: p.id } }));

  const bookRegistered = async () => {
    const next: typeof errors = {};
    if (!patient) next.patient = "Search for the patient and select them.";
    if (!time) next.time = "Choose an open slot.";
    setErrors(next);
    if (!patient || !time) return;
    try {
      onBooked(await bookPatient(patient, visitType));
    } catch (e) {
      // shown here, not by the dialog, so it goes away once the patient, doctor or slot is changed
      setErrors({ booking: errorMessage(e, SAVE_FAILED) });
    }
  };

  const toRegister = () => {
    const next: typeof errors = validateHold(hold.name, hold.mobile);
    if (!time) next.time = "Choose an open slot.";
    setErrors(next);
    if (Object.keys(next).length === 0) setStep("register");
  };

  const changeHold = (change: Partial<typeof hold>) => {
    setHold({ ...hold, ...change });
    setErrors(({ name, mobile, ...rest }) => ({ ...rest, ...("name" in change ? { mobile } : { name }) }));
  };

  const backFromRegister = (filled: PatientRegistration) => {
    setDraft(filled);
    setHold({ name: filled.name, mobile: filled.mobile });
    if (!time) setErrors({ time: `The ${pickedTime} slot is no longer open. Choose another slot.` });
    setStep("book");
  };

  if (step === "register") {
    return (
      <RegisterPatientDialog
        title={walkIn ? "Register the walk-in" : "Register the patient and book"}
        note={`Slot ${pickedTime} with ${doctor?.name}. The slot is booked only when the registration is saved.`}
        saveLabel={`Save registration and ${walkIn ? "add" : "book"} ${pickedTime}`}
        initialName={hold.name}
        initialMobile={hold.mobile}
        draft={draft}
        onBack={backFromRegister}
        onClose={onClose}
        onSave={(registration) => saveBooking(appointmentsService.registerAndBook(registration, { ...request(), bookedVia: "desk" }))}
        // a patient found by the duplicate check may have seen this doctor before
        onUseExisting={(existing) => bookPatient(existing, visitOverride ?? suggestVisitType(existing, doctorId))}
        onDone={onBooked}
      />
    );
  }

  const primaryAction: DialogAction =
    tab === "new"
      ? { label: "Next", onClick: toRegister }
      : {
          label: `${walkIn ? "Add walk-in" : "Book"}${time ? ` ${time}` : ""}`,
          onClick: bookRegistered,
          // a walk-in says what is missing when the button is pressed
          disabled: !walkIn && (!patient || !time || schedule.status !== "ready"),
        };
  // Book is disabled until both are chosen, so say what it waits for
  const missing = [!patient && "select a patient", !time && "choose an open slot"].filter(Boolean);

  return (
    <ActionDialog
      open
      onClose={onClose}
      {...COMPACT_FORM_DIALOG}
      title={walkIn ? "Add a walk-in" : "Book a slot"}
      description="Choose the patient, the doctor and an open slot."
      hideDescription
      secondaryAction={{ label: "Cancel", onClick: onClose }}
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
          selected={patient}
          onSelect={(p) => {
            setPatient(p);
            setVisitOverride(null);
            setErrors((e) => ({ ...e, patient: undefined, booking: undefined }));
          }}
          noMatchHelp={NO_MATCH_HELP}
          error={errors.patient}
        />
      ) : (
        <div className="flex flex-col gap-2">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name" id="hold-name" error={errors.name} labelClassName={LABEL_CLASS}>
              <Input value={hold.name} onChange={(e) => changeHold({ name: e.target.value })} autoComplete="off" />
            </Field>
            <Field label="Mobile" id="hold-mobile" error={errors.mobile} labelClassName={LABEL_CLASS}>
              <Input value={hold.mobile} onChange={(e) => changeHold({ mobile: e.target.value })} inputMode="tel" autoComplete="off" />
            </Field>
          </div>
          {!walkIn && <p className="text-xs text-muted-foreground">{HOLD_HELP}</p>}
        </div>
      )}

      <div className="grid gap-5">
        <SelectField
          label="Doctor and session"
          id="book-doctor"
          labelClassName={LABEL_CLASS}
          value={doctorId}
          onChange={changeDoctor}
          options={available.map((d) => ({ value: d.id, label: doctorSessionLabel(d) }))}
          placeholder="Choose a doctor"
        />
        <div className="flex flex-col gap-1.5">
          <span className="flex items-center gap-2">
            <label htmlFor="book-visit" className={LABEL_CLASS}>
              Visit type
            </label>
            {/* filled in from the patient's past visits with this doctor until someone changes it */}
            {visitOverride === null && <AutoBadge />}
          </span>
          <SimpleSelect<VisitType> id="book-visit" value={visitType} onChange={setVisitOverride} options={VISIT_OPTIONS} />
        </div>
      </div>

      <SlotPicker
        label={["Open slots", doctor?.name, !walkIn && formatDayTitle(date)].filter(Boolean).join(" · ")}
        times={times}
        value={time}
        onChange={(t) => {
          setPickedTime(t);
          setErrors((e) => ({ ...e, time: undefined, booking: undefined }));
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

      {errors.booking && <ErrorText>{errors.booking}</ErrorText>}
      {!walkIn && tab === "registered" && times.length > 0 && missing.length > 0 && (
        <p role="status" className="text-xs text-muted-foreground">
          To book, {missing.join(" and ")}.
        </p>
      )}

      <InfoNote auto>{walkIn ? WALK_IN_NOTE : REMINDER_NOTE}</InfoNote>
    </ActionDialog>
  );
}
