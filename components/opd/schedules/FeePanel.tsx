"use client";

import { useEffect, useState } from "react";
import DataTableHeader from "@/components/opd/common/DataTable/DataTableHeader";
import { FEE_COLUMNS } from "@/components/opd/config/tableColumns";
import { ErrorText } from "@/components/opd/appointments/AppointmentParts";
import { errorMessage } from "@/components/opd/appointments/useAppointments";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";
import type { FieldErrors } from "@/lib/appointments";
import { toNumber, validateFees } from "@/lib/schedule";
import { FEE_ROWS, FEE_VISITS } from "@/mocks/opdConfig";
import { scheduleService } from "@/services/schedule";
import type { DoctorSchedule, FeePayer, FeeTable, FeeVisit } from "@/types/schedule";
import { SchedulePanel } from "./SchedulePanel";

const feeKey = (payer: FeePayer, visit: FeeVisit) => `${payer}|${visit}`;

const toDraft = (fees: FeeTable) =>
  Object.fromEntries(Object.entries(fees).flatMap(([payer, byVisit]) => Object.entries(byVisit).map(([visit, fee]) => [`${payer}|${visit}`, String(fee)])));

const fromDraft = (draft: Record<string, string>): FeeTable => {
  const row = (payer: FeePayer) =>
    Object.fromEntries(FEE_VISITS.map(({ key }) => [key, toNumber(draft[feeKey(payer, key)])])) as Record<FeeVisit, number>;
  return { cash: row("cash"), insured: row("insured") };
};

export default function FeePanel({ schedule, onSaved, onUnsaved }: {
  schedule: DoctorSchedule;
  onSaved: (message: string) => void;
  onUnsaved: (unsaved: boolean) => void;
}) {
  const [fees, setFees] = useState(schedule.fees);
  const [draft, setDraft] = useState<Record<string, string> | null>(null); // null while only viewing
  const [errors, setErrors] = useState<FieldErrors<string>>({});
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);

  const original = toDraft(fees);
  const unsaved = draft !== null && Object.keys(original).some((key) => draft[key].trim() !== original[key]);
  useEffect(() => {
    onUnsaved(unsaved);
    return () => onUnsaved(false);
  }, [unsaved, onUnsaved]);

  const close = () => {
    setDraft(null);
    setErrors({});
    setSaveError("");
  };

  const save = async () => {
    const next = fromDraft(draft!);
    const found = validateFees(next);
    setErrors(found);
    setSaveError("");
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    try {
      await scheduleService.saveFees(schedule.doctorId, next);
      setFees(next);
      close();
      onSaved("Fees saved.");
    } catch (e) {
      setSaveError(errorMessage(e, "The fees could not be saved. Try again."));
    } finally {
      setSaving(false);
    }
  };

  const problem = saveError || Object.values(errors).find(Boolean);

  return (
    <SchedulePanel
      id="fee-title"
      title="Fee by payer and visit type"
      action={
        draft ? (
          <span className="flex gap-2">
            <Button size="sm" variant="outline" onClick={close} disabled={saving}>
              Cancel
            </Button>
            <Button size="sm" onClick={save} loading={saving}>
              Save fees
            </Button>
          </span>
        ) : (
          <Button size="sm" variant="outline" onClick={() => setDraft(original)}>
            Edit fees
          </Button>
        )
      }
    >
      <div className="overflow-hidden rounded-lg border">
        <Table>
          <DataTableHeader columns={FEE_COLUMNS} />
          <TableBody>
            {FEE_ROWS.map(({ key: payer, label }) => (
              <TableRow key={label}>
                <TableCell className="pl-4 whitespace-normal">{label}</TableCell>
                {FEE_VISITS.map(({ key: visit, label: visitLabel }) => (
                  <TableCell key={visit} className="pr-4 text-right whitespace-nowrap">
                    {!payer ? (
                      <span className="text-muted-foreground">Scheme rate</span>
                    ) : draft ? (
                      <Input
                        aria-label={`${label}, ${visitLabel}, in rupees`}
                        aria-invalid={errors[feeKey(payer, visit)] ? true : undefined}
                        aria-describedby={errors[feeKey(payer, visit)] ? "fee-error" : undefined}
                        inputMode="numeric"
                        disabled={saving}
                        value={draft[feeKey(payer, visit)]}
                        onChange={(e) => {
                          setDraft({ ...draft, [feeKey(payer, visit)]: e.target.value });
                          setErrors((current) => ({ ...current, [feeKey(payer, visit)]: undefined }));
                        }}
                        className="ml-auto h-8 w-20 text-right"
                      />
                    ) : (
                      `Rs ${fees[payer][visit]}`
                    )}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {problem && <ErrorText id="fee-error">{problem}</ErrorText>}
    </SchedulePanel>
  );
}
