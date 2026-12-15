"use client";

import { useParams } from "next/navigation";
import ClaimDetailPage from "@/components/claim-detail/ClaimDetailPage";

// New Claim Detail page, running on mock data (see services/claimDetail.ts). The working page is still /claims/[id].
export default function ClaimDetailRoute() {
  const params = useParams();
  const id = Array.isArray(params.id) ? params.id[0] : (params.id as string);
  return <ClaimDetailPage claimId={id} />;
}
