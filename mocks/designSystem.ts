// Sample data for the component stories and tests (no API involved).
export type SampleClaimRow = {
  ref: string;
  patient: string;
  payer: string;
  amount: number;
  status: "success" | "pending" | "progress" | "completed" | "failed" | "warning" | "inactive";
  label: string;
};

export const SAMPLE_CLAIM_ROWS: SampleClaimRow[] = [
  { ref: "CLM-20481", patient: "Meera Patel", payer: "Star Health", amount: 124000, status: "success", label: "Pre-Auth Approved" },
  { ref: "CLM-20482", patient: "Rohan Verma", payer: "HDFC Ergo", amount: 86500, status: "progress", label: "Pre-Auth Sent to TPA" },
  { ref: "CLM-20483", patient: "Sana Khan", payer: "Niva Bupa", amount: 212000, status: "failed", label: "Pre-Auth Denied" },
  { ref: "CLM-20484", patient: "Aarav Sharma", payer: "ICICI Lombard", amount: 54000, status: "pending", label: "Pre-Auth Pending" },
];

export const SAMPLE_PAYERS = ["Star Health", "HDFC Ergo", "Niva Bupa", "ICICI Lombard"];
