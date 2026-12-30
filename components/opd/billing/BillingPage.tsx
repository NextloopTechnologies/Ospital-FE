"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Tabs } from "@/components/Tabs";
import { useLoad } from "@/components/opd/appointments/useAppointments";
import { billingService } from "@/services/billing";
import type { CheckInResult } from "@/types/billing";
import BillTab from "./BillTab";
import CashClosingTab from "./CashClosingTab";
import CheckInTab from "./CheckInTab";
import CheckedInView from "./CheckedInView";
import RefundsTab from "./RefundsTab";
import { printSlip } from "./printSlip";

export default function BillingPage() {
  const router = useRouter();
  const patientId = useSearchParams().get("patient");
  const [tab, setTab] = useState(0);
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<CheckInResult | null>(null);
  const refunds = useLoad(`refunds|${version}`, (signal) => billingService.getRefunds({ signal }));

  const refresh = () => setVersion((v) => v + 1);
  const waiting = refunds.data?.filter((r) => r.status === "waiting").length;
  const labels = ["Check-in", "OPD bill", waiting === undefined ? "Refund approvals" : `Refund approvals (${waiting})`, "Cash closing"];

  const checkedIn = (next: CheckInResult) => {
    setResult(next);
    refresh();
    router.replace("/opd/check-in");
    printSlip(next);
  };

  return (
    <div className="w-full space-y-4 p-3">
      <header className="space-y-1">
        <h2 className="text-xl font-bold text-foreground">Check-in and OPD billing</h2>
        <p className="text-xs text-muted-foreground">
          Check-in and OPD bill. Check-in makes the visit, the token and the bill in one step. The fee comes from the tariff.
        </p>
      </header>
      <Tabs labels={labels} activeTab={tab} onTabChange={setTab} ariaLabel="Check-in and billing" />
      <div role="tabpanel" aria-label={labels[tab]}>
        <div hidden={tab !== 0}>
          {result ? (
            <CheckedInView result={result} version={version} onChanged={refresh} onNext={() => setResult(null)} />
          ) : (
            <CheckInTab patientId={patientId} onCheckedIn={checkedIn} />
          )}
        </div>
        {tab === 1 && <BillTab version={version} onChanged={refresh} />}
        {tab === 2 && <RefundsTab refunds={refunds.data} status={refunds.status} onRetry={refunds.reload} onChanged={refresh} />}
        {tab === 3 && <CashClosingTab version={version} onChanged={refresh} />}
      </div>
    </div>
  );
}
