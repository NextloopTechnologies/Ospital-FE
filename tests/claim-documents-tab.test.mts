import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import {
  DOCUMENTS_ACCEPT,
  DROP_HELP,
  DROP_TITLE,
  NO_DOCUMENTS_MESSAGE,
  STAGE_HELP,
  STAGE_NEEDED_TEXT,
  applyStageToAll,
  batchSummary,
  buildChecks,
  checkSelection,
  fileMeta,
  filterByStage,
  filterChips,
  formatFileSize,
  hasOwnStages,
  isUploadable,
  needsStage,
  orderForClaimFile,
  suggestDocumentType,
} from "@/lib/documents";
import { MOCK_CHECK_RULES, MOCK_CLAIM_FILE_ORDER } from "@/mocks/claimDocuments";
import { MOCK_DOCUMENTS } from "@/mocks/claimDetail";
import { claimDocumentsService as service } from "@/services/claimDocuments";
import { claimDetailService } from "@/services/claimDetail";
import DocumentUploadCard from "@/components/claim-detail/DocumentUploadCard";
import DocumentChecksCard from "@/components/claim-detail/DocumentChecksCard";
import UploadedDocumentsCard from "@/components/claim-detail/UploadedDocumentsCard";
import type { PendingFile } from "@/types/claimDocuments";

const root = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");
const render = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
const noop = () => {};

const file = (name: string, size = 100) => new File([new Uint8Array(size)], name, { lastModified: 1 });
let n = 0;
const row = (over: Partial<PendingFile> = {}): PendingFile => ({
  id: `r${++n}`,
  file: file(`file-${n}.pdf`),
  stage: null,
  stageChosen: false,
  documentType: null,
  state: "pending",
  progress: 0,
  error: null,
  ...over,
});
const unique = (prefix = "docs") => `${prefix}-${++n}`;
const buttonWith = (html: string, text: string) => (html.match(/<button\b[^>]*>[\s\S]*?<\/button>/g) ?? []).find((b) => b.includes(text));
const isDisabled = (button: string | undefined) => /\sdisabled(=""|\s|>)/.test(button ?? "");

describe("choosing files", () => {
  it("accepts a mix of every supported type", () => {
    const names = ["a.pdf", "b.jpg", "c.JPEG", "d.png", "e.doc", "f.docx", "g.xls", "h.xlsx"];
    const result = checkSelection(names.map((x) => file(x)), []);
    assert.equal(result.accepted.length, names.length);
    assert.deepEqual(result.errors, []);
  });
  it("adds nothing when any file has an unsupported type, is empty or too large", () => {
    for (const bad of [file("virus.exe"), file("empty.pdf", 0), file("big.pdf", 11 * 1024 * 1024)]) {
      const result = checkSelection([file("ok.pdf"), bad], []);
      assert.deepEqual(result.accepted, []);
      assert.match(result.errors[0], new RegExp(bad.name));
    }
  });
  it("allows 20 files and refuses 21, also counting the ones already waiting", () => {
    const many = (count: number) => Array.from({ length: count }, (_, i) => file(`m${i}.pdf`));
    assert.equal(checkSelection(many(20), []).accepted.length, 20);
    assert.match(checkSelection(many(21), []).errors[0], /Up to 20 files/);
    assert.equal(checkSelection(many(20), [row()]).accepted.length, 0);
    assert.equal(checkSelection(many(20), [row({ state: "uploaded" })]).accepted.length, 20);
  });
  it("skips a file that is already waiting and says so", () => {
    const a = file("a.pdf");
    const result = checkSelection([a, file("b.pdf")], [row({ file: a })]);
    assert.deepEqual(result.accepted.map((f) => f.name), ["b.pdf"]);
    assert.deepEqual(result.duplicates, ["a.pdf"]);
  });
  it("suggests a type from the name and leaves it unset when unknown", () => {
    assert.equal(suggestDocumentType("discharge-summary.pdf"), "Discharge summary");
    assert.equal(suggestDocumentType("final-bill.xlsx"), "Final bill");
    assert.equal(suggestDocumentType("query-reply-letter.docx"), "Reply letter");
    assert.equal(suggestDocumentType("lab-report-scan.png"), "Current investigation");
    assert.equal(suggestDocumentType("operation_notes.pdf"), "Operation notes");
    assert.equal(suggestDocumentType("prescription-oct.jpg"), null);
  });
  it("shows sizes in readable units", () => {
    assert.equal(formatFileSize(86 * 1024), "86 KB");
    assert.equal(fileMeta("a.pdf", 1.2 * 1024 * 1024), "PDF · 1.2 MB");
    assert.equal(fileMeta("a.xlsx", null), "Excel");
  });
});

describe("stages and the batch", () => {
  it("sets the stage for all waiting files but keeps the ones picked by hand", () => {
    const files = [row(), row({ stage: "QUERY", stageChosen: true }), row({ state: "uploaded", stage: "DISCHARGE" })];
    const next = applyStageToAll(files, "PRE_AUTH");
    assert.deepEqual(next.map((p) => p.stage), ["PRE_AUTH", "QUERY", "DISCHARGE"]);
    assert.equal(hasOwnStages(next, "PRE_AUTH"), true);
    assert.deepEqual(applyStageToAll(next, "PRE_AUTH", true).map((p) => p.stage), ["PRE_AUTH", "PRE_AUTH", "DISCHARGE"]);
  });
  it("never uploads a file without a stage, and a stage makes it eligible", () => {
    const waiting = row();
    assert.equal(needsStage(waiting), true);
    assert.equal(isUploadable(waiting), false);
    assert.equal(isUploadable({ ...waiting, stage: "QUERY" }), true);
    assert.equal(isUploadable(row({ stage: "QUERY", state: "failed" })), true);
    for (const state of ["uploading", "uploaded"] as const) assert.equal(isUploadable(row({ stage: "QUERY", state })), false);
  });
  it("sums up the list", () => {
    const files = [row({ state: "uploaded", stage: "QUERY" }), row({ state: "uploaded", stage: "QUERY" }), row({ state: "uploading", stage: "QUERY" }), row(), row({ state: "failed", stage: "QUERY" })];
    assert.equal(batchSummary(files), "5 files chosen · 2 uploaded · 1 uploading · 2 need attention");
  });
});

describe("checks and the claim file", () => {
  const demo = () => structuredClone(MOCK_DOCUMENTS);
  it("reports missing, check and ready with their source", () => {
    const checks = buildChecks(demo(), MOCK_CHECK_RULES);
    assert.deepEqual(checks.map((c) => [c.status, c.source]), [["missing", "auto"], ["check", "ai"], ["ready", "auto"]]);
    assert.match(checks[0].text, /^Operation notes\. TPA One asks for them/);
    assert.equal(checks[1].document?.fileName, "blood-report.pdf");
    assert.equal(checks[2].text, "Pre-auth form, clinic paper and revised estimate.");
  });
  it("changes when a paper arrives, and keeps a flagged paper out of Ready", () => {
    const docs = [...demo(), { id: "x", fileName: "operation-notes.pdf", stage: "DISCHARGE" as const, documentType: "Operation notes", date: null }];
    const checks = buildChecks(docs, MOCK_CHECK_RULES);
    assert.equal(checks.some((c) => c.status === "missing" && /Operation notes/.test(c.text)), false);
    assert.match(checks.find((c) => c.status === "ready")!.text, /operation notes/i);
    const flagged = buildChecks(docs, { ...MOCK_CHECK_RULES, findings: [{ documentId: "x", text: " is unreadable." }] });
    assert.doesNotMatch(flagged.find((c) => c.status === "ready")!.text, /operation notes/i);
  });
  it("lists references in the insurer's order without touching the documents", () => {
    const docs = demo();
    const before = JSON.stringify(docs);
    const order = orderForClaimFile(docs, MOCK_CLAIM_FILE_ORDER);
    assert.equal(order.length, docs.length);
    assert.equal(order[0], "d1");
    assert.equal(new Set(order).size, docs.length);
    assert.equal(JSON.stringify(docs), before);
  });
});

describe("filters", () => {
  it("counts every stage from the documents", () => {
    assert.deepEqual(filterChips(MOCK_DOCUMENTS).map((c) => `${c.label} ${c.count}`), ["All 12", "Pre-Auth 6", "Query 2", "Enhancement 3", "Discharge 1"]);
    assert.equal(filterByStage(MOCK_DOCUMENTS, "QUERY").length, 2);
  });
});

describe("mock service", () => {
  const request = (name: string, stage: "QUERY" | "DISCHARGE" = "QUERY") => ({ file: file(name), stage, documentType: null, uploadedBy: "Asha Verma" });

  it("uploads with progress and adds one document to the claim, the same list the page counts", async () => {
    const id = unique();
    const seen: number[] = [];
    const uploaded = await service.uploadDocument(id, request("reply.pdf"), { onProgress: (p) => seen.push(p) });
    assert.deepEqual(seen, [20, 40, 60, 80, 100]);
    assert.equal(uploaded.uploadedBy, "Asha Verma");
    const claim = await claimDetailService.getClaimDetail(id);
    assert.equal(claim.documents.length, 13);
    assert.equal((await service.getDocuments(id)).filter((d) => d.id === uploaded.id).length, 1);
  });
  it("refuses a missing stage or an unsupported type, and adds nothing", async () => {
    const id = unique();
    await assert.rejects(service.uploadDocument(id, { ...request("a.pdf"), stage: null as never }), /Choose a stage/);
    await assert.rejects(service.uploadDocument(id, request("a.exe")), /not supported/);
    assert.equal((await service.getDocuments(id)).length, 12);
  });
  it("can fail once and succeed on the retry", async () => {
    const id = unique();
    await assert.rejects(service.uploadDocument(id, request("will-fail.pdf")), /could not be uploaded/);
    await service.uploadDocument(id, request("will-fail.pdf"));
    assert.equal((await service.getDocuments(id)).length, 13);
  });
  it("updates the checks after an upload and builds the claim file", async () => {
    const id = unique();
    await service.uploadDocument(id, { ...request("operation-notes.pdf", "DISCHARGE"), documentType: "Operation notes" });
    assert.equal((await service.runChecks(id)).some((c) => c.status === "missing"), false);
    assert.equal((await service.buildClaimFile(id)).documentIds.length, 13);
  });
  it("downloads the original file, and says why a sample one cannot be", async () => {
    const id = unique();
    const uploaded = await service.uploadDocument(id, request("mine.pdf"));
    assert.deepEqual(await service.getDownload(id, uploaded.id), { url: uploaded.url, fileName: "mine.pdf" });
    await assert.rejects(service.getDownload(id, "d1"), /sample document/);
  });
  it("fails each action for its scenario, and has no documents for a sparse claim", async () => {
    await assert.rejects(service.getDocuments("scenario-error-d"), /did not respond/);
    await assert.rejects(service.runChecks("scenario-check-error-d"), /checks/);
    await assert.rejects(service.buildClaimFile("scenario-build-error-d"), /claim file/);
    await assert.rejects(service.getDownload("scenario-download-error-d", "d1"), /downloaded/);
    await assert.rejects(service.uploadDocument("scenario-upload-error-d", request("a.pdf")), /uploaded/);
    assert.deepEqual(await service.getDocuments("scenario-sparse-d"), []);
  });
});

describe("upload card", () => {
  const card = (pending: PendingFile[], over: Record<string, unknown> = {}) =>
    render(h(DocumentUploadCard, { pending, sharedStage: null, errors: [], onAdd: noop, onStageForAll: noop, onStage: noop, onType: noop, onRemove: noop, onRetry: noop, onClear: noop, onUpload: noop, ...over }));

  it("shows the drop zone, the accepted types and the stage help", () => {
    const out = card([]);
    for (const text of [DROP_TITLE, DROP_HELP, STAGE_HELP, "Choose files", "Choose a stage"]) assert.ok(out.includes(text), text);
    assert.match(out, new RegExp(`multiple[^>]*accept="${DOCUMENTS_ACCEPT.replaceAll(".", "\\.")}"`));
    assert.doesNotMatch(out, /Upload remaining files/);
  });
  it("shows each row's state with the right actions", () => {
    const out = card([
      row({ stage: "QUERY", state: "uploaded" }),
      row({ stage: "QUERY", state: "uploading", progress: 60 }),
      row(),
      row({ stage: "QUERY", state: "failed", error: "The file could not be uploaded." }),
    ]);
    for (const text of [">Uploaded<", "Uploading 60%", 'aria-valuenow="60"', "Stage needed", STAGE_NEEDED_TEXT, "Upload failed"]) assert.ok(out.includes(text), text);
    assert.equal((out.match(/aria-label="Try again /g) ?? []).length, 1);
    assert.equal((out.match(/aria-label="Remove /g) ?? []).length, 2);
    assert.equal(isDisabled(buttonWith(out, "Upload remaining files")), false);
  });
  it("disables upload with nothing eligible and clear with nothing to clear", () => {
    assert.equal(isDisabled(buttonWith(card([row()]), "Upload remaining files")), true);
    assert.equal(isDisabled(buttonWith(card([row({ state: "uploaded", stage: "QUERY" })]), "Clear list")), true);
  });
  it("shows selection errors as an alert", () => {
    assert.match(card([], { errors: ["a.exe: this file type is not supported."] }), /role="alert"[\s\S]*a\.exe/);
  });
});

describe("checks card", () => {
  const card = (over: Record<string, unknown> = {}) =>
    render(h(DocumentChecksCard, { checks: buildChecks(MOCK_DOCUMENTS, MOCK_CHECK_RULES), status: "ready", documents: MOCK_DOCUMENTS, claimFile: null, building: false, buildError: null, onRetry: noop, onOpen: noop, onBuild: noop, ...over }));

  it("shows the chips, badges, file link and build button", () => {
    const out = card();
    for (const text of [">Missing<", ">Check<", ">Ready<", ">AI<", ">Auto<", "Build claim file"]) assert.ok(out.includes(text), text);
    assert.match(out, /<button[^>]*underline[^>]*>blood-report\.pdf<\/button>/);
  });
  it("shows building, error and a built file that went stale", () => {
    assert.equal(isDisabled(buttonWith(card({ building: true }), "Build claim file")), true);
    assert.match(card({ buildError: "The claim file could not be built." }), /could not be built/);
    const built = card({ claimFile: { documentIds: ["d1"], builtAt: "2026-12-10" } });
    assert.match(built, /1 papers in order/);
    assert.match(built, /Build it again/);
  });
});

describe("uploaded documents", () => {
  const card = (over: Record<string, unknown> = {}) => render(h(UploadedDocumentsCard, { documents: MOCK_DOCUMENTS, onView: noop, onDownload: noop, ...over }));

  it("shows the newest six with View, Download and Show more", () => {
    const out = card();
    assert.equal((out.match(/data-document="/g) ?? []).length, 6);
    assert.match(out, /data-document="d5"[\s\S]*data-document="d4"/);
    assert.match(out, /Showing 6 of 12 documents/);
    assert.ok(buttonWith(out, "Show more"));
    for (const text of ["City Care Hospital", "28 Nov 2026", "View tpa-query-letter.pdf", "Download tpa-query-letter.pdf", "All 12"]) assert.ok(out.includes(text), text);
  });
  it("filters by stage", () => {
    const out = card({ initialFilter: "QUERY" });
    assert.equal((out.match(/data-document="/g) ?? []).length, 2);
    assert.match(out, /Showing 2 of 2 documents/);
    assert.match(out, /aria-pressed="true" data-filter="QUERY"/);
  });
  it("shows the empty states", () => {
    assert.ok(card({ documents: [] }).includes(NO_DOCUMENTS_MESSAGE));
    assert.match(card({ documents: [MOCK_DOCUMENTS[0]], initialFilter: "DISCHARGE" }), /No documents in this stage yet\./);
  });
});

describe("page wiring (source)", () => {
  it("holds the upload state on the page, counts the claim's documents and keeps one upload per row", () => {
    const page = read("components/claim-detail/ClaimDetailPage.tsx");
    assert.match(page, /useClaimDocuments\(claimId/);
    assert.match(page, /<ClaimDocumentsTab state=\{documents\} \/>/);
    assert.match(page, /onUploaded: \(\) => void reload\(\)/);
    const hook = read("components/claim-detail/useClaimDocuments.ts");
    assert.match(hook, /if \(!row \|\| !isUploadable\(row\)\) return;/);
    assert.match(hook, /if \(buildingRef\.current\) return false;/);
  });
});
