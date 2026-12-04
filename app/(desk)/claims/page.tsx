import { Suspense } from "react";
import ClaimsContent from "./ClaimsContent";

export default function ClaimsPage() {
  return (
    <Suspense
      fallback={<div className="flex justify-center items-center"></div>}
    >
      <ClaimsContent />
    </Suspense>
  );
}
