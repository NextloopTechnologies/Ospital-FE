// MOCK implementation of the Query service. Everything is kept in memory (gone on reload).
// Test ids: "scenario-error" fails to load, "scenario-empty" has no queries, "scenario-attach-error",
// "scenario-save-error" and "scenario-advance-error" fail that action. Documents attached to a query item are also
// added to the claim's documents (see claimDetail.mock.ts), so the Documents tab shows the same file.
import { buildDemoQueries } from "@/mocks/claimQuery";
import { addMockClaimDocument, removeMockClaimDocument, setMockClaimQueryCount } from "@/services/claimDetail.mock";
import { checkCommentFiles } from "@/lib/commentAttachments";
import { checkAdvance, countOpenQueries, reviewStatusesFor } from "@/lib/claimQuery";
import type { ClaimQueryService, QueryServiceOptions } from "@/services/claimQuery";
import type { ClaimQuery, QueryItem } from "@/types/claimQuery";

const DELAY_MS = 400;
const store = new Map<string, ClaimQuery[]>();
let counter = 0;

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

function queriesOf(claimId: string): ClaimQuery[] {
  let queries = store.get(claimId);
  if (!queries) {
    queries = claimId.startsWith("scenario-empty") ? [] : buildDemoQueries();
    store.set(claimId, queries);
    setMockClaimQueryCount(claimId, countOpenQueries(queries));
  }
  return queries;
}

function openQuery(claimId: string, queryId: string): ClaimQuery {
  const query = queriesOf(claimId).find((q) => q.id === queryId);
  if (!query) throw new Error("This query was not found.");
  if (query.status !== "open") throw new Error("This query has been answered. It cannot be changed.");
  return query;
}

const itemOf = (query: ClaimQuery, itemId: string): QueryItem => {
  const item = query.items.find((i) => i.id === itemId);
  if (!item) throw new Error("This item was not found.");
  return item;
};

/** Checks the file, adds it to the claim's documents and puts it on the item as Done. Throws before changing anything. */
function storeFile(claimId: string, item: QueryItem, file: File) {
  const { accepted, errors } = checkCommentFiles([file]);
  if (accepted.length === 0) throw new Error(errors[0] ?? "This file cannot be attached.");
  const documentId = `qdoc-${++counter}`;
  addMockClaimDocument(claimId, {
    id: documentId,
    fileName: file.name,
    stage: "QUERY",
    documentType: item.name,
    date: new Date().toISOString(),
    size: file.size,
    url: typeof URL !== "undefined" && typeof URL.createObjectURL === "function" ? URL.createObjectURL(file) : null,
  });
  item.attachment = { fileName: file.name, documentId };
  // the person supplying the file confirms it; the AI's reason for a "check" no longer applies to a new file
  item.status = "done";
  item.confirmationDetails = null;
  item.confirmedBy = null;
}

/** A file uploaded for a query item leaves the claim's documents with it. A document that was already on the claim stays. */
function releaseFile(claimId: string, attachment: { documentId: string | null }) {
  if (attachment.documentId?.startsWith("qdoc-")) removeMockClaimDocument(claimId, attachment.documentId);
}

export const mockClaimQueryService: ClaimQueryService = {
  async getQueries(claimId, options?: QueryServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    if (claimId.startsWith("scenario-error")) throw new Error("The query service did not respond.");
    return structuredClone(queriesOf(claimId));
  },

  async getQuery(claimId, queryId, options?: QueryServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    const query = queriesOf(claimId).find((q) => q.id === queryId);
    if (!query) throw new Error("This query was not found.");
    return structuredClone(query);
  },

  async attachFile(claimId, queryId, itemId, file, options?: QueryServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    if (claimId.startsWith("scenario-attach-error")) throw new Error("The file could not be uploaded.");
    const query = openQuery(claimId, queryId);
    const item = itemOf(query, itemId);
    if (item.status !== "missing") throw new Error("This item already has a file.");
    storeFile(claimId, item, file);
    return structuredClone(query);
  },

  async replaceFile(claimId, queryId, itemId, file, options?: QueryServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    if (claimId.startsWith("scenario-attach-error")) throw new Error("The file could not be uploaded.");
    const query = openQuery(claimId, queryId);
    const item = itemOf(query, itemId);
    if (!item.attachment) throw new Error("This item has no file to replace. Attach a file instead.");
    const old = item.attachment;
    storeFile(claimId, item, file); // checks the new file first, so a bad file leaves the old one in place
    releaseFile(claimId, old);
    return structuredClone(query);
  },

  async removeFile(claimId, queryId, itemId, options?: QueryServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    const query = openQuery(claimId, queryId);
    const item = itemOf(query, itemId);
    if (!item.attachment) throw new Error("This item has no file to remove.");
    releaseFile(claimId, item.attachment);
    item.attachment = null;
    item.status = "missing";
    item.confirmationDetails = null;
    item.confirmedBy = null;
    return structuredClone(query);
  },

  async confirmItem(claimId, queryId, itemId, options?: QueryServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    const query = openQuery(claimId, queryId);
    const item = itemOf(query, itemId);
    if (item.status !== "check") throw new Error("Only an item marked Check can be confirmed.");
    item.status = "done";
    item.confirmedBy = "Hospital";
    return structuredClone(query);
  },

  async saveDraft(claimId, queryId, text, options?: QueryServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    if (claimId.startsWith("scenario-save-error")) throw new Error("The draft could not be saved.");
    const query = openQuery(claimId, queryId);
    query.reply.draftText = text; // only the reply changes; query.originalText is never touched
    return structuredClone(query);
  },

  async advanceReply(claimId, queryId, fromStep, options?: QueryServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    if (claimId.startsWith("scenario-advance-error")) throw new Error("The reply could not be moved on.");
    const query = openQuery(claimId, queryId);
    if (query.reply.currentStep !== fromStep) throw new Error("The reply has already moved on. Reload and try again.");
    const check = checkAdvance(query);
    if (check.ok === false) throw new Error(check.reason);
    query.reply = { ...query.reply, currentStep: check.next, ...reviewStatusesFor(query, check.next) };
    if (check.next === "sent") {
      query.reply.sentAt = new Date().toISOString();
      query.status = "answered";
      query.insurerMinutes = 0; // the insurer's clock starts when the reply is sent
      setMockClaimQueryCount(claimId, countOpenQueries(queriesOf(claimId)));
    }
    return structuredClone(query);
  },
};
