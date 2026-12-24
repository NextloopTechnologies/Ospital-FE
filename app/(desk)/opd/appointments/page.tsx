"use client";

import dynamic from "next/dynamic";

// Rendered in the browser only, so the page opens on the user's today, not the build day.
const AppointmentsPage = dynamic(() => import("@/components/opd/appointments/AppointmentsPage"), { ssr: false });

export default function OpdAppointments() {
  return <AppointmentsPage />;
}
