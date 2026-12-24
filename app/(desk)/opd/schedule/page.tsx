"use client";

import dynamic from "next/dynamic";

// Rendered in the browser only, so it shares its day and mock data with Appointments.
const DoctorSchedulesPage = dynamic(() => import("@/components/opd/schedules/DoctorSchedulesPage"), { ssr: false });

export default function OpdDoctorSchedules() {
  return <DoctorSchedulesPage />;
}
