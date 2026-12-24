"use client";

import { useEffect, useRef, useState } from "react";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { ActionDialog } from "@/components/ui/dialog";
import {
  PAYER_LABEL,
  GENDER_LABEL,
  emptyRegistration,
  validateRegistration,
  type FieldErrors,
  type RegistrationField,
} from "@/lib/appointments";
import { appointmentsService } from "@/services/appointments";
import type { Patient, PatientRegistration } from "@/types/appointments";
import { ErrorText, InfoNote, LARGE_FORM_DIALOG, SelectField, optionsOf } from "./AppointmentParts";
import PossibleDuplicateDialog from "./PossibleDuplicateDialog";

const GENDER_OPTIONS = optionsOf(GENDER_LABEL);
const PAYER_OPTIONS = optionsOf(PAYER_LABEL);

/** The error summary lists the problems in the order of the form. */
const FIELD_ORDER: RegistrationField[] = ["name", "sex", "age", "mobile", "allergies", "privacyNoticeShown"];

/**
 * The OPD registration form in a dialog, used to register and book a new patient and to complete the registration
 * of a booking that holds only a name and mobile. It validates the fields and checks for a possible duplicate;
 * `onSave` (or `onUseExisting`, for a patient found by that check) does the saving and returns the success message,
 * or throws with the reason it failed.
 */
export default function RegisterPatientDialog({
  title,
  note,
  saveLabel,
  initialName,
  initialMobile,
  draft,
  onBack,
  onClose,
  onSave,
  onUseExisting,
  onDone,
}: {
  title: string;
  note: React.ReactNode;
  saveLabel: string;
  initialName: string;
  initialMobile: string;
  /** What was filled in before Back was pressed, to carry on from. */
  draft?: PatientRegistration;
  /** Where Back goes, given what is filled in so far; closes the dialog when not given. */
  onBack?: (draft: PatientRegistration) => void;
  onClose: () => void;
  onSave: (registration: PatientRegistration) => Promise<string>;
  onUseExisting: (patient: Patient) => Promise<string>;
  onDone: (message: string) => void;
}) {
  const [value, setValue] = useState<PatientRegistration>({ ...emptyRegistration(), ...draft, name: initialName, mobile: initialMobile });
  const [errors, setErrors] = useState<FieldErrors<RegistrationField>>({});
  const [matches, setMatches] = useState<Patient[]>([]); // registered patients who may be the same person
  const [failedSaves, setFailedSaves] = useState(0);
  const summaryRef = useRef<HTMLDivElement>(null);
  const problems = FIELD_ORDER.flatMap((field) => errors[field] ?? []);

  // the summary is above the form, so bring it into view when a save is stopped
  useEffect(() => {
    if (failedSaves > 0) summaryRef.current?.focus();
  }, [failedSaves]);

  const change = (next: Partial<PatientRegistration>) => {
    setValue({ ...value, ...next });
    const fixed = "noKnownAllergies" in next ? ["allergies"] : Object.keys(next);
    setErrors(Object.fromEntries(Object.entries(errors).filter(([field]) => !fixed.includes(field))));
  };
  const set = <K extends keyof PatientRegistration>(key: K, v: PatientRegistration[K]) => change({ [key]: v });

  const save = async () => {
    const next = validateRegistration(value);
    setErrors(next);
    if (Object.keys(next).length > 0) {
      setFailedSaves((n) => n + 1);
      return;
    }
    const found = await appointmentsService.findDuplicatePatients(value.mobile);
    if (found.length > 0) setMatches(found);
    else onDone(await onSave(value));
  };

  return (
    <>
      <ActionDialog
        open
        onClose={onClose}
        {...LARGE_FORM_DIALOG}
        title={title}
        errorFallback="The registration could not be saved. Try again."
        secondaryAction={{ label: "Back", onClick: () => (onBack ? onBack(value) : onClose()) }}
        primaryAction={{ label: saveLabel, onClick: save }}
      >
        <InfoNote>{note}</InfoNote>
        {problems.length > 0 && (
          <div
            ref={summaryRef}
            tabIndex={-1}
            role="alert"
            className="rounded-lg border border-critical bg-critical-bg px-3 py-2 text-sm text-critical-text outline-none"
          >
            <p className="font-semibold">Fix these before saving:</p>
            <ul className="list-disc pl-5">
              {problems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Name" id="reg-name" required requiredMark="asterisk" error={errors.name}>
              <Input value={value.name} onChange={(e) => set("name", e.target.value)} placeholder="Patient's full name" autoComplete="off" />
            </Field>
            <SelectField
              label="Sex"
              id="reg-sex"
              required
              error={errors.sex}
              value={value.sex}
              onChange={(v) => set("sex", v)}
              options={GENDER_OPTIONS}
              placeholder="Choose"
            />
            <Field label="Age in years" id="reg-age" required requiredMark="asterisk" error={errors.age}>
              <Input value={value.age} onChange={(e) => set("age", e.target.value.replace(/[^\d]/g, ""))} placeholder="For example 34" inputMode="numeric" maxLength={3} />
            </Field>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Mobile" id="reg-mobile" required requiredMark="asterisk" error={errors.mobile}>
              <Input value={value.mobile} onChange={(e) => set("mobile", e.target.value)} placeholder="10-digit mobile number" inputMode="tel" autoComplete="off" />
            </Field>
            <Field label="City" id="reg-city">
              <Input value={value.city} onChange={(e) => set("city", e.target.value)} placeholder="For example Pune" />
            </Field>
          </div>

          <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <Field label="Allergies" id="reg-allergies" required={!value.noKnownAllergies} requiredMark="asterisk" error={errors.allergies}>
              <Input
                value={value.noKnownAllergies ? "" : value.allergies}
                disabled={value.noKnownAllergies}
                onChange={(e) => set("allergies", e.target.value)}
                placeholder="For example Penicillin"
              />
            </Field>
            <label className="flex h-10 items-center gap-2 text-sm sm:mt-6.5">
              <Checkbox
                checked={value.noKnownAllergies}
                onCheckedChange={(checked) => change({ noKnownAllergies: checked === true, allergies: checked === true ? "" : value.allergies })}
              />
              No known allergies
            </label>
          </div>

          <SelectField
            label="Payer category"
            id="reg-payer"
            required
            value={value.payerCategory}
            onChange={(v) => set("payerCategory", v)}
            options={PAYER_OPTIONS}
          />

          <div className="flex flex-col gap-1">
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={value.privacyNoticeShown}
                onCheckedChange={(checked) => set("privacyNoticeShown", checked === true)}
                aria-invalid={errors.privacyNoticeShown ? true : undefined}
                aria-describedby={errors.privacyNoticeShown ? "reg-privacy-error" : undefined}
              />
              <span>
                The privacy notice was shown to the patient.
                <span aria-hidden="true" className="ml-1 text-critical">
                  *
                </span>
                <span className="sr-only"> (required)</span>
              </span>
            </label>
            {errors.privacyNoticeShown && <ErrorText id="reg-privacy-error">{errors.privacyNoticeShown}</ErrorText>}
          </div>
        </div>
      </ActionDialog>
      {matches.length > 0 && (
        <PossibleDuplicateDialog
          matches={matches}
          onUseExisting={async (patient) => onDone(await onUseExisting(patient))}
          onRegisterNew={async () => onDone(await onSave(value))}
          onClose={() => setMatches([])}
        />
      )}
    </>
  );
}
