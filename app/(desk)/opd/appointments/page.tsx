"use client";

import dynamic from "next/dynamic";

// OPD Appointments, running on mock data (see services/appointments.ts). Rendered in the browser only, so the page
// opens on the user's today rather than the day the page was built.
const AppointmentsPage = dynamic(() => import("@/components/opd/appointments/AppointmentsPage"), { ssr: false });

export default function OpdAppointments() {
  return <AppointmentsPage />;
}
