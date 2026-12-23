// Shapes used by the Documents tab. The documents themselves are the claim's own `ClaimDocument` (types/claimDetail.ts),
// the same records the other tabs attach to, so there is one list of documents and no second copy.
import type { DocumentStage } from "@/types/claimDetail";

export type UploadState = "pending" | "uploading" | "uploaded" | "failed";

/** A file chosen on this device that is not (yet) a claim document. */
export type PendingFile = {
  id: string;
  file: File;
  stage: DocumentStage | null;
  /** true once the person set this row's stage, so "set for all" leaves it alone */
  stageChosen: boolean;
  documentType: string | null;
  state: UploadState;
  /** 0–100 while uploading */
  progress: number;
  error: string | null;
};

export type CheckStatus = "missing" | "check" | "ready";
/** "auto" is a rule the system applies; "ai" is something the AI read on a paper. */
export type CheckSource = "auto" | "ai";

export type DocumentCheck = {
  id: string;
  status: CheckStatus;
  source: CheckSource;
  /** the sentence; when `document` is given it is shown as a link between `text` and `after` */
  text: string;
  document?: { id: string; fileName: string } | null;
  after?: string;
};

/** The claim file is a list of references to the uploaded papers in the insurer's order. No paper is copied or changed. */
export type ClaimFile = { documentIds: string[]; builtAt: string };
