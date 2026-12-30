"use client";

import { useEffect, useState } from "react";
import { AutoBadge, LABEL_CLASS, LoadError, SelectField, optionsOf } from "@/components/opd/appointments/AppointmentParts";
import { errorMessage, useDoctors, useLoad } from "@/components/opd/appointments/useAppointments";
import SectionCard from "@/components/opd/registration/SectionCard";
import { StatusChip } from "@/components/ui/status-chip";
import { defaultDoctorId, toDateKey } from "@/lib/appointments";
import { visitTypeReason } from "@/lib/billing";
import { PAYER_LABEL } from "@/mocks/registration";
import { billingService } from "@/services/billing";
import { registrationService } from "@/services/registration";
import type { PayerCategory } from "@/types/appointments";
import type { CheckInRequest, CheckInResult } from "@/types/billing";
import type { PatientRecord } from "@/types/registration";
import FeeCard from "./FeeCard";
import PatientPicker from "./PatientPicker";

const PAYER_OPTIONS = optionsOf(PAYER_LABEL);

export default function CheckInTab({ patientId, onCheckedIn }: { patientId: string | null; onCheckedIn: (result: CheckInResult) => void }) {
  const [date] = useState(() => toDateKey(new Date()));
  const [picked, setPicked] = useState<PatientRecord | null>(null);
  const [pickedDoctorId, setPickedDoctorId] = useState("");
  const [payer, setPayer] = useState<PayerCategory>("cash");
  const [payment, setPayment] = useState<CheckInRequest["payment"]>("cash");
  const [waiveReason, setWaiveReason] = useState("");
  const [waiveError, setWaiveError] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const doctors = useDoctors(date);
  const linked = useLoad(patientId, (signal) => registrationService.getRecord(patientId!, { signal }));
  const available = (doctors.data ?? []).filter((d) => d.session);
  const doctor = available.find((d) => d.id === pickedDoctorId) ?? available.find((d) => d.id === defaultDoctorId(available));

  const feeKey = doctor ? `${picked?.id ?? ""}|${doctor.id}|${payer}` : null;
  const fee = useLoad(feeKey, async (signal) => ({
    key: feeKey,
    fee: await billingService.getFee({ patientId: picked?.id ?? null, doctorId: doctor!.id, payer }, { signal }),
  }));
  const shownFee = fee.data?.key === feeKey ? fee.data.fee : null;

  const changeWaiveReason = (reason: string) => {
    setWaiveReason(reason);
    setWaiveError("");
  };

  const pick = (patient: PatientRecord) => {
    changeWaiveReason("");
    setPicked(patient);
    setPayer(patient.payerCategory ?? "cash");
    if (patient.bookedDoctorId) setPickedDoctorId(patient.bookedDoctorId);
    setError("");
  };

  useEffect(() => {
    if (linked.data) pick(linked.data);
  }, [linked.data]);

  const checkIn = async () => {
    if (!picked || !doctor) return;
    if (shownFee?.amount && payment === "waive" && !waiveReason.trim()) return setWaiveError("Enter the reason for waiving the fee.");
    setSaving(true);
    setError("");
    try {
      onCheckedIn(await billingService.checkIn({ patientId: picked.id, doctorId: doctor.id, payer, payment, waiveReason }));
    } catch (e) {
      setError(errorMessage(e, "The patient could not be checked in. Try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <fieldset disabled={saving} className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="grid min-w-0 gap-4">
        <PatientPicker
          selected={picked}
          onSelect={pick}
          loadingSelected={!!patientId && linked.status === "loading"}
          selectedError={linked.status === "error" ? "The patient could not be loaded. Search for them here." : ""}
        />
        {doctors.status === "error" ? (
          <LoadError message="Today's doctors could not be loaded." onRetry={doctors.reload} />
        ) : (
          <SectionCard id="visit-title" title="Visit" busy={doctors.status === "loading"}>
            <div className="grid items-start gap-3 sm:grid-cols-2">
              <SelectField
                label="Doctor"
                id="visit-doctor"
                required
                labelClassName={LABEL_CLASS}
                value={doctor?.id ?? ""}
                onChange={(id) => {
                  setPickedDoctorId(id);
                  setError("");
                }}
                options={available.map((d) => ({ value: d.id, label: `${d.name} · ${d.department}` }))}
                placeholder={doctors.data ? "No doctor has a session today" : "Loading doctors…"}
              />
              <SelectField<PayerCategory>
                label="Payer category"
                id="visit-payer"
                required
                labelClassName={LABEL_CLASS}
                value={payer}
                onChange={setPayer}
                options={PAYER_OPTIONS}
              />
            </div>
            {doctor && shownFee && (
              <div role="status" className="mt-3 flex items-start gap-2 text-xs text-muted-foreground">
                <span className="flex shrink-0 items-center gap-1.5">
                  Visit type <AutoBadge />
                  <StatusChip
                    showIcon={false}
                    tone={shownFee.visitType === "follow-up" ? "success" : "info"}
                    label={shownFee.visitType === "follow-up" ? "Follow-up" : "New"}
                  />
                </span>
                <span className="pt-0.5">{visitTypeReason(shownFee, doctor.name)}</span>
              </div>
            )}
          </SectionCard>
        )}
      </div>
      <FeeCard
        fee={shownFee}
        status={fee.status}
        onRetry={fee.reload}
        payment={payment}
        onPaymentChange={(next) => {
          setPayment(next);
          setWaiveError("");
        }}
        waiveReason={waiveReason}
        waiveError={waiveError}
        onWaiveReasonChange={changeWaiveReason}
        canCheckIn={!!picked && !!shownFee && fee.status === "ready"}
        saving={saving}
        error={error}
        onCheckIn={checkIn}
      />
    </fieldset>
  );
}
