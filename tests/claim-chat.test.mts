import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import {
  DRAFT_FIELDS,
  REQUIRED_FIELDS,
  UI_ONLY_KEYS,
  applyExtracted,
  formatEstimate,
  isDraftFilled,
  missingRequired,
  omitUiOnly,
  readDraft,
  requiredProgress,
} from "@/lib/claimDraft";
import { extractClaimFields, mockClaimParser } from "@/services/claimParser.mock";
import { claimParser } from "@/services/claimParser";
import { speechErrorMessage } from "@/components/claim-chat/useSpeechRecognition";
import { EXAMPLE_PROMPT, PMJAY_PROMPT, validateAttachment } from "@/components/claim-chat/useClaimChat";
import CapturedPanel, { SAFETY_NOTE } from "@/components/claim-chat/CapturedPanel";
import { INSURANCE_COMPANIES, TPA_OPTIONS } from "@/constants/menu";

const root = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");

// the state a new claim starts with (see NewClaimsContent)
const blank = () => ({
  isPreAuth: false,
  patientId: "",
  doctorName: "DR. ",
  tpaName: "",
  insuranceCompany: "",
  status: "",
  dateOfAdmission: new Date(2026, 11, 9).toISOString(),
  diagnosis: "",
  provisionalAmount: "",
});
const OPTIONS = { tpaOptions: TPA_OPTIONS, insuranceOptions: INSURANCE_COMPANIES };
const NOW = new Date(2026, 11, 9, 8, 0); // 9 Dec 2026, 08:00 local

describe("mock parser: extraction", () => {
  it("reads every field from the example prompt", () => {
    const f = extractClaimFields(EXAMPLE_PROMPT, NOW);
    assert.equal(f.patientName, "Ramesh Kulkarni");
    assert.equal(f.doctorName, "Dr. Meera Joshi");
    assert.equal(f.insuranceCompany, "STAR HEALTH");
    assert.equal(f.tpaName, "MEDI ASSIST");
    assert.equal(f.payerType, "Insurance (TPA)");
    assert.equal(f.policyNumber, "SH-20481-77");
    assert.equal(f.admissionType, "Emergency");
    assert.equal(f.diagnosis, "Acute appendicitis");
    assert.equal(f.estimate, "85000");
    const when = new Date(f.admissionDateTime!);
    assert.deepEqual([when.getFullYear(), when.getMonth(), when.getDate(), when.getHours(), when.getMinutes()], [2026, 11, 9, 10, 0]);
  });

  it("understands the PM-JAY prompt, 'tomorrow' and a planned admission", () => {
    const f = extractClaimFields(PMJAY_PROMPT, NOW);
    assert.equal(f.payerType, "PM-JAY");
    assert.equal(f.admissionType, "Planned");
    assert.equal(f.policyNumber, "2021A-445566");
    assert.equal(f.estimate, "30000");
    assert.equal(new Date(f.admissionDateTime!).getDate(), 10);
    assert.equal(new Date(f.admissionDateTime!).getHours(), 9);
  });

  it("returns only what it found (partial extraction)", () => {
    assert.deepEqual(extractClaimFields("Diagnosis kidney stones", NOW), { diagnosis: "Kidney stones" });
    assert.deepEqual(extractClaimFields("hello there", NOW), {});
  });

  it("does not take a word as a policy number", () => {
    assert.equal(extractClaimFields("the policy is valid", NOW).policyNumber, undefined);
  });

  it("parses lakh amounts and dates written out", () => {
    const f = extractClaimFields("estimate Rs 1.5 lakh, admitted on 02 Dec 2026 at 10:30", NOW);
    assert.equal(f.estimate, "150000");
    const when = new Date(f.admissionDateTime!);
    assert.deepEqual([when.getMonth(), when.getDate(), when.getHours(), when.getMinutes()], [11, 2, 10, 30]);
  });
});

describe("mock parser: service contract", () => {
  it("is the parser the app uses, and answers asynchronously with the documented shape", async () => {
    assert.equal(claimParser, mockClaimParser);
    const res = await claimParser.parse({ message: EXAMPLE_PROMPT, language: "en" });
    assert.equal(res.success, true);
    assert.equal(typeof res.message, "string");
    assert.equal(res.extractedFields.patientName, "Ramesh Kulkarni");
  });

  it("reports failure when nothing can be read, and says Hindi/Marathi text is not understood", async () => {
    const res = await claimParser.parse({ message: "नमस्ते", language: "hi" });
    assert.equal(res.success, false);
    assert.deepEqual(res.extractedFields, {});
    assert.match(res.message, /English text only/);
  });

  it("notes an attachment without claiming to have read it", async () => {
    const res = await claimParser.parse({ message: "diagnosis fever", language: "en", attachment: { name: "scan.pdf", size: 10, type: "application/pdf" } });
    assert.match(res.message, /scan\.pdf/);
    assert.match(res.message, /cannot read documents/);
  });

  it("stops waiting when aborted", async () => {
    const controller = new AbortController();
    const pending = claimParser.parse({ message: "diagnosis fever", language: "en" }, { signal: controller.signal });
    controller.abort();
    await assert.rejects(pending, { name: "AbortError" });
  });
});

describe("shared form state: applying AI results", () => {
  const extracted = extractClaimFields(EXAMPLE_PROMPT, NOW);

  it("fills the form fields and leaves the claim API fields in their usual keys", () => {
    const { next, applied } = applyExtracted(blank(), extracted, { ...OPTIONS, patientId: "p1" });
    assert.equal(next.patientId, "p1");
    assert.equal(next.doctorName, "Dr. Meera Joshi");
    assert.equal(next.payerType, "Insurance (TPA)");
    assert.equal(next.policyNumber, "SH-20481-77");
    assert.equal(next.admissionType, "Emergency");
    assert.equal(next.diagnosis, "Acute appendicitis");
    assert.equal(next.provisionalAmount, "85000");
    assert.equal(next.tpaName, "MEDI ASSIST");
    assert.equal(next.insuranceCompany, "STAR HEALTH");
    assert.ok(applied.includes("patient") && applied.includes("admittedOn"));
  });

  it("does not touch fields the parser did not return", () => {
    const start = { ...blank(), diagnosis: "Fever", policyNumber: "ABC-1234" };
    const { next, applied } = applyExtracted(start, { doctorName: "Dr. Rao" }, OPTIONS);
    assert.equal(next.diagnosis, "Fever");
    assert.equal(next.policyNumber, "ABC-1234");
    assert.deepEqual(applied, ["doctor"]);
  });

  it("lets a later message update an earlier AI value", () => {
    const first = applyExtracted(blank(), { diagnosis: "Fever", estimate: "1000" }, OPTIONS).next;
    const second = applyExtracted(first, { diagnosis: "Dengue" }, OPTIONS).next;
    assert.equal(second.diagnosis, "Dengue");
    assert.equal(second.provisionalAmount, "1000");
  });

  it("never overwrites a value the user typed by hand", () => {
    const start = { ...blank(), diagnosis: "Typed by me" };
    const { next, keptManual } = applyExtracted(start, { diagnosis: "From AI" }, { ...OPTIONS, manualKeys: new Set(["diagnosis"]) });
    assert.equal(next.diagnosis, "Typed by me");
    assert.deepEqual(keptManual, ["diagnosis"]);
  });

  it("replaces the default admission date and the empty 'DR. ' prefix", () => {
    const { next } = applyExtracted(blank(), { doctorName: "Dr. Rao", admissionDateTime: new Date(2026, 11, 2, 10).toISOString() }, OPTIONS);
    assert.equal(next.doctorName, "Dr. Rao");
    assert.equal(new Date(next.dateOfAdmission).getDate(), 2);
  });

  it("rejects values the form cannot hold instead of storing them", () => {
    const { next, unrecognised } = applyExtracted(blank(), { payerType: "Barter", admissionType: "Sometime", tpaName: "NOT A TPA", estimate: "lots" }, OPTIONS);
    assert.equal(next.payerType, undefined);
    assert.equal(next.admissionType, undefined);
    assert.equal(next.tpaName, "");
    assert.deepEqual(unrecognised.sort(), ["admissionType", "estimate", "payerType", "tpa"]);
  });

  it("keeps a heard patient name but no patient id when the patient is not found", () => {
    const { next } = applyExtracted(blank(), { patientName: "Unknown Person" }, OPTIONS);
    assert.equal(next.patientId, "");
    assert.equal(next.patientNameDraft, "Unknown Person");
    assert.equal(isDraftFilled(next, "patient"), false);
  });

  it("does not replace a patient the user picked", () => {
    const start = { ...blank(), patientId: "mine" };
    const { next, keptManual } = applyExtracted(start, { patientName: "Someone Else" }, { ...OPTIONS, manualKeys: new Set(["patientId"]), patientId: "other" });
    assert.equal(next.patientId, "mine");
    assert.deepEqual(keptManual, ["patient"]);
  });
});

describe("required fields, counter and progress", () => {
  it("lists the seven required fields in order", () => {
    assert.deepEqual(
      REQUIRED_FIELDS.map((f) => f.label),
      ["Patient", "Doctor", "Payer type", "Policy / beneficiary no.", "Admission type", "Admitted on", "Diagnosis"],
    );
    assert.deepEqual(
      DRAFT_FIELDS.filter((f) => !f.required).map((f) => f.label),
      ["TPA", "Insurance company", "Room", "Estimate (Rs)"],
    );
  });

  it("starts at 1 of 7: only the default admission date counts", () => {
    const p = requiredProgress(blank());
    assert.deepEqual([p.done, p.total, p.complete], [1, 7, false]);
  });

  it("counts a field only when its value is valid", () => {
    const start = { ...blank(), doctorName: "Dr.", payerType: "Barter", admissionType: "", dateOfAdmission: "not a date", diagnosis: "   " };
    assert.equal(requiredProgress(start).done, 0);
  });

  it("reaches 7 of 7 after the example, and drops when a field is cleared in Fill Form", () => {
    const filled = applyExtracted(blank(), extractClaimFields(EXAMPLE_PROMPT, NOW), { ...OPTIONS, patientId: "p1" }).next;
    assert.equal(requiredProgress(filled).complete, true);
    assert.equal(requiredProgress(filled).percent, 100);
    const cleared = { ...filled, diagnosis: "" };
    assert.equal(requiredProgress(cleared).done, 6);
    assert.deepEqual(missingRequired(cleared).map((f) => f.key), ["diagnosis"]);
  });

  it("reflects manual edits made in Fill Form", () => {
    const manual = { ...blank(), patientId: "p9", doctorName: "Dr. Sen", payerType: "Cash", policyNumber: "X1", admissionType: "Planned", diagnosis: "Cold" };
    assert.equal(requiredProgress(manual).complete, true);
  });

  it("treats the default room as captured, and an emptied room as missing", () => {
    assert.equal(readDraft(blank()).find((r) => r.key === "room")!.value, "General ward");
    assert.equal(readDraft({ ...blank(), roomCategory: "" }).find((r) => r.key === "room")!.filled, false);
  });

  it("formats the estimate for display", () => {
    assert.equal(formatEstimate("85000"), "Rs 85,000");
  });
});

describe("claim payload", () => {
  it("removes the fields that are not part of the claim API", () => {
    const sent = omitUiOnly({ ...blank(), payerType: "PM-JAY", policyNumber: "A1", admissionType: "Planned", roomCategory: "ICU", patientNameDraft: "X" });
    for (const key of UI_ONLY_KEYS) assert.equal(key in sent, false, key);
    assert.deepEqual(Object.keys(sent).sort(), Object.keys(blank()).sort());
  });

  it("is applied where the new claim is sent, and the edit form is untouched", () => {
    assert.match(read("app/(desk)/newClaim/NewClaimsContent.tsx"), /\.\.\.omitUiOnly\(others\), documents/);
    assert.doesNotMatch(read("components/EditClaimForm.tsx"), /omitUiOnly|claimDraft/);
  });
});

describe("Captured so far panel", () => {
  const html = (inputs: Record<string, any>, patientLabel = "") => renderToStaticMarkup(h(CapturedPanel, { claimInputs: inputs, patientLabel, onReview: () => {} }));

  it("shows the counter, progress bar and a row per field", () => {
    const out = html(blank());
    assert.match(out, /1 of 7 required fields/);
    assert.match(out, /role="progressbar"[^>]*aria-valuenow="1"/);
    assert.equal((out.match(/<li /g) ?? []).length, 11);
  });

  it("shows values, ticks captured fields and keeps missing ones distinct", () => {
    const filled = applyExtracted(blank(), extractClaimFields(EXAMPLE_PROMPT, NOW), { ...OPTIONS, patientId: "p1" }).next;
    const out = html(filled, "Ramesh Kulkarni");
    assert.match(out, /7 of 7 required fields/);
    assert.match(out, /Ramesh Kulkarni/);
    assert.match(out, /Rs 85,000/);
    assert.match(out, /Acute appendicitis/);
    assert.doesNotMatch(out, /, not captured/);
    const empty = html(blank());
    assert.match(empty, /, not captured/);
    assert.match(empty, />—</);
  });

  it("warns when a patient was named but is not in the list", () => {
    const out = html({ ...blank(), patientNameDraft: "Ramesh Kulkarni" });
    assert.match(out, /Ramesh Kulkarni/);
    assert.match(out, /Pick or add them in the form/);
    assert.match(out, /0 of 7|1 of 7/);
  });

  it("keeps Review in form available when fields are missing, and shows the exact safety note", () => {
    const out = html(blank());
    assert.match(out, /Review in form/);
    assert.doesNotMatch(out, /Review in form[^>]*disabled/);
    assert.equal(SAFETY_NOTE, "AI fills a draft only. You confirm every field before Create. Don't share Aadhaar numbers here.");
    assert.ok(out.includes("AI fills a draft only. You confirm every field before Create. Don&#x27;t share Aadhaar numbers here."));
  });
});

describe("voice input and attachments", () => {
  it("has a plain-language message for each failure", () => {
    assert.match(speechErrorMessage("not-allowed"), /blocked/);
    assert.match(speechErrorMessage("no-speech"), /did not hear/);
    assert.match(speechErrorMessage("audio-capture"), /No microphone/);
    assert.match(speechErrorMessage("network"), /internet/);
    assert.match(speechErrorMessage("whatever"), /stopped unexpectedly/);
  });

  it("accepts the document types the claim form accepts and rejects others", () => {
    assert.equal(validateAttachment({ name: "report.PDF" }), "");
    assert.equal(validateAttachment({ name: "scan.jpeg" }), "");
    assert.match(validateAttachment({ name: "virus.exe" }), /not supported/);
  });

  it("releases the microphone on unmount and never fakes recognition", () => {
    const src = read("components/claim-chat/useSpeechRecognition.ts");
    assert.match(src, /useEffect\(\(\) => release, \[release\]\)/);
    assert.match(src, /UNSUPPORTED_SPEECH_MESSAGE/);
    assert.doesNotMatch(src, /setTimeout|Math\.random/);
  });
});

describe("Add New Claim: tabs and Create validation (source)", () => {
  const src = read("components/CreateClaim.tsx");

  it("uses one claimInputs state for both tabs, and keeps Fill Form mounted", () => {
    assert.match(src, /<AiChatPanel chat=\{chat\}/);
    assert.match(src, /claimInputs=\{claimInputs\}\s+patientLabel/);
    assert.match(src, /hidden=\{aiEnabled && activeTab === 1\}/);
    assert.equal((src.match(/useState\(\s*\{/g) ?? []).length, 0, "no second form state object");
  });

  it("keeps chat history in the parent so it survives tab switches", () => {
    assert.match(src, /const chat = useClaimChat\(/);
  });

  it("blocks Create (not Save as Draft) until all seven required fields are valid, for new claims only", () => {
    assert.match(src, /const createBlocked = aiEnabled && !progress\.complete/);
    assert.match(src, /disabled=\{disabled \|\| createBlocked\}/);
    assert.match(src, /onClick=\{\(\) => submit\("draft", "DRAFT"\)\}/);
    assert.match(src, /<Button variant="secondary" disabled=\{disabled\} loading=\{busy === "draft"\}/);
    assert.match(src, /const aiEnabled = !isEditMode && !embedded/);
  });

  it("never creates a claim from the chat", () => {
    for (const file of ["components/claim-chat/useClaimChat.ts", "components/claim-chat/AiChatPanel.tsx", "components/claim-chat/CapturedPanel.tsx"]) {
      const code = read(file);
      assert.doesNotMatch(code, /createClaims|handleCreateClaim|updateClaims|router\.push/, file);
    }
  });

  it("Review in form only switches tab and does not submit", () => {
    const body = src.slice(src.indexOf("const reviewInForm"), src.indexOf("const requiredError"));
    assert.match(body, /setActiveTab\(0\)/);
    assert.doesNotMatch(body, /submit\(|handleCreateClaim/);
  });

  it("keeps the AI parsing service out of the components", () => {
    assert.doesNotMatch(read("components/claim-chat/AiChatPanel.tsx"), /claimParser\.mock|extractClaimFields/);
    assert.doesNotMatch(read("components/claim-chat/useClaimChat.ts"), /claimParser\.mock|extractClaimFields/);
  });
});
