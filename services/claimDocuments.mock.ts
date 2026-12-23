// MOCK implementation of the Documents service. It keeps no document list of its own: documents live on the claim in
// claimDetail.mock.ts, where the Query and Discharge mocks also add them. Test ids: "scenario-error" fails to load,
// "scenario-check-error", "scenario-upload-error", "scenario-build-error" and "scenario-download-error" fail that action.
// A file whose name contains "fail" fails its first attempt, to try out "Try again".
import { MOCK_CHECK_RULES, MOCK_CLAIM_FILE_ORDER } from "@/mocks/claimDocuments";
import { addMockClaimDocument, listMockClaimDocuments } from "@/services/claimDetail.mock";
import { DOCUMENTS_ACCEPT, STAGE_OPTIONS, buildChecks, orderForClaimFile } from "@/lib/documents";
import type { ClaimDocumentsService } from "@/services/claimDocuments";
import type { ClaimDocument } from "@/types/claimDetail";

const DELAY_MS = 300;
const STEP_MS = 120;
let counter = 0;
const failedOnce = new Set<string>();

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException("Aborted", "AbortError"));
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  });

const failIf = (claimId: string, scenario: string, message: string) => {
  if (claimId.startsWith(scenario)) throw new Error(message);
};

export const mockClaimDocumentsService: ClaimDocumentsService = {
  async getDocuments(claimId, options) {
    await wait(DELAY_MS, options?.signal);
    failIf(claimId, "scenario-error", "The documents service did not respond.");
    return structuredClone(listMockClaimDocuments(claimId));
  },

  async uploadDocument(claimId, request, options) {
    const { file, stage, documentType, uploadedBy } = request;
    if (!STAGE_OPTIONS.includes(stage)) throw new Error("Choose a stage to upload this file.");
    const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
    if (!DOCUMENTS_ACCEPT.split(",").includes(ext)) throw new Error("This file type is not supported.");
    for (const percent of [20, 40, 60, 80]) {
      await wait(STEP_MS, options?.signal);
      options?.onProgress?.(percent);
    }
    failIf(claimId, "scenario-upload-error", "The file could not be uploaded.");
    const key = `${claimId}|${file.name}`;
    if (file.name.toLowerCase().includes("fail") && !failedOnce.has(key)) {
      failedOnce.add(key);
      throw new Error("The file could not be uploaded.");
    }
    const document: ClaimDocument = {
      id: `udoc-${++counter}`,
      fileName: file.name,
      stage,
      documentType,
      date: new Date().toISOString(),
      size: file.size,
      uploadedBy,
      url: typeof URL !== "undefined" && typeof URL.createObjectURL === "function" ? URL.createObjectURL(file) : null,
    };
    addMockClaimDocument(claimId, document);
    options?.onProgress?.(100);
    return structuredClone(document);
  },

  async runChecks(claimId, options) {
    await wait(DELAY_MS, options?.signal);
    failIf(claimId, "scenario-check-error", "The checks could not be run.");
    return buildChecks(listMockClaimDocuments(claimId), MOCK_CHECK_RULES);
  },

  async buildClaimFile(claimId, options) {
    await wait(DELAY_MS, options?.signal);
    failIf(claimId, "scenario-build-error", "The claim file could not be built.");
    const documents = listMockClaimDocuments(claimId);
    if (documents.length === 0) throw new Error("Upload a document first.");
    return { documentIds: orderForClaimFile(documents, MOCK_CLAIM_FILE_ORDER), builtAt: new Date().toISOString() };
  },

  async getDownload(claimId, documentId, options) {
    await wait(DELAY_MS, options?.signal);
    failIf(claimId, "scenario-download-error", "The file could not be downloaded.");
    const document = listMockClaimDocuments(claimId).find((d) => d.id === documentId);
    if (!document) throw new Error("This document was not found.");
    if (!document.url) throw new Error("This is a sample document. It can be downloaded once the Documents API provides file links.");
    return { url: document.url, fileName: document.fileName };
  },
};
