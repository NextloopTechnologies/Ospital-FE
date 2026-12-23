// MOCK validation rules for the Documents tab. The real service returns the checks itself.
import type { CheckRules } from "@/lib/documents";

export const MOCK_CHECK_RULES: CheckRules = {
  procedurePapers: [{ label: "Operation notes", documentType: "Operation notes", namePattern: /operation-notes/, reason: "TPA One asks for them with this procedure." }],
  basicPapers: [
    { label: "pre-auth form", documentType: "Pre-auth form", namePattern: /pre-auth-form/ },
    { label: "clinic paper", documentType: "Clinic paper", namePattern: /clinic-paper/ },
    { label: "revised estimate", documentType: "Revised estimate", namePattern: /revised-estimate/ },
  ],
  findings: [{ documentId: "d3", text: " reads \"Sunita Roa\"." }],
};

/** The order TPA One asks for the papers in. */
export const MOCK_CLAIM_FILE_ORDER = [
  "Pre-auth form",
  "ICP",
  "Clinic paper",
  "Current investigation",
  "Past investigation",
  "Investigation report",
  "Medical report",
  "Operation notes",
  "Discharge summary",
  "Final bill",
  "Reply letter",
  "Consent form",
  "Other",
];
