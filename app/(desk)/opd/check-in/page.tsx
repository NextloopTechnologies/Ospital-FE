"use client";

import dynamic from "next/dynamic";

const BillingPage = dynamic(() => import("@/components/opd/billing/BillingPage"), { ssr: false });

export default function OpdCheckIn() {
  return <BillingPage />;
}
