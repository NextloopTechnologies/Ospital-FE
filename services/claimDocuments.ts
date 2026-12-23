// Documents service for the Claim Detail page. The tab talks only to `claimDocumentsService`; today that is the mock.
// To use the real Upload and Documents APIs: implement ClaimDocumentsService and change the single assignment below.
// Files waiting to upload (and their stage and type) live on the page until they are uploaded, so removing or editing
// them needs no call.
import type { ClaimDocument, DocumentStage } from "@/types/claimDetail";
import type { ClaimFile, DocumentCheck } from "@/types/claimDocuments";
import { mockClaimDocumentsService } from "@/services/claimDocuments.mock";

export type DocumentsServiceOptions = { signal?: AbortSignal };

export type UploadRequest = { file: File; stage: DocumentStage; documentType: string | null; uploadedBy: string | null };

export interface ClaimDocumentsService {
  /** Every document of the claim, whichever tab added it. */
  getDocuments(claimId: string, options?: DocumentsServiceOptions): Promise<ClaimDocument[]>;
  /** Uploads one file and returns the new claim document. Refuses a file without a stage. Retrying is calling it again. */
  uploadDocument(claimId: string, request: UploadRequest, options?: DocumentsServiceOptions & { onProgress?: (percent: number) => void }): Promise<ClaimDocument>;
  runChecks(claimId: string, options?: DocumentsServiceOptions): Promise<DocumentCheck[]>;
  /** Orders references to the uploaded papers for the insurer. The originals are not changed. */
  buildClaimFile(claimId: string, options?: DocumentsServiceOptions): Promise<ClaimFile>;
  /** A link to the original file, as uploaded. */
  getDownload(claimId: string, documentId: string, options?: DocumentsServiceOptions): Promise<{ url: string; fileName: string }>;
}

export const claimDocumentsService: ClaimDocumentsService = mockClaimDocumentsService;
