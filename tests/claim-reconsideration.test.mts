import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { NOT_SET, formatRs } from "@/lib/format";
import {
  CAUSES,
  PREVENTABLE_OPTIONS,
  RECON_ACTION_LABELS,
  activeRequest,
  appealWindow,
  causeNeedsConfirmation,
  checkAccept,
  MEDICAL_REVIEWER_ROLES,
  REVIEWER_ONLY_TEXT,
  checkNewAppeal,
  checkReconAction,
  checkReturnReason,
  checkReviewer,
  checkWriteOffReason,
  isMedicalReviewer,
  confirmationFor,
  isLetterEditable,
  reconSteps,
  reconStatusText,
  sortRequestsNewestFirst,
} from "@/lib/reconsideration";
import { AI_LETTER, AI_SUGGESTED_DOCUMENT_IDS, buildDemoReconsideration, buildScenario } from "@/mocks/claimReconsideration";
import { MOCK_DOCUMENTS } from "@/mocks/claimDetail";
import { claimReconsiderationService } from "@/services/claimReconsideration";
import { claimDetailService } from "@/services/claimDetail";
import RejectionCard from "@/components/claim-detail/RejectionCard";
import ReconsiderationOptions, { OPTIONS } from "@/components/claim-detail/ReconsiderationOptions";
import ReconsiderationLetterCard, { PAPERS_HINT, SEND_LETTER_CONFIRM_TEXT } from "@/components/claim-detail/ReconsiderationLetterCard";
import AcceptRejectionCard from "@/components/claim-detail/AcceptRejectionCard";
import WriteOffCard from "@/components/claim-detail/WriteOffCard";
import ReviewRequestsTable, { NO_REQUESTS_MESSAGE } from "@/components/claim-detail/ReviewRequestsTable";
import ClaimReconsiderationTab, { ReconsiderationBody } from "@/components/claim-detail/ClaimReconsiderationTab";
import { RECONSIDERATION_TAB, claimTabLabels } from "@/components/claim-detail/ClaimDetailPage";
import type { ReconsiderationData, ReviewRequest } from "@/types/claimReconsideration";

const root = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");
const render = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
const noop = async () => true;
/** how text appears in rendered markup */
const esc = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");

const NOW = new Date("2026-12-10T09:00:00");
const demo = () => buildDemoReconsideration(NOW);
const scenario = (name: string) => buildScenario(`scenario-${name}`, NOW);

/** the whole <button> element whose text contains `text` */
const buttonWith = (html: string, text: string) => (html.match(/<button\b[^>]*>[\s\S]*?<\/button>/g) ?? []).find((b) => b.includes(text));
const isDisabled = (button: string | undefined) => /\sdisabled(=""|\s|>)/.test(button ?? "");

const letterCard = (data: ReconsiderationData, over: Record<string, unknown> = {}) => {
  const request = activeRequest(data.requests);
  return render(
    h(ReconsiderationLetterCard, {
      rejection: data.rejection!,
      request,
      acceptance: data.acceptance,
      documents: MOCK_DOCUMENTS,
      letter: request?.letter ?? data.aiDraft.letter,
      selectedIds: request?.selectedDocumentIds ?? data.aiDraft.suggestedDocumentIds,
      onLetterChange: () => {},
      onToggle: () => {},
      onSave: noop,
      onAction: noop,
      ...over,
    }),
  );
};

const DOCTOR = { name: "Dr. Kavita Rao", role: "DOCTOR" };
const MANAGER = { name: "Asha Verma", role: "HOSPITAL_MANAGER" };

const unique = (() => {
  let n = 0;
  return (prefix = "recon") => `${prefix}-${++n}`;
})();

describe("formats and appeal window", () => {
  it("formats rupees as Rs with Indian grouping", () => {
    assert.equal(formatRs(296400), "Rs 2,96,400");
    assert.equal(formatRs(0), "Rs 0");
    assert.equal(formatRs(1234567.5), "Rs 12,34,567.50");
    assert.equal(formatRs(null), NOT_SET);
  });
  it("counts the days left from the deadline in the data, never a fixed number", () => {
    assert.deepEqual(appealWindow("2026-12-15", NOW), { text: "Appeal window: 5 days left", tone: "amber", daysLeft: 5 });
    assert.equal(appealWindow("2026-12-11", NOW)?.text, "Appeal window: 1 day left");
    assert.equal(appealWindow("2026-12-20", NOW)?.text, "Appeal window: 10 days left");
  });
  it("turns red on the last day, whatever the time of day", () => {
    for (const hour of ["00:05", "09:00", "23:55"]) {
      const window = appealWindow("2026-12-10", new Date(`2026-12-10T${hour}:00`));
      assert.equal(window?.tone, "red");
      assert.equal(window?.text, "Appeal window: last day");
    }
  });
  it("shows an overdue state once the deadline day has passed, and updates the next day", () => {
    assert.deepEqual(appealWindow("2026-12-09", NOW), { text: "Appeal window closed", tone: "overdue", daysLeft: -1 });
    assert.equal(appealWindow("2026-12-15", new Date("2026-12-14T23:59:00"))?.text, "Appeal window: 1 day left");
    assert.equal(appealWindow("2026-12-15", new Date("2026-12-15T00:01:00"))?.text, "Appeal window: last day");
  });
  it("shows nothing when there is no deadline", () => {
    assert.equal(appealWindow(null, NOW), null);
    assert.equal(appealWindow("not a date", NOW), null);
  });
  it("refreshes the countdown every minute so the day change is picked up (source)", () => {
    assert.match(read("components/claim-detail/ClaimReconsiderationTab.tsx"), /const now = useNow\(\)/);
  });
});

describe("fixed lists", () => {
  it("has exactly the twelve causes, in order", () => {
    assert.deepEqual(
      CAUSES.map((c) => c.label),
      [
        "Missing document",
        "Document problem",
        "Eligibility",
        "Not empanelled or not covered",
        "Medical necessity",
        "Late submission",
        "Tariff or package difference",
        "Non-payable items",
        "Room-rent proportion",
        "Co-payment or limit",
        "Duplicate",
        "Other",
      ],
    );
  });
  it("has the four preventable-by options", () => {
    assert.deepEqual(PREVENTABLE_OPTIONS.map((o) => o.label), ["Hospital", "Claims team", "Payer", "Not preventable"]);
  });
});

describe("medical-necessity confirmation", () => {
  it("is pending after choosing Medical necessity and never confirmed by the choice itself", () => {
    assert.equal(confirmationFor("medical_necessity", "not_required"), "pending");
    assert.equal(confirmationFor("medical_necessity", "pending"), "pending");
    assert.equal(confirmationFor("medical_necessity", "confirmed"), "confirmed"); // same cause kept
    assert.equal(confirmationFor("eligibility", "confirmed"), "not_required");
    assert.equal(confirmationFor(null, "pending"), "not_required");
  });
  it("needs confirmation only for a medical cause that is not confirmed", () => {
    assert.equal(causeNeedsConfirmation({ cause: "medical_necessity", medicalReviewStatus: "pending" }), true);
    assert.equal(causeNeedsConfirmation({ cause: "medical_necessity", medicalReviewStatus: "confirmed" }), false);
    assert.equal(causeNeedsConfirmation({ cause: "duplicate", medicalReviewStatus: "not_required" }), false);
  });
});

describe("who may review, send back and appeal again", () => {
  const svc = claimReconsiderationService;
  const id = () => unique("review");

  it("knows who a medical reviewer is, also from a list of roles, and nobody else", () => {
    for (const role of MEDICAL_REVIEWER_ROLES) assert.equal(isMedicalReviewer(role), true, role);
    assert.equal(isMedicalReviewer("HOSPITAL,DOCTOR"), true);
    for (const role of ["HOSPITAL_MANAGER", "ADMIN", "SUPER_ADMIN", "HOSPITAL", "", null, undefined]) assert.equal(isMedicalReviewer(role), false, String(role));
    assert.equal(checkReviewer(null).ok, false);
    assert.equal(checkReviewer(MANAGER).ok, false);
    assert.equal(checkReviewer(DOCTOR).ok, true);
  });
  it("does not offer Confirm medical review to someone who is not the reviewer", () => {
    const inReview = { currentStep: "medical_review" as const, medicalReviewStatus: "in_review" as const };
    const base = { request: inReview, rejection: { cause: "eligibility" as const, medicalReviewStatus: "not_required" as const }, letter: "x", selectedDocumentIds: ["d1"] };
    assert.deepEqual(checkReconAction(base), { ok: false, reason: REVIEWER_ONLY_TEXT, label: "Confirm medical review" });
    assert.equal(checkReconAction({ ...base, isReviewer: true }).ok, true);
  });
  it("refuses a manager who approves the letter, and records the doctor who did", async () => {
    const a = id();
    await svc.advanceReconsideration(a, "drafted");
    await assert.rejects(svc.confirmMedicalReview(a, MANAGER), /Only the medical reviewer/);
    const unchanged = await svc.getReconsideration(a);
    assert.equal(unchanged.requests[0].medicalReviewStatus, "in_review");
    assert.equal(unchanged.requests[0].approvedBy, null);
    const done = await svc.confirmMedicalReview(a, DOCTOR);
    assert.equal(done.requests[0].approvedBy, "Dr. Kavita Rao"); // the real person, not a fixed name
  });
  it("sends a letter back with a reason, unlocks it, and clears the approval", async () => {
    const a = id();
    await svc.advanceReconsideration(a, "drafted");
    await assert.rejects(svc.returnMedicalReview(a, "Add the clinic paper.", MANAGER), /Only the medical reviewer/);
    await assert.rejects(svc.returnMedicalReview(a, "   ", DOCTOR), /what needs to be fixed/);
    const back = await svc.returnMedicalReview(a, "  Add the clinic paper.  ", DOCTOR);
    const request = back.requests[0];
    assert.deepEqual([request.currentStep, request.medicalReviewStatus, request.approvedBy], ["drafted", "pending", null]);
    assert.equal(request.returned?.by, "Dr. Kavita Rao");
    assert.equal(request.returned?.reason, "Add the clinic paper.");
    assert.equal(isLetterEditable({ acceptance: null }, request), true);
    assert.match(reconStatusText(request, back.rejection!), /Sent back by Dr\. Kavita Rao: Add the clinic paper\./);
    await svc.saveLetterDraft(a, "Better letter", ["d1", "d2"]); // the writer can fix it now
    const again = await svc.advanceReconsideration(a, "drafted");
    assert.equal(again.requests[0].currentStep, "medical_review");
    assert.equal(again.requests[0].returned, null); // the note goes away once it is back in review
  });
  it("makes a medical cause be confirmed again after the letter was sent back", async () => {
    const a = id();
    await svc.advanceReconsideration(a, "drafted");
    await svc.confirmMedicalReview(a, DOCTOR);
    assert.equal((await svc.getReconsideration(a)).rejection?.medicalReviewStatus, "confirmed");
    const back = await svc.returnMedicalReview(a, "Cause is wrong.", DOCTOR);
    assert.equal(back.rejection?.medicalReviewStatus, "pending");
  });
  it("cannot send a letter back that is not in review, was sent, or the claim is closed", async () => {
    const a = id();
    await assert.rejects(svc.returnMedicalReview(a, "x", DOCTOR), /not in medical review/);
    await assert.rejects(svc.returnMedicalReview("scenario-sent-1", "x", DOCTOR), /not in medical review/);
    await assert.rejects(svc.returnMedicalReview("scenario-accepted-1", "x", DOCTOR), /closed/);
    await assert.rejects(svc.returnMedicalReview("scenario-return-error-1", "x", DOCTOR), /could not be sent back/);
  });
  it("checks the reason on its own", () => {
    assert.equal(checkReturnReason("").ok, false);
    assert.equal(checkReturnReason("Fix it").ok, true);
  });

  describe("another appeal", () => {
    const upheld = (over: Partial<ReconsiderationData> = {}) => {
      const data = buildScenario("scenario-history", NOW);
      data.requests = [{ ...data.requests[0] }]; // only the answered first attempt
      return { ...data, ...over };
    };
    it("is allowed after the insurer upheld the newest attempt while the window is open", () => {
      assert.equal(checkNewAppeal(upheld(), NOW).ok, true);
      const noLimit = upheld();
      noLimit.rejection!.appealDeadline = null;
      assert.equal(checkNewAppeal(noLimit, NOW).ok, true);
    });
    it("is refused while an attempt is open, after an approval, after an acceptance, with no rejection, or once the window closed", () => {
      const open = buildScenario("scenario-medical-pending", NOW);
      assert.match((checkNewAppeal(open, NOW) as { reason: string }).reason, /not been answered/);
      assert.match((checkNewAppeal(buildScenario("scenario-decided", NOW), NOW) as { reason: string }).reason, /nothing to appeal/);
      assert.match((checkNewAppeal(upheld({ acceptance: { acceptedAt: "x", acceptedBy: "y", status: "accepted" } }), NOW) as { reason: string }).reason, /closed/);
      assert.match((checkNewAppeal(upheld({ rejection: null }), NOW) as { reason: string }).reason, /no rejection/);
      const late = upheld();
      late.rejection!.appealDeadline = "2026-12-01";
      assert.match((checkNewAppeal(late, NOW) as { reason: string }).reason, /window is closed/);
    });
    it("starts attempt 2 from the last letter and papers, keeps attempt 1, and is not duplicated", async () => {
      const a = unique("scenario-upheld");
      const before = await svc.getReconsideration(a);
      assert.equal(before.requests.length, 1);
      const after = await svc.startNewAppeal(a);
      assert.deepEqual(after.requests.map((r) => [r.attempt, r.currentStep, r.insurerDecision?.outcome ?? null]), [[1, "decided", "upheld"], [2, "drafted", null]]);
      assert.equal(after.requests[1].letter, before.requests[0].letter);
      assert.deepEqual(after.requests[1].selectedDocumentIds, before.requests[0].selectedDocumentIds);
      assert.equal(after.requests[1].approvedBy, null); // the new letter needs its own review
      assert.equal(after.rejection?.medicalReviewStatus, "pending");
      assert.equal(activeRequest(after.requests)?.attempt, 2);
      await assert.rejects(svc.startNewAppeal(a), /not been answered/); // a second click does not add attempt 3
      assert.equal((await svc.getReviewRequests(a)).length, 2);
    });
    it("refuses a new appeal when the insurer approved the claim, or the history already has an open attempt", async () => {
      await assert.rejects(svc.startNewAppeal(unique("scenario-decided")), /nothing to appeal/);
      await assert.rejects(svc.startNewAppeal(unique("scenario-history")), /not been answered/);
    });
    it("fails with a message and changes nothing on a service error", async () => {
      await assert.rejects(svc.startNewAppeal("scenario-appeal-error-1"), /could not be started/);
    });
  });
});

describe("the review and appeal controls", () => {
  it("shows Send back to writer while in review, disabled for a non-reviewer with the reason in its title", () => {
    const review = letterCard(scenario("medical-pending"));
    const back = buttonWith(review, "Send back to writer");
    assert.ok(back);
    assert.equal(isDisabled(back), true);
    assert.match(back!, new RegExp(REVIEWER_ONLY_TEXT.replace(/[().]/g, "\\$&")));
    assert.equal(isDisabled(buttonWith(review, "Confirm medical review")), true);
    assert.match(review, /Only the medical reviewer/);
  });
  it("enables both review buttons for the medical reviewer", () => {
    const review = letterCard(scenario("medical-pending"), { actor: DOCTOR, onReturn: noop });
    assert.equal(isDisabled(buttonWith(review, "Send back to writer")), false);
    assert.equal(isDisabled(buttonWith(review, "Confirm medical review")), false);
  });
  it("has no send-back button before review, after approval was sent, or after the claim is closed", () => {
    for (const name of ["no-request", "sent", "decided", "accepted"]) assert.equal(buttonWith(letterCard(scenario(name), { actor: DOCTOR, onReturn: noop }), "Send back to writer"), undefined, name);
    assert.equal(buttonWith(letterCard(demo(), { actor: DOCTOR, onReturn: noop }), "Send back to writer"), undefined);
  });
  it("shows why a letter came back on the draft", () => {
    const data = demo();
    data.requests[0].returned = { by: "Dr. Kavita Rao", reason: "Add the clinic paper.", at: "2026-12-07T10:00:00" };
    assert.match(letterCard(data), /Sent back by Dr\. Kavita Rao: Add the clinic paper\./);
  });
  it("offers Start another appeal only when the insurer upheld the request, and says why when it cannot start", () => {
    assert.equal(buttonWith(letterCard(scenario("decided")), "Start another appeal"), undefined);
    const ok = letterCard(scenario("decided"), { newAppeal: { ok: true }, onStartAppeal: noop });
    assert.equal(isDisabled(buttonWith(ok, "Start another appeal")), false);
    const closed = letterCard(scenario("decided"), { newAppeal: { ok: false, reason: "The appeal window is closed." }, onStartAppeal: noop });
    assert.equal(isDisabled(buttonWith(closed, "Start another appeal")), true);
    assert.match(closed, /The appeal window is closed\./);
  });
  it("the tab reads who is signed in and passes it on; a new attempt resets the letter (source)", () => {
    const tab = read("components/claim-detail/ClaimReconsiderationTab.tsx");
    assert.match(tab, /useSessionActor\(\)/);
    assert.match(tab, /useReconsideration\(claimId, \{ service, actor: who, onChanged \}\)/);
    assert.match(tab, /onReturn=\{r\.returnReview\}/);
    assert.match(tab, /onStartAppeal=\{r\.startAppeal\}/);
    assert.match(tab, /shownRequestId/);
    assert.match(read("components/claim-detail/useReconsideration.ts"), /service\.confirmMedicalReview\(claimId, actorRef\.current\)/);
  });
});

describe("the letter workflow rules", () => {
  const rejection = (over = {}) => ({ cause: "eligibility" as const, medicalReviewStatus: "not_required" as const, ...over });
  const request = (over: Partial<ReviewRequest> = {}) => ({ currentStep: "drafted" as const, medicalReviewStatus: "pending" as const, ...over });
  const input = (over: Record<string, unknown> = {}) => ({ request: request(), rejection: rejection(), letter: "Dear TPA", selectedDocumentIds: ["d1"], isReviewer: true, ...over });

  it("starts with Send for medical review, and it is allowed with a letter and a paper", () => {
    assert.deepEqual(checkReconAction(input()), { ok: true, action: "request_review", label: "Send for medical review" });
    assert.deepEqual(checkReconAction(input({ request: null })), { ok: true, action: "request_review", label: "Send for medical review" });
  });
  it("is refused for an empty or blank letter, no papers, or no cause", () => {
    for (const letter of ["", "   ", "\n\t "]) assert.deepEqual(checkReconAction(input({ letter })), { ok: false, reason: "Write the letter first.", label: "Send for medical review" });
    assert.equal(checkReconAction(input({ selectedDocumentIds: [] })).ok, false);
    assert.match((checkReconAction(input({ selectedDocumentIds: [] })) as { reason: string }).reason, /at least one paper/);
    assert.match((checkReconAction(input({ rejection: rejection({ cause: null }) })) as { reason: string }).reason, /Choose the cause/);
  });
  it("asks the reviewer to confirm while the review is not approved, and only then offers Send to insurer", () => {
    const inReview = request({ currentStep: "medical_review", medicalReviewStatus: "in_review" });
    assert.deepEqual(checkReconAction(input({ request: inReview })), { ok: true, action: "confirm_review", label: "Confirm medical review" });
    const approved = request({ currentStep: "medical_review", medicalReviewStatus: "approved" });
    assert.deepEqual(checkReconAction(input({ request: approved })), { ok: true, action: "send", label: "Send to insurer" });
  });
  it("does not offer Send to insurer while a medical-necessity cause is unconfirmed, even after the review", () => {
    const approved = request({ currentStep: "medical_review", medicalReviewStatus: "approved" });
    const medical = rejection({ cause: "medical_necessity", medicalReviewStatus: "pending" });
    assert.deepEqual(checkReconAction(input({ request: approved, rejection: medical })), { ok: true, action: "confirm_review", label: "Confirm medical review" });
    const confirmed = rejection({ cause: "medical_necessity", medicalReviewStatus: "confirmed" });
    assert.equal((checkReconAction(input({ request: approved, rejection: confirmed })) as { action: string }).action, "send");
  });
  it("has no button once sent, answered, or the claim is closed", () => {
    for (const step of ["sent", "decided"] as const) assert.equal(checkReconAction(input({ request: request({ currentStep: step }) })).label, null);
    const closed = checkReconAction(input({ closed: true }));
    assert.equal(closed.ok, false);
    assert.equal(closed.label, null);
  });
  it("labels the three actions", () => {
    assert.deepEqual(RECON_ACTION_LABELS, { request_review: "Send for medical review", confirm_review: "Confirm medical review", send: "Send to insurer" });
  });
  it("drives the four steps from the request", () => {
    const states = (req: ReturnType<typeof request> | null, rej = rejection()) => reconSteps(req, rej).map((s) => s.state);
    assert.deepEqual(states(null), ["current", "pending", "pending", "pending"]);
    assert.deepEqual(states(request()), ["current", "pending", "pending", "pending"]);
    assert.deepEqual(states(request({ currentStep: "medical_review", medicalReviewStatus: "in_review" })), ["completed", "current", "pending", "pending"]);
    assert.deepEqual(states(request({ currentStep: "medical_review", medicalReviewStatus: "approved" })), ["completed", "completed", "current", "pending"]);
    // an approved review with an unconfirmed medical cause is still at the review
    assert.deepEqual(states(request({ currentStep: "medical_review", medicalReviewStatus: "approved" }), rejection({ cause: "medical_necessity", medicalReviewStatus: "pending" })), ["completed", "current", "pending", "pending"]);
    assert.deepEqual(states(request({ currentStep: "sent", medicalReviewStatus: "approved" })), ["completed", "completed", "completed", "current"]);
    assert.deepEqual(states(request({ currentStep: "decided", medicalReviewStatus: "approved" })), ["completed", "completed", "completed", "completed"]);
    assert.deepEqual(reconSteps(null, rejection()).map((s) => s.label), ["Letter drafted", "Medical review", "Sent to insurer", "Insurer decision"]);
  });
  it("says what the request is waiting for", () => {
    const rej = rejection();
    assert.match(reconStatusText(null, rej), /Nothing goes to the insurer until a person sends it/);
    assert.match(reconStatusText({ ...scenario("medical-pending").requests[0] }, rej), /Medical review pending/);
    assert.match(reconStatusText({ ...scenario("sent").requests[0] }, rej), /Waiting for its answer/);
  });
  it("locks the letter once it has gone to review or the claim is closed", () => {
    assert.equal(isLetterEditable({ acceptance: null }, null), true);
    assert.equal(isLetterEditable({ acceptance: null }, { currentStep: "drafted" }), true);
    assert.equal(isLetterEditable({ acceptance: null }, { currentStep: "medical_review" }), false);
    assert.equal(isLetterEditable({ acceptance: { acceptedAt: "x", acceptedBy: "y", status: "accepted" } }, { currentStep: "drafted" }), false);
  });
  it("puts the newest attempt first and works on it", () => {
    const list = scenario("history").requests;
    assert.deepEqual(sortRequestsNewestFirst(list).map((r) => r.attempt), [2, 1]);
    assert.equal(activeRequest(list)?.attempt, 2);
    assert.equal(activeRequest([]), null);
  });
  it("needs a reason for a write-off and a cause to accept", () => {
    assert.equal(checkWriteOffReason("").ok, false);
    assert.equal(checkWriteOffReason("  \n ").ok, false);
    assert.equal(checkWriteOffReason("Cannot be recovered").ok, true);
    assert.equal(checkAccept({ cause: null }).ok, false);
    assert.equal(checkAccept({ cause: "other" }).ok, true);
  });
});

describe("mock data", () => {
  it("has the rejected claim from the design, with a multi-line insurer reason and an appeal window from the deadline", () => {
    const { rejection, requests, aiDraft } = demo();
    assert.equal(rejection?.payerName, "TPA One");
    assert.equal(rejection?.reference, "TPAO-RJ-5521");
    assert.equal(rejection?.rejectedAt, "2026-12-06");
    assert.equal(rejection?.claimedAmount, 296400);
    assert.equal(rejection?.paidAmount, 0);
    assert.equal(rejection?.cause, "medical_necessity");
    assert.equal(rejection?.causeSuggestedByAI, "medical_necessity");
    assert.equal(rejection?.preventableBy, "hospital");
    assert.equal(rejection?.medicalReviewStatus, "pending");
    assert.ok(rejection!.originalReason.includes("\n"));
    assert.equal(appealWindow(rejection!.appealDeadline, NOW)?.daysLeft, 5);
    assert.equal(requests.length, 1);
    assert.equal(requests[0].letter, aiDraft.letter);
    assert.equal(aiDraft.letter, AI_LETTER);
  });
  it("suggests papers that are on the claim, not a second list of documents", () => {
    const ids = new Set(MOCK_DOCUMENTS.map((d) => d.id));
    assert.ok(AI_SUGGESTED_DOCUMENT_IDS.length >= 1 && AI_SUGGESTED_DOCUMENT_IDS.every((id) => ids.has(id)));
    assert.deepEqual(demo().requests[0].selectedDocumentIds, AI_SUGGESTED_DOCUMENT_IDS);
  });
  it("covers every state", () => {
    assert.equal(scenario("no-rejection").rejection, null);
    assert.equal(scenario("no-request").requests.length, 0);
    assert.equal(demo().requests[0].currentStep, "drafted");
    assert.deepEqual([scenario("medical-pending").requests[0].currentStep, scenario("medical-pending").requests[0].medicalReviewStatus], ["medical_review", "in_review"]);
    assert.deepEqual([scenario("medical-done").requests[0].currentStep, scenario("medical-done").requests[0].medicalReviewStatus], ["medical_review", "approved"]);
    assert.equal(scenario("sent").requests[0].currentStep, "sent");
    assert.ok(scenario("sent").requests[0].sentAt);
    assert.equal(scenario("decided").requests[0].currentStep, "decided");
    assert.ok(scenario("decided").requests[0].insurerDecision);
    assert.equal(scenario("history").requests.length, 2);
    assert.equal(scenario("accepted").acceptance?.status, "accepted");
    assert.equal(scenario("writeoff-pending").writeOff?.status, "pending_approval");
  });
});

describe("rejection card", () => {
  const { rejection } = demo();
  const out = render(h(RejectionCard, { rejection: rejection!, now: NOW, onChange: noop }));

  it("shows the payer name from the data and the three chips", () => {
    assert.match(out, /<h2[^>]*>Rejection by TPA One<\/h2>/);
    assert.match(out, />Rejected 06 Dec 2026</);
    assert.match(out, />Reference TPAO-RJ-5521</);
    assert.match(out, />Appeal window: 5 days left</);
    assert.equal(render(h(RejectionCard, { rejection: { ...rejection!, payerName: "Star Health" }, now: NOW, onChange: noop })).includes("Rejection by Star Health"), true);
  });
  it("colours the appeal chip by how many days are left", () => {
    const at = (deadline: string) => render(h(RejectionCard, { rejection: { ...rejection!, appealDeadline: deadline }, now: NOW, onChange: noop }));
    assert.match(at("2026-12-15"), /data-tone="amber"[^>]*><span[^>]*data-tone="warning"/);
    assert.match(at("2026-12-10"), /data-tone="red"[^>]*><span[^>]*data-tone="failed"[^>]*>[\s\S]*?Appeal window: last day/);
    assert.match(at("2026-12-09"), /data-tone="overdue"[^>]*><span[^>]*data-tone="failed"[^>]*>[\s\S]*?Appeal window closed/);
    assert.doesNotMatch(at("2026-12-15"), /Appeal window: last day|Appeal window closed/);
  });
  it("shows the insurer's reason as received, with its line breaks, and offers no way to edit it", () => {
    assert.match(out, /aria-label="The insurer&#x27;s reason \(read-only\)"/);
    assert.ok(out.includes(esc(rejection!.originalReason))); // the exact wording, newline included
    assert.match(out, /whitespace-pre-wrap/);
    const block = out.slice(out.indexOf("<blockquote"), out.indexOf("</blockquote>"));
    assert.doesNotMatch(block, /<textarea|<input|<button|contenteditable/);
  });
  it("shows claimed and paid in Rs with Indian grouping", () => {
    assert.match(out, /<dt[^>]*>Claimed<\/dt><dd[^>]*>Rs 2,96,400<\/dd>/);
    assert.match(out, /<dt[^>]*>Paid so far<\/dt><dd[^>]*>Rs 0<\/dd>/);
  });
  it("shows the AI cause and the preventable-by value in dropdowns, with the AI badge", () => {
    assert.match(out, /<dt[^>]*><span id="cause-label">Cause<\/span> <span[^>]*>[\s\S]*?AI<\/span><\/dt>/);
    assert.match(out, /aria-labelledby="cause-label"[^>]*>[\s\S]*?Medical necessity/);
    assert.match(out, /Who could have prevented it\?/);
    assert.match(out, /aria-labelledby="preventable-label"[^>]*>[\s\S]*?Hospital/);
  });
  it("shows the help text", () => {
    assert.match(out, /One cause from a fixed list is recorded for every rejection\. A medical reviewer confirms medical-necessity causes\./);
  });
  it("marks a medical-necessity cause as waiting for the reviewer, then confirmed", () => {
    assert.match(out, /data-confirmation="pending"[^>]*>[\s\S]*?Waiting for the medical reviewer to confirm/);
    const confirmed = render(h(RejectionCard, { rejection: { ...rejection!, medicalReviewStatus: "confirmed" }, now: NOW, onChange: noop }));
    assert.match(confirmed, /data-confirmation="confirmed"[^>]*>[\s\S]*?Confirmed by the medical reviewer/);
    const other = render(h(RejectionCard, { rejection: { ...rejection!, cause: "duplicate", medicalReviewStatus: "not_required" }, now: NOW, onChange: noop }));
    assert.doesNotMatch(other, /data-confirmation|medical reviewer to confirm/);
  });
  it("asks for a cause when none is recorded, and locks the dropdowns after the rejection is accepted", () => {
    const none = render(h(RejectionCard, { rejection: { ...rejection!, cause: null, preventableBy: null }, now: NOW, onChange: noop }));
    assert.match(none, /Choose the cause of the rejection\./);
    const locked = render(h(RejectionCard, { rejection: rejection!, now: NOW, locked: true, onChange: noop }));
    assert.equal((locked.match(/role="combobox"[^>]*disabled=""|disabled=""[^>]*role="combobox"/g) ?? []).length, 2);
  });
  it("shows a failed cause save and says the cause is unchanged", () => {
    const failed = render(h(RejectionCard, { rejection: rejection!, now: NOW, error: { action: "cause", message: "The cause could not be saved." }, onChange: noop }));
    assert.match(failed, /role="alert"[^>]*>[\s\S]*?The cause could not be saved\. The cause is unchanged\./);
  });
});

describe("option cards", () => {
  it("has the three options with their text", () => {
    assert.deepEqual(OPTIONS.map((o) => o.title), ["Ask for reconsideration", "Accept the rejection", "Propose a write-off"]);
    const out = render(h(ReconsiderationOptions, { value: "reconsideration", onChange: () => {} }));
    assert.match(out, /What do you want to do\?/);
    for (const option of OPTIONS) assert.ok(out.includes(esc(option.description)));
  });
  it("selects Ask for reconsideration by default, with only one option selected at a time", () => {
    for (const key of ["reconsideration", "accept", "writeoff"] as const) {
      const out = render(h(ReconsiderationOptions, { value: key, onChange: () => {} }));
      assert.equal((out.match(/data-selected="true"/g) ?? []).length, 1);
      assert.equal((out.match(/checked=""/g) ?? []).length, 1);
      assert.equal((out.match(/type="radio"/g) ?? []).length, 3);
      assert.equal((out.match(/name="reconsideration-option"/g) ?? []).length, 3); // one group
    }
    const first = render(h(ReconsiderationOptions, { value: "reconsideration", onChange: () => {} }));
    assert.match(first, /data-selected="true"[^>]*class="[^"]*border-primary bg-primary-tint/);
  });
  it("starts on Ask for reconsideration (source)", () => {
    assert.match(read("components/claim-detail/ClaimReconsiderationTab.tsx"), /useState<OptionKey>\("reconsideration"\)/);
  });
});

describe("reconsideration letter card", () => {
  it("shows the AI draft in an editable box, the AI badge and the note", () => {
    const out = letterCard(demo());
    assert.match(out, /Reconsideration letter/);
    assert.match(out, /Case facts are filled in <span[^>]*>Auto<\/span>\. A person checks the letter\./);
    assert.match(out, /<textarea[^>]*id="recon-letter"/);
    assert.ok(out.includes(esc(AI_LETTER)));
    assert.doesNotMatch(out.match(/<textarea[^>]*>/)![0], /readOnly|readonly/);
  });
  it("lists the claim's own documents as chips and pre-ticks the AI's papers", () => {
    const out = letterCard(demo());
    assert.match(out, /Papers to attach/);
    assert.ok(out.includes(PAPERS_HINT));
    for (const doc of MOCK_DOCUMENTS) assert.ok(out.includes(doc.fileName));
    assert.equal((out.match(/data-selected="true"/g) ?? []).length, AI_SUGGESTED_DOCUMENT_IDS.length);
    assert.equal((out.match(/role="checkbox"[^>]*aria-checked="true"|aria-checked="true"[^>]*role="checkbox"/g) ?? []).length, AI_SUGGESTED_DOCUMENT_IDS.length);
  });
  it("shows the four steps with the first one current, and the help text", () => {
    const out = letterCard(demo());
    assert.match(out, /aria-label="Letter progress"/);
    assert.deepEqual([...out.matchAll(/data-state="(\w+)"/g)].map((m) => m[1]).filter((s) => ["completed", "current", "pending"].includes(s)), ["current", "pending", "pending", "pending"]);
    assert.match(out, /The medical reviewer approves the medical argument before it is sent\./);
  });
  it("offers Send for medical review, enabled for a letter and papers, and sends nothing by itself", () => {
    const out = letterCard(demo());
    assert.equal(isDisabled(buttonWith(out, "Send for medical review")), false);
    assert.ok(buttonWith(out, "Save draft"));
    assert.doesNotMatch(out, /role="dialog"|cannot be recalled/); // the question is closed until asked for
  });
  it("disables the button for an empty letter, no papers, and says why", () => {
    const empty = letterCard(demo(), { letter: "  " });
    assert.equal(isDisabled(buttonWith(empty, "Send for medical review")), true);
    assert.match(empty, /Write the letter first\./);
    const none = letterCard(demo(), { selectedIds: [] });
    assert.equal(isDisabled(buttonWith(none, "Send for medical review")), true);
    assert.match(none, /Select at least one paper to attach\./);
    assert.equal(isDisabled(buttonWith(none, "Save draft")), false); // a draft can still be saved
  });
  it("changes the button with the workflow state and locks the letter once it is in review", () => {
    const review = letterCard(scenario("medical-pending"));
    assert.ok(buttonWith(review, "Confirm medical review"));
    assert.doesNotMatch(review, />Send for medical review</);
    assert.match(review.match(/<textarea[^>]*>/)![0], /readOnly|readonly/);
    assert.equal(buttonWith(review, "Save draft"), undefined);
    assert.match(review, /Medical review pending/);

    const done = letterCard(scenario("medical-done"));
    assert.ok(buttonWith(done, "Send to insurer"));
    assert.equal(isDisabled(buttonWith(done, "Send to insurer")), false);
    assert.match(done, /Medical review done/);
  });
  it("does not let a letter go to the insurer while the medical cause is unconfirmed", () => {
    const data = scenario("medical-done");
    data.rejection!.medicalReviewStatus = "pending"; // the cause was changed to Medical necessity after the review
    const out = letterCard(data);
    assert.equal(buttonWith(out, "Send to insurer"), undefined);
    assert.ok(buttonWith(out, "Confirm medical review"));
  });
  it("has no button once sent, answered or closed, and says so", () => {
    const sent = letterCard(scenario("sent"));
    assert.equal(buttonWith(sent, "Send to insurer"), undefined);
    assert.match(sent, /Sent to the insurer\. Waiting for its answer\./);
    assert.match(letterCard(scenario("decided")), /The insurer has answered/);
    const closed = letterCard(scenario("accepted"));
    assert.match(closed, /The rejection was accepted\. The claim is closed/);
    assert.equal(buttonWith(closed, "Send for medical review"), undefined);
  });
  it("asks before sending to the insurer, which cannot be recalled (source)", () => {
    const src = read("components/claim-detail/ReconsiderationLetterCard.tsx");
    assert.match(SEND_LETTER_CONFIRM_TEXT, /cannot be recalled/);
    assert.match(src, /check\.ok && check\.action === "send" \? setConfirmingSend\(true\) : check\.ok \? void run\(check\.action\)/);
    assert.match(src, /<DialogTitle>Send this letter to \{rejection\.payerName\}\?<\/DialogTitle>/);
    assert.equal((src.match(/void run\("send"\)/g) ?? []).length, 1); // only the dialog's own button sends
  });
  it("keeps the letter and papers when saving or moving on fails, and shows the error", () => {
    const failed = letterCard(demo(), { error: { action: "save", message: "The letter could not be saved." } });
    assert.match(failed, /role="alert"[^>]*>[\s\S]*?The letter could not be saved\. Your letter and papers are still here\./);
    assert.ok(failed.includes(esc(AI_LETTER)));
    // errors from the cause or the write-off belong to their own cards
    assert.doesNotMatch(letterCard(demo(), { error: { action: "writeoff", message: "nope" } }), /role="alert"/);
  });
});

describe("accept the rejection card", () => {
  const { rejection } = demo();
  it("shows the text and the button, and closes nothing by itself", () => {
    const out = render(h(AcceptRejectionCard, { rejection: rejection!, acceptance: null, onAccept: noop }));
    assert.match(out, /Accept the rejection/);
    assert.match(out, /The claim is closed as rejected\. The cause is kept for the monthly report so the same loss can be prevented next time\./);
    assert.equal(isDisabled(buttonWith(out, "Record as accepted")), false);
    assert.doesNotMatch(out, /role="dialog"/);
  });
  it("asks first: the button opens the question, and only Confirm calls the service (source)", () => {
    const src = read("components/claim-detail/AcceptRejectionCard.tsx");
    assert.match(src, /onClick=\{\(\) => setConfirming\(true\)\}/);
    assert.equal((src.match(/onAccept\(\)/g) ?? []).length, 1);
    assert.match(src, /const done = await onAccept\(\);\s+setConfirming\(false\)/);
    assert.match(src, /Cancel[\s\S]*Confirm/);
    assert.match(src, /onClick=\{\(\) => setConfirming\(false\)\}/); // Cancel changes nothing
    assert.match(src, /disabled=\{working\} onClick=\{\(\) => void confirm\(\)\}/); // no second click while it runs
  });
  it("shows who accepted and when, and hides the button", () => {
    const out = render(h(AcceptRejectionCard, { rejection: rejection!, acceptance: scenario("accepted").acceptance, onAccept: noop }));
    assert.match(out, /Accepted by Asha Verma on 10 Dec 2026, 09:00\. The claim is closed as rejected\./);
    assert.equal(buttonWith(out, "Record as accepted"), undefined);
  });
  it("shows a failed acceptance and says the claim is unchanged", () => {
    const out = render(h(AcceptRejectionCard, { rejection: rejection!, acceptance: null, error: { action: "accept", message: "The rejection could not be recorded as accepted." }, onAccept: noop }));
    assert.match(out, /role="alert"[^>]*>[\s\S]*?The claim is unchanged\. You can try again\./);
    assert.equal(isDisabled(buttonWith(out, "Record as accepted")), false); // retry is possible
  });
  it("cannot accept without a cause", () => {
    const out = render(h(AcceptRejectionCard, { rejection: { ...rejection!, cause: null }, acceptance: null, onAccept: noop }));
    assert.equal(isDisabled(buttonWith(out, "Record as accepted")), true);
    assert.match(out, /Choose the cause first/);
  });
});

describe("write-off card", () => {
  const props = { reason: "", onReasonChange: () => {}, writeOff: null, onSubmit: noop };
  it("shows the field, the help text and a disabled button for an empty reason", () => {
    const out = render(h(WriteOffCard, props));
    assert.match(out, /Propose a write-off/);
    assert.match(out, /<label[^>]*for="writeoff-reason"[^>]*>Reason \(required\)<\/label>/);
    assert.match(out, /Needs approval from the hospital administrator\. Nothing is written off until they approve\./);
    assert.equal(isDisabled(buttonWith(out, "Send to approve")), true);
    assert.equal(isDisabled(buttonWith(render(h(WriteOffCard, { ...props, reason: "   " })), "Send to approve")), true);
  });
  it("enables the button for a real reason and keeps the text", () => {
    const out = render(h(WriteOffCard, { ...props, reason: "Cannot be recovered" }));
    assert.equal(isDisabled(buttonWith(out, "Send to approve")), false);
    assert.match(out, /<textarea[^>]*>Cannot be recovered<\/textarea>/);
  });
  it("shows the pending approval state after sending, with the reason locked, and no second send", () => {
    const writeOff = scenario("writeoff-pending").writeOff;
    const out = render(h(WriteOffCard, { ...props, reason: writeOff!.reason, writeOff }));
    assert.match(out, /Waiting for the hospital administrator/);
    assert.match(out, /Nothing is written off until they approve\./);
    assert.equal(buttonWith(out, "Send to approve"), undefined);
    assert.match(out.match(/<textarea[^>]*>/)![0], /readOnly|readonly/);
  });
  it("keeps the reason when sending fails and says so", () => {
    const out = render(h(WriteOffCard, { ...props, reason: "Cannot be recovered", error: { action: "writeoff", message: "The write-off could not be sent for approval." } }));
    assert.match(out, /role="alert"[^>]*>[\s\S]*?Your reason is still here\./);
    assert.match(out, /Cannot be recovered<\/textarea>/);
    assert.equal(isDisabled(buttonWith(out, "Send to approve")), false); // retry
  });
  it("cannot be sent once the claim is closed", () => {
    assert.equal(isDisabled(buttonWith(render(h(WriteOffCard, { ...props, reason: "x", closed: true })), "Send to approve")), true);
  });
});

describe("review requests table", () => {
  it("has the four columns and the first row of the design", () => {
    const out = render(h(ReviewRequestsTable, { requests: demo().requests }));
    assert.match(out, /Review requests on this claim/);
    for (const column of ["Attempt", "Sent", "Approved by", "Insurer&#x27;s answer"]) assert.match(out, new RegExp(`<th[^>]*>${column}</th>`));
    assert.match(out, /<td[^>]*>1<\/td><td[^>]*>Not sent yet<\/td><td[^>]*>Waiting<\/td><td[^>]*>—<\/td>/);
  });
  it("lists the newest attempt first", () => {
    const out = render(h(ReviewRequestsTable, { requests: scenario("history").requests }));
    assert.ok(out.indexOf('data-attempt="2"') < out.indexOf('data-attempt="1"'));
    assert.match(out, /08 Dec 2026, 11:30/);
    assert.match(out, /Dr\. Meera Iyer/);
    assert.match(out, /Rejection upheld/);
    assert.match(out, /The records still do not show that other treatment was tried\./);
  });
  it("shows an answer in words, a sent date, and the empty state", () => {
    assert.match(render(h(ReviewRequestsTable, { requests: scenario("decided").requests })), /Claim approved/);
    assert.match(render(h(ReviewRequestsTable, { requests: scenario("sent").requests })), /09 Dec 2026, 09:00/);
    assert.ok(render(h(ReviewRequestsTable, { requests: [] })).includes(NO_REQUESTS_MESSAGE));
  });
  it("wraps long values instead of breaking the layout", () => {
    const long: ReviewRequest = { ...demo().requests[0], approvedBy: "A".repeat(200), insurerDecision: { decidedAt: "2026-12-10", outcome: "upheld", note: "word ".repeat(80) } };
    const out = render(h(ReviewRequestsTable, { requests: [long] }));
    assert.match(out, /break-words/);
    assert.match(out, /overflow-x-auto/);
  });
});

describe("the tab", () => {
  const stub = { busy: null, error: null, updateCause: noop, saveLetter: noop, advance: noop, confirmReview: noop, accept: noop, proposeWriteOff: noop } as never;
  const body = (data: ReconsiderationData) => render(h(ReconsiderationBody, { data, documents: MOCK_DOCUMENTS, now: NOW, r: stub }));

  it("shows the help line, and a loading state first", () => {
    const out = render(h(ClaimReconsiderationTab, { claimId: "c1", documents: MOCK_DOCUMENTS }));
    assert.match(out, /Reconsideration: ask the insurer to review a rejection\./);
    assert.match(out, /role="status"[^>]*aria-label="Loading the rejection"/);
  });
  it("is the fourth tab, labelled Reconsideration, and is shown by the page (source)", () => {
    assert.equal(RECONSIDERATION_TAB, 3);
    assert.equal(claimTabLabels({ queryCount: 0, documents: [] })[RECONSIDERATION_TAB], "Reconsideration");
    const page = read("components/claim-detail/ClaimDetailPage.tsx");
    assert.match(page, /activeTab === RECONSIDERATION_TAB && \(\s*<ClaimReconsiderationTab claimId=\{claim\.id\} documents=\{claim\.documents\}/);
  });
  it("shows the rejection card, the options, the letter section and the table together by default", () => {
    const out = body(demo());
    assert.match(out, /Rejection by TPA One/);
    assert.match(out, /What do you want to do\?/);
    assert.match(out, /Reconsideration letter/);
    assert.doesNotMatch(out, /Accept the rejection<\/h2>|Propose a write-off<\/h2>/);
    assert.match(out, /Review requests on this claim/);
  });
  it("shows only the chosen section and keeps the rejection card and table for all three (source)", () => {
    const src = read("components/claim-detail/ClaimReconsiderationTab.tsx");
    assert.match(src, /\{option === "reconsideration" && \(/);
    assert.match(src, /\{option === "accept" && <AcceptRejectionCard/);
    assert.match(src, /\{option === "writeoff" && \(/);
    assert.match(src, /<RejectionCard[\s\S]*<ReconsiderationOptions[\s\S]*\{option === "reconsideration"[\s\S]*<ReviewRequestsTable/);
  });
  it("keeps the letter, papers, write-off reason and option in the tab, so switching never loses them (source)", () => {
    const tab = read("components/claim-detail/ClaimReconsiderationTab.tsx");
    for (const name of ["option", "letter", "selected", "reason"]) assert.match(tab, new RegExp(`const \\[${name}, set\\w+\\] = useState`));
    // the sections are controlled: they hold no copy of these values
    assert.doesNotMatch(read("components/claim-detail/ReconsiderationLetterCard.tsx"), /useState\(\s*(letter|selected)/);
    assert.doesNotMatch(read("components/claim-detail/WriteOffCard.tsx"), /useState/);
    assert.doesNotMatch(read("components/claim-detail/ReconsiderationOptions.tsx"), /useState/);
    // choosing an option only changes the option
    assert.match(tab, /<ReconsiderationOptions value=\{option\} onChange=\{setOption\}/);
  });
  it("saves the letter and papers on screen before moving the request on (source)", () => {
    const hook = read("components/claim-detail/useReconsideration.ts");
    assert.match(hook, /if \(changed\) await service\.saveLetterDraft\(claimId, letter, selectedDocumentIds\);\s+return service\.advanceReconsideration\(claimId, fromStep\)/);
    assert.match(read("components/claim-detail/ClaimReconsiderationTab.tsx"), /if \(action === "confirm_review"\) return r\.confirmReview\(\)/);
  });
  it("counts only papers still on the claim (source)", () => {
    assert.match(read("components/claim-detail/ClaimReconsiderationTab.tsx"), /const onClaim = new Set\(documents\.map\(\(d\) => d\.id\)\)/);
    const gone = body({ ...demo(), aiDraft: { letter: "x", suggestedDocumentIds: ["gone"] }, requests: [] });
    assert.equal(isDisabled(buttonWith(gone, "Send for medical review")), true);
    assert.match(gone, /Select at least one paper to attach/);
  });
  it("runs one action at a time, and only an accepted rejection reloads the page (source)", () => {
    const hook = read("components/claim-detail/useReconsideration.ts");
    assert.match(hook, /if \(busyRef\.current\) return false;/);
    assert.match(hook, /if \(action === "accept"\) onChangedRef\.current\?\.\(\)/);
    assert.match(hook, /\} catch \(e\) \{\s+setError\(\{ action/);
  });
  it("has the error, empty and no-rejection states (source)", () => {
    const tab = read("components/claim-detail/ClaimReconsiderationTab.tsx");
    assert.match(tab, /We could not load the rejection\./);
    assert.match(tab, /Try again/);
    assert.match(tab, /r\.data\.rejection === null/);
    assert.match(tab, /NO_REJECTION_MESSAGE/);
  });
});

describe("mock service", () => {
  const svc = claimReconsiderationService;

  it("returns the rejection, and a different state for a scenario id", async () => {
    const data = await svc.getReconsideration(unique());
    assert.equal(data.rejection?.reference, "TPAO-RJ-5521");
    assert.equal((await svc.getReconsideration("scenario-no-rejection-1")).rejection, null);
    await assert.rejects(svc.getReconsideration("scenario-error-1"), /did not respond/);
  });
  it("stops when aborted", async () => {
    const controller = new AbortController();
    const pending = svc.getReconsideration(unique(), { signal: controller.signal });
    controller.abort();
    await assert.rejects(pending, { name: "AbortError" });
  });

  it("saves the cause and who could have prevented it, and remembers them", async () => {
    const id = unique();
    const data = await svc.updateCause(id, "eligibility", "claims_team");
    assert.equal(data.rejection?.cause, "eligibility");
    assert.equal(data.rejection?.preventableBy, "claims_team");
    assert.equal(data.rejection?.medicalReviewStatus, "not_required");
    assert.equal((await svc.getReconsideration(id)).rejection?.cause, "eligibility");
    assert.equal((await svc.updateCause(id, "duplicate", null)).rejection?.preventableBy, null);
  });
  it("refuses a cause that is not on the list, and never changes the insurer's reason", async () => {
    const id = unique();
    const before = (await svc.getReconsideration(id)).rejection!.originalReason;
    await assert.rejects(svc.updateCause(id, "made_up" as never, "hospital"), /from the list/);
    await assert.rejects(svc.updateCause(id, "other", "nobody" as never), /from the list/);
    await svc.updateCause(id, "other", "hospital");
    assert.equal((await svc.getReconsideration(id)).rejection!.originalReason, before);
  });
  it("does not confirm a medical-necessity cause by choosing it, and resets the confirmation", async () => {
    const id = "scenario-medical-done-cause";
    assert.equal((await svc.getReconsideration(id)).rejection?.medicalReviewStatus, "confirmed");
    assert.equal((await svc.updateCause(id, "eligibility", "hospital")).rejection?.medicalReviewStatus, "not_required");
    assert.equal((await svc.updateCause(id, "medical_necessity", "hospital")).rejection?.medicalReviewStatus, "pending");
  });

  it("saves the letter and papers on the open attempt, and sends nothing", async () => {
    const id = unique();
    const data = await svc.saveLetterDraft(id, "A better letter", ["d1", "d2", "d2"]);
    const request = data.requests[0];
    assert.equal(request.letter, "A better letter");
    assert.deepEqual(request.selectedDocumentIds, ["d1", "d2"]);
    assert.equal(request.currentStep, "drafted");
    assert.equal(request.sentAt, null);
    assert.equal(data.requests.length, 1);
  });
  it("creates attempt 1 when there was no request, so the table fills in", async () => {
    const id = "scenario-no-request-save";
    assert.equal((await svc.getReconsideration(id)).requests.length, 0);
    const data = await svc.saveLetterDraft(id, "First letter", ["d1"]);
    assert.deepEqual(data.requests.map((r) => [r.attempt, r.currentStep]), [[1, "drafted"]]);
    assert.equal((await svc.getReviewRequests(id)).length, 1);
  });
  it("keeps the same letter after a failed save (the service says no and changes nothing)", async () => {
    const id = "scenario-save-error-1";
    await assert.rejects(svc.saveLetterDraft(id, "x", ["d1"]), /could not be saved/);
    assert.equal((await svc.getReconsideration(id)).requests[0].letter, AI_LETTER);
  });

  it("goes draft, medical review, confirmed, sent, one explicit step at a time", async () => {
    const id = unique();
    let data = await svc.advanceReconsideration(id, "drafted");
    assert.deepEqual([data.requests[0].currentStep, data.requests[0].medicalReviewStatus], ["medical_review", "in_review"]);
    assert.equal(data.requests[0].sentAt, null); // not sent to the insurer
    await assert.rejects(svc.advanceReconsideration(id, "medical_review"), /Confirm medical review|medical review/i); // the review is not done
    data = await svc.confirmMedicalReview(id, DOCTOR);
    assert.equal(data.requests[0].medicalReviewStatus, "approved");
    assert.ok(data.requests[0].approvedBy);
    assert.equal(data.rejection?.medicalReviewStatus, "confirmed"); // the reviewer confirmed the medical cause
    assert.equal(data.requests[0].sentAt, null); // approving does not send
    data = await svc.advanceReconsideration(id, "medical_review");
    assert.equal(data.requests[0].currentStep, "sent");
    assert.ok(data.requests[0].sentAt);
  });
  it("cannot send to the insurer without the medical review, even when asked directly", async () => {
    const id = unique();
    await svc.advanceReconsideration(id, "drafted");
    await assert.rejects(svc.advanceReconsideration(id, "medical_review"), /medical review/i);
    assert.equal((await svc.getReconsideration(id)).requests[0].currentStep, "medical_review");
  });
  it("cannot send after the cause is changed to Medical necessity until the reviewer confirms it again", async () => {
    const id = unique();
    await svc.updateCause(id, "eligibility", "hospital");
    await svc.advanceReconsideration(id, "drafted");
    await svc.confirmMedicalReview(id, DOCTOR);
    await svc.updateCause(id, "medical_necessity", "hospital"); // now unconfirmed
    await assert.rejects(svc.advanceReconsideration(id, "medical_review"), /medical review/i);
    await svc.confirmMedicalReview(id, DOCTOR);
    assert.equal((await svc.advanceReconsideration(id, "medical_review")).requests[0].currentStep, "sent");
  });
  it("refuses an empty letter or no papers on the server, not only on the button", async () => {
    const blank = unique();
    await svc.saveLetterDraft(blank, "   ", ["d1"]);
    await assert.rejects(svc.advanceReconsideration(blank, "drafted"), /Write the letter/);
    const none = unique();
    await svc.saveLetterDraft(none, "Letter", []);
    await assert.rejects(svc.advanceReconsideration(none, "drafted"), /at least one paper/);
  });
  it("refuses a step the request has already passed, and a duplicate confirm", async () => {
    const id = unique();
    await svc.advanceReconsideration(id, "drafted");
    await assert.rejects(svc.advanceReconsideration(id, "drafted"), /already moved on/);
    await svc.confirmMedicalReview(id, DOCTOR);
    await assert.rejects(svc.confirmMedicalReview(id, DOCTOR), /already done/);
    await assert.rejects(svc.confirmMedicalReview(unique(), DOCTOR), /not been sent for medical review/);
  });
  it("locks the letter once it has gone to review", async () => {
    const id = unique();
    await svc.advanceReconsideration(id, "drafted");
    await assert.rejects(svc.saveLetterDraft(id, "changed after review", ["d1"]), /cannot be changed/);
  });
  it("leaves the step as it was when moving on fails", async () => {
    const id = "scenario-advance-error-1";
    await assert.rejects(svc.advanceReconsideration(id, "drafted"), /could not be moved on/);
    assert.equal((await svc.getReconsideration(id)).requests[0].currentStep, "drafted");
  });

  it("closes the claim only when the rejection is accepted, and keeps the cause for reporting", async () => {
    const id = unique("recon-accept");
    await claimDetailService.getClaimDetail(id);
    await svc.updateCause(id, "tariff_difference", "claims_team");
    assert.equal((await claimDetailService.getClaimDetail(id)).statusLabel, "Pre-auth sent"); // choosing Accept alone changes nothing
    const data = await svc.acceptRejection(id);
    assert.equal(data.acceptance?.status, "accepted");
    assert.ok(data.acceptance?.acceptedAt);
    assert.equal(data.rejection?.cause, "tariff_difference");
    assert.equal(data.rejection?.preventableBy, "claims_team");
    assert.equal((await claimDetailService.getClaimDetail(id)).statusLabel, "Closed (rejected)");
  });
  it("refuses a second acceptance and every change once the claim is closed", async () => {
    const id = unique("recon-closed");
    await svc.acceptRejection(id);
    await assert.rejects(svc.acceptRejection(id), /closed/);
    await assert.rejects(svc.updateCause(id, "other", null), /closed/);
    await assert.rejects(svc.advanceReconsideration(id, "drafted"), /closed/);
    await assert.rejects(svc.proposeWriteOff(id, "reason"), /closed/);
  });
  it("leaves the claim unchanged when accepting fails, and allows a retry", async () => {
    const id = "scenario-accept-error-1";
    await claimDetailService.getClaimDetail(id);
    await assert.rejects(svc.acceptRejection(id), /could not be recorded/);
    assert.equal((await svc.getReconsideration(id)).acceptance, null);
    assert.equal((await claimDetailService.getClaimDetail(id)).statusLabel, "Pre-auth sent");
  });
  it("refuses to accept without a cause", async () => {
    const id = unique("recon-nocause");
    const data = await svc.getReconsideration(id);
    assert.equal(checkAccept({ cause: null }).ok, false);
    assert.equal(data.rejection?.cause !== null, true);
  });

  it("records a write-off proposal as pending, and does not close or change the claim", async () => {
    const id = unique("recon-wo");
    await claimDetailService.getClaimDetail(id);
    const data = await svc.proposeWriteOff(id, "  Cannot be recovered from the patient  ");
    assert.equal(data.writeOff?.status, "pending_approval");
    assert.equal(data.writeOff?.reason, "Cannot be recovered from the patient");
    assert.equal(data.writeOff?.approvedBy, null);
    assert.equal(data.acceptance, null);
    assert.equal((await claimDetailService.getClaimDetail(id)).statusLabel, "Pre-auth sent");
    assert.equal(data.rejection?.paidAmount, 0);
  });
  it("refuses an empty reason and a second proposal while one is waiting", async () => {
    const id = unique("recon-wo2");
    await assert.rejects(svc.proposeWriteOff(id, ""), /Write the reason/);
    await assert.rejects(svc.proposeWriteOff(id, "   "), /Write the reason/);
    await svc.proposeWriteOff(id, "First");
    await assert.rejects(svc.proposeWriteOff(id, "Second"), /already waiting/);
  });
  it("keeps nothing when a write-off fails", async () => {
    const id = "scenario-writeoff-error-1";
    await assert.rejects(svc.proposeWriteOff(id, "Reason"), /could not be sent/);
    assert.equal((await svc.getReconsideration(id)).writeOff, null);
  });
  it("does not count accepting or a write-off as review requests", async () => {
    const id = unique("recon-wo3");
    await svc.proposeWriteOff(id, "Reason");
    assert.equal((await svc.getReviewRequests(id)).length, 1);
  });
  it("returns the review requests newest first", async () => {
    assert.deepEqual((await svc.getReviewRequests("scenario-history-1")).map((r) => r.attempt), [2, 1]);
  });
  it("has no rejection to act on for a claim without one", async () => {
    const id = "scenario-no-rejection-2";
    await assert.rejects(svc.acceptRejection(id), /no rejection/);
    await assert.rejects(svc.proposeWriteOff(id, "x"), /no rejection/);
  });
});

describe("structure", () => {
  it("keeps the mock behind the service: one swap point (source)", () => {
    assert.match(read("services/claimReconsideration.ts"), /export const claimReconsiderationService: ClaimReconsiderationService = mockClaimReconsiderationService;/);
    for (const file of ["RejectionCard", "ReconsiderationLetterCard", "AcceptRejectionCard", "WriteOffCard", "ReviewRequestsTable", "ClaimReconsiderationTab", "useReconsideration"]) {
      const src = read(`components/claim-detail/${file}.${file.startsWith("use") ? "ts" : "tsx"}`);
      assert.doesNotMatch(src, /@\/mocks\/|\.mock"/, file);
    }
  });
  it("does not call a real API or invent an endpoint (source)", () => {
    for (const file of ["services/claimReconsideration.ts", "services/claimReconsideration.mock.ts", "components/claim-detail/useReconsideration.ts"]) {
      assert.doesNotMatch(read(file), /axios|fetch\(|\/api\//, file);
    }
  });
  it("leaves the Query tab working through the shared step bar (source)", () => {
    assert.match(read("components/claim-detail/QueryReplyCard.tsx"), /<StepProgress steps=\{replySteps\(query\)\} ariaLabel="Reply progress" \/>/);
  });
});
