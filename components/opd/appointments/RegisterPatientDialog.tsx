"use client";

import { useState } from "react";
import { OutlinedInput } from "@/components/ui/outlined-field";
import { OutlinedSelect } from "@/components/ui/outlined-select";
import { Checkbox } from "@/components/ui/checkbox";
import { ActionDialog } from "@/components/ui/dialog";
import {
  PAYER_LABEL,
  SEX_LABEL,
  emptyRegistration,
  validateRegistration,
  type FieldErrors,
  type RegistrationField,
} from "@/lib/appointments";
import type { PatientRegistration, PayerCategory, Sex } from "@/types/appointments";
import { InfoNote, LARGE_FORM_DIALOG } from "./AppointmentParts";

const SEX_OPTIONS = (Object.keys(SEX_LABEL) as Sex[]).map((value) => ({ value, label: SEX_LABEL[value] }));
const PAYER_OPTIONS = (Object.keys(PAYER_LABEL) as PayerCategory[]).map((value) => ({ value, label: PAYER_LABEL[value] }));

/**
 * The OPD registration form in a dialog, used to register and book a new patient and to complete the registration
 * of a booking that holds only a name and mobile. It validates the fields; `onSave` does the saving and returns the
 * success message, or throws with the reason it failed.
 */
export default function RegisterPatientDialog({
  title,
  note,
  saveLabel,
  initialName,
  initialMobile,
  onBack,
  onClose,
  onSave,
  onDone,
}: {
  title: string;
  note: React.ReactNode;
  saveLabel: string;
  initialName: string;
  initialMobile: string;
  /** Where Back goes; closes the dialog when not given. */
  onBack?: () => void;
  onClose: () => void;
  onSave: (registration: PatientRegistration) => Promise<string>;
  onDone: (message: string) => void;
}) {
  const [value, setValue] = useState<PatientRegistration>(emptyRegistration(initialName, initialMobile));
  const [errors, setErrors] = useState<FieldErrors<RegistrationField>>({});
  const set = <K extends keyof PatientRegistration>(key: K, v: PatientRegistration[K]) => setValue({ ...value, [key]: v });

  const save = async () => {
    const next = validateRegistration(value);
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    onDone(await onSave(value));
  };

  return (
    <ActionDialog
      open
      onClose={onClose}
      {...LARGE_FORM_DIALOG}
      title={title}
      errorFallback="The registration could not be saved. Try again."
      secondaryAction={{ label: "Back", onClick: onBack ?? onClose }}
      primaryAction={{ label: saveLabel, onClick: save }}
    >
      <InfoNote>{note}</InfoNote>
      <div className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <OutlinedInput id="reg-name" label="Name" required error={errors.name} value={value.name} onChange={(e) => set("name", e.target.value)} autoComplete="off" />
          <OutlinedSelect
            id="reg-sex"
            label="Sex"
            required
            error={errors.sex}
            value={value.sex}
            onChange={(v) => set("sex", v as Sex)}
            options={SEX_OPTIONS}
            placeholder="Choose"
          />
          <OutlinedInput
            id="reg-age"
            label="Age in years"
            required
            error={errors.age}
            value={value.age}
            onChange={(e) => set("age", e.target.value.replace(/[^\d]/g, ""))}
            inputMode="numeric"
            maxLength={3}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <OutlinedInput
            id="reg-mobile"
            label="Mobile"
            required
            error={errors.mobile}
            value={value.mobile}
            onChange={(e) => set("mobile", e.target.value)}
            inputMode="tel"
            autoComplete="off"
          />
          <OutlinedInput id="reg-city" label="City" value={value.city} onChange={(e) => set("city", e.target.value)} />
        </div>

        <div className="grid items-start gap-3 sm:grid-cols-[1fr_auto]">
          <OutlinedInput
            id="reg-allergies"
            label="Allergies"
            value={value.noKnownAllergies ? "" : value.allergies}
            disabled={value.noKnownAllergies}
            onChange={(e) => set("allergies", e.target.value)}
            placeholder="For example Penicillin"
          />
          <label className="flex h-10 items-center gap-2 text-sm">
            <Checkbox
              checked={value.noKnownAllergies}
              onCheckedChange={(checked) => setValue({ ...value, noKnownAllergies: checked === true, allergies: checked === true ? "" : value.allergies })}
            />
            No known allergies
          </label>
        </div>

        <OutlinedSelect
          id="reg-payer"
          label="Payer category"
          required
          value={value.payerCategory}
          onChange={(v) => set("payerCategory", v as PayerCategory)}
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
          {errors.privacyNoticeShown && (
            <p id="reg-privacy-error" role="alert" className="text-xs font-semibold text-critical-text">
              {errors.privacyNoticeShown}
            </p>
          )}
        </div>
      </div>
    </ActionDialog>
  );
}
