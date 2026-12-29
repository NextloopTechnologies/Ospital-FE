"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { ErrorText, LABEL_CLASS, SelectField, optionsOf } from "@/components/opd/appointments/AppointmentParts";
import PossibleDuplicateDialog from "@/components/opd/appointments/PossibleDuplicateDialog";
import { errorMessage } from "@/components/opd/appointments/useAppointments";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { FieldErrors } from "@/lib/appointments";
import { ageOf, emptyNewPatient, formatBirthDate, validateNewPatient, type NewPatientField } from "@/lib/registration";
import { GENDER_LABEL, LANGUAGE_LABEL, PAYER_LABEL } from "@/mocks/registration";
import { appointmentsService } from "@/services/appointments";
import type { Patient } from "@/types/appointments";
import type { NewPatient } from "@/types/registration";
import SectionCard from "./SectionCard";

const SEX_OPTIONS = optionsOf(GENDER_LABEL);
const LANGUAGE_OPTIONS = optionsOf(LANGUAGE_LABEL);
const PAYER_OPTIONS = optionsOf(PAYER_LABEL);

type TextFieldProps = Omit<React.ComponentProps<typeof Input>, "id"> & { label: string; id: string; error?: string };

const TextField = ({ label, id, error, required, ...input }: TextFieldProps) => (
  <Field label={label} id={id} required={required} requiredMark="asterisk" labelClassName={LABEL_CLASS} error={error}>
    <Input autoComplete="off" {...input} />
  </Field>
);

type SaveKind = "save" | "check-in";

export default function RegistrationForm({ initial, checkMatch = false, onClose, onRegister, onUseExisting }: {
  initial: Partial<NewPatient>;
  checkMatch?: boolean;
  onClose: () => void;
  onRegister: (patient: NewPatient, checkIn: boolean) => Promise<void>;
  onUseExisting: (patient: Patient, checkIn: boolean) => Promise<void>;
}) {
  const [value, setValue] = useState<NewPatient>(() => ({ ...emptyNewPatient(), ...initial }));
  const [errors, setErrors] = useState<FieldErrors<NewPatientField>>({});
  const [failedSaves, setFailedSaves] = useState(0);
  const [saving, setSaving] = useState<SaveKind | null>(null);
  const [saveError, setSaveError] = useState("");
  const [duplicate, setDuplicate] = useState<{ matches: Patient[]; checkIn: boolean; beforeSave?: boolean } | null>(null);
  const [newMobile, setNewMobile] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (failedSaves > 0) formRef.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [failedSaves]);

  useEffect(() => {
    if (!checkMatch || !initial.mobile) return;
    const controller = new AbortController();
    appointmentsService
      .findDuplicatePatients(initial.mobile, { signal: controller.signal })
      .then((matches) => matches.length > 0 && setDuplicate({ matches, checkIn: false, beforeSave: true }))
      .catch(() => {}); // saving checks again
    return () => controller.abort();
  }, [checkMatch, initial.mobile]);

  const registerNew = async () => {
    if (!duplicate?.beforeSave) return onRegister(value, !!duplicate?.checkIn);
    setNewMobile(value.mobile);
    setDuplicate(null);
  };

  const change = (next: Partial<NewPatient>, ...fixed: NewPatientField[]) => {
    setValue((current) => ({ ...current, ...next }));
    setErrors((current) => Object.fromEntries(Object.entries(current).filter(([field]) => !(field in next) && !fixed.includes(field as NewPatientField))));
    setSaveError("");
  };

  const save = async (kind: SaveKind) => {
    const found = validateNewPatient(value);
    setErrors(found);
    setSaveError("");
    if (Object.keys(found).length > 0) {
      setFailedSaves((n) => n + 1);
      return;
    }
    const checkIn = kind === "check-in";
    setSaving(kind);
    try {
      const matches = value.mobile === newMobile ? [] : await appointmentsService.findDuplicatePatients(value.mobile);
      if (matches.length > 0) setDuplicate({ matches, checkIn });
      else await onRegister(value, checkIn);
    } catch (e) {
      setSaveError(errorMessage(e, "The registration could not be saved. Try again."));
    } finally {
      setSaving(null);
    }
  };

  return (
    <SectionCard
      id="registration-title"
      title="Registration"
      busy={saving !== null}
      action={
        <Button variant="outline" size="icon" className="size-8 text-primary" aria-label="Close the registration form" onClick={onClose} disabled={saving !== null}>
          <X aria-hidden="true" />
        </Button>
      }
    >
      <form
        ref={formRef}
        noValidate
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          void save("check-in");
        }}
      >
        <fieldset disabled={saving !== null} className="space-y-4">
          <div className="grid items-start gap-3 sm:grid-cols-3 xl:grid-cols-5">
            <TextField
              label="Name"
              id="new-name"
              required
              error={errors.name}
              value={value.name}
              onChange={(e) => change({ name: e.target.value })}
            />
            <SelectField
              label="Sex"
              id="new-sex"
              required
              labelClassName={LABEL_CLASS}
              error={errors.sex}
              value={value.sex}
              onChange={(sex) => change({ sex })}
              options={SEX_OPTIONS}
            />
            <TextField
              label="Date of birth"
              id="new-dob"
              error={errors.dateOfBirth}
              value={value.dateOfBirth}
              onChange={(e) => change({ dateOfBirth: formatBirthDate(e.target.value), age: "" })}
              placeholder="dd-mm-yyyy"
              inputMode="numeric"
            />
            <TextField
              label="or Age in years"
              id="new-age"
              error={errors.age}
              value={ageOf(value)}
              onChange={(e) => change({ age: e.target.value.replace(/\D/g, "") }, "dateOfBirth")}
              disabled={!!value.dateOfBirth}
              inputMode="numeric"
              maxLength={3}
            />
            <TextField
              label="Mobile"
              id="new-mobile"
              required
              error={errors.mobile}
              value={value.mobile}
              onChange={(e) => change({ mobile: e.target.value })}
              inputMode="tel"
            />
          </div>

          <div className="grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <TextField label="City" id="new-city" value={value.city} onChange={(e) => change({ city: e.target.value })} />
            <TextField label="State" id="new-state" value={value.state} onChange={(e) => change({ state: e.target.value })} />
            <TextField
              label="PIN code"
              id="new-pin"
              error={errors.pinCode}
              value={value.pinCode}
              onChange={(e) => change({ pinCode: e.target.value.replace(/\D/g, "") })}
              inputMode="numeric"
              maxLength={6}
            />
            <SelectField
              label="Preferred language"
              id="new-language"
              labelClassName={LABEL_CLASS}
              value={value.language}
              onChange={(language) => change({ language })}
              options={LANGUAGE_OPTIONS}
            />
          </div>

          <div className="grid items-start gap-3 sm:grid-cols-[1fr_auto]">
            <TextField
              label="Allergies"
              id="new-allergies"
              required={!value.noKnownAllergies}
              error={errors.allergies}
              value={value.allergies}
              disabled={value.noKnownAllergies}
              onChange={(e) => change({ allergies: e.target.value })}
              placeholder="For example Penicillin"
            />
            <label className="flex h-10 items-center gap-2 text-sm sm:mt-5.5">
              <Checkbox
                checked={value.noKnownAllergies}
                onCheckedChange={(checked) => change({ noKnownAllergies: checked === true, ...(checked === true && { allergies: "" }) }, "allergies")}
              />
              No known allergies
            </label>
          </div>

          <h4 className="text-sm font-semibold text-foreground">Payer</h4>
          <SelectField
            label="Payer category"
            id="new-payer"
            required
            labelClassName={LABEL_CLASS}
            value={value.payerCategory}
            onChange={(payerCategory) => change({ payerCategory })}
            options={PAYER_OPTIONS}
          />

          <div className="space-y-3">
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={value.messageConsent} onCheckedChange={(checked) => change({ messageConsent: checked === true })} />
              The patient agrees to be sent messages (reminders, receipts, wait-list offers).
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={value.privacyNoticeShown}
                onCheckedChange={(checked) => change({ privacyNoticeShown: checked === true })}
                aria-required
                aria-invalid={errors.privacyNoticeShown ? true : undefined}
                aria-describedby={errors.privacyNoticeShown ? "new-privacy-error" : undefined}
              />
              <span>
                The privacy notice was shown to the patient.
                <span aria-hidden="true" className="ml-0.5 text-critical">
                  *
                </span>
              </span>
            </label>
            {errors.privacyNoticeShown && <ErrorText id="new-privacy-error">{errors.privacyNoticeShown}</ErrorText>}
          </div>
        </fieldset>

        {saveError && <ErrorText>{saveError}</ErrorText>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => save("save")} loading={saving === "save"} disabled={saving !== null}>
            Save only
          </Button>
          <Button type="submit" loading={saving === "check-in"} disabled={saving !== null}>
            Save and check in
          </Button>
        </div>
      </form>

      {duplicate && (
        <PossibleDuplicateDialog
          matches={duplicate.matches}
          onUseExisting={(patient) => onUseExisting(patient, duplicate.checkIn)}
          onRegisterNew={registerNew}
          onClose={() => setDuplicate(null)}
        />
      )}
    </SectionCard>
  );
}
