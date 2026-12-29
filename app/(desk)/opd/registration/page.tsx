"use client";

import dynamic from "next/dynamic";

const RegistrationPage = dynamic(() => import("@/components/opd/registration/RegistrationPage"), { ssr: false });

export default function OpdRegistration() {
  return <RegistrationPage />;
}
