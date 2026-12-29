"use client";

import { LoadError, TwoLineText } from "@/components/opd/appointments/AppointmentParts";
import { useLoad } from "@/components/opd/appointments/useAppointments";
import DataTableHeader from "@/components/opd/common/DataTable/DataTableHeader";
import { EMERGENCY_RECORD_COLUMNS } from "@/components/opd/config/tableColumns";
import { Table, TableBody, TableCell, TableEmpty, TableRow, TableSkeletonRows } from "@/components/ui/table";
import { formatDayTitle, formatMobile, toDateKey } from "@/lib/appointments";
import { GENDER_LABEL } from "@/mocks/registration";
import { registrationService } from "@/services/registration";
import type { EmergencyRecord } from "@/types/registration";

const arrivedText = (arrivedAt: string) => {
  const date = new Date(arrivedAt);
  return `${formatDayTitle(toDateKey(date))}, ${date.toTimeString().slice(0, 5)}`;
};

const ageAndSex = ({ age, sex }: EmergencyRecord) =>
  [age !== null && `${age} years`, sex && GENDER_LABEL[sex]].filter(Boolean).join(" · ") || "Age and sex not recorded";

export default function EmergencyRecordsPage() {
  const { data, status, reload } = useLoad("emergency-records", (signal) => registrationService.getEmergencyRecords({ signal }));

  return (
    <div className="w-full space-y-3 p-3">
      <h2 className="text-xl font-bold text-foreground">Emergency records to complete</h2>
      <p className="text-sm text-muted-foreground">Emergency patients whose registration is not complete.</p>
      {status === "error" ? (
        <LoadError message="The emergency records could not be loaded." onRetry={reload} />
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card shadow-card" aria-busy={!data || undefined}>
          <Table>
            <DataTableHeader columns={EMERGENCY_RECORD_COLUMNS} />
            <TableBody>
              {!data && <TableSkeletonRows columns={EMERGENCY_RECORD_COLUMNS.length} rows={3} />}
              {data?.length === 0 && <TableEmpty colSpan={EMERGENCY_RECORD_COLUMNS.length}>No emergency records to complete</TableEmpty>}
              {data?.map((record) => (
                <TableRow key={record.id}>
                  <TableCell className="pl-4 font-semibold">{record.id}</TableCell>
                  <TableCell className="whitespace-normal">
                    <TwoLineText title={record.name ?? "Unknown patient"} detail={ageAndSex(record)} />
                  </TableCell>
                  <TableCell>{record.mobile ? formatMobile(record.mobile) : "—"}</TableCell>
                  <TableCell>{arrivedText(record.arrivedAt)}</TableCell>
                  <TableCell className="whitespace-normal">{record.missing.join(", ")}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
