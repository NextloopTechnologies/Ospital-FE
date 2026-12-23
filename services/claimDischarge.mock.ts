// MOCK implementation of the Discharge service. Everything is kept in memory (gone on reload).
// Test ids pick a starting state (see mocks/claimDischarge.ts): "scenario-all-pass", "scenario-override", "scenario-sent",
// "scenario-sent-soon", "scenario-sent-overdue", "scenario-final-approval", "scenario-claim-submitted", "scenario-paid",
// "scenario-empty". "scenario-error" fails to load; "scenario-attach-error", "scenario-confirm-error",
// "scenario-run-error", "scenario-override-error" and "scenario-send-error" fail that action.
// The rules are checked here too, not only by the buttons. A paper added here is also a document of the claim
// (claimDetail.mock.ts), and an override or a send is added to Comments and history (claimFeed.mock.ts).
import { buildDischargeScenario } from "@/mocks/claimDischarge";
import { addMockClaimDocument } from "@/services/claimDetail.mock";
import { pushMockFeedItem } from "@/services/claimFeed.mock";
import { checkCommentFiles } from "@/lib/commentAttachments";
import { CHECK_DEFS, checkOverride, checkSend, evaluateChecks, failedChecks, insurerDeadline } from "@/lib/discharge";
import type { ClaimDischargeService, DischargeServiceOptions } from "@/services/claimDischarge";
import type { DischargeData } from "@/types/claimDischarge";

const DELAY_MS = 400;
const store = new Map<string, DischargeData | null>();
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

function load(claimId: string): DischargeData | null {
  if (!store.has(claimId)) store.set(claimId, buildDischargeScenario(claimId));
  return store.get(claimId) ?? null;
}

/** The discharge for a change: it must exist and must not have been sent. */
function openDischarge(claimId: string): DischargeData {
  const data = load(claimId);
  if (!data) throw new Error("Discharge has not started on this claim.");
  if (data.sentAt) throw new Error("This discharge has already been sent to the insurer.");
  return data;
}

const failIf = (claimId: string, scenario: string, message: string) => {
  if (claimId.startsWith(scenario)) throw new Error(message);
};

const historyItem = (claimId: string, sender: string, eventDescription: string) =>
  pushMockFeedItem(claimId, { id: `discharge-${++counter}`, type: "history", createdAt: new Date().toISOString(), sender: { name: sender }, eventDescription, channel: "Web" });

export const mockClaimDischargeService: ClaimDischargeService = {
  async getDischarge(claimId, options?: DischargeServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    failIf(claimId, "scenario-error", "The discharge service did not respond.");
    return structuredClone(load(claimId));
  },

  async attachFile(claimId, key, file, options?: DischargeServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    failIf(claimId, "scenario-attach-error", "The file could not be uploaded.");
    const data = openDischarge(claimId);
    const check = data.checks.find((c) => c.key === key);
    const def = CHECK_DEFS[key];
    if (!check) throw new Error("This check was not found.");
    if (def.kind !== "document") throw new Error("A file cannot be added to this check.");
    if (check.document) throw new Error("This check already has a paper.");
    const { accepted, errors } = checkCommentFiles([file]);
    if (accepted.length === 0) throw new Error(errors[0] ?? "This file cannot be attached.");
    const id = `ddoc-${++counter}`;
    // a new document of the claim; the papers already there are not touched
    addMockClaimDocument(claimId, {
      id,
      fileName: file.name,
      stage: "DISCHARGE",
      documentType: def.documentType,
      date: new Date().toISOString(),
      size: file.size,
      url: typeof URL !== "undefined" && typeof URL.createObjectURL === "function" ? URL.createObjectURL(file) : null,
    });
    check.document = { id, fileName: file.name };
    check.detail = null; // what was said about the missing paper no longer applies to the new one
    data.checks = evaluateChecks(data);
    return structuredClone(data);
  },

  async confirmCheck(claimId, key, options?: DischargeServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    failIf(claimId, "scenario-confirm-error", "The check could not be confirmed.");
    const data = openDischarge(claimId);
    const check = data.checks.find((c) => c.key === key);
    if (!check) throw new Error("This check was not found.");
    if (CHECK_DEFS[key].kind !== "name" || check.status !== "check") throw new Error("Only a check that is waiting for confirmation can be confirmed.");
    check.confirmedBy = "Hospital";
    data.checks = evaluateChecks(data);
    return structuredClone(data);
  },

  async runChecks(claimId, options?: DischargeServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    failIf(claimId, "scenario-run-error", "The checks could not be run.");
    const data = openDischarge(claimId);
    data.checks = evaluateChecks(data); // papers, confirmations and the override stay as they are
    return structuredClone(data);
  },

  async saveOverride(claimId, reason, actor, options?: DischargeServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    failIf(claimId, "scenario-override-error", "The override could not be saved.");
    const data = load(claimId);
    if (!data) throw new Error("Discharge has not started on this claim.");
    const check = checkOverride(data, actor, reason);
    if (check.ok === false) throw new Error(check.reason);
    const text = reason.trim();
    data.override = { reason: text, by: { name: actor.name, role: actor.role ?? "" }, at: new Date().toISOString(), coveredKeys: failedChecks(data.checks).map((c) => c.key) };
    historyItem(claimId, actor.name, `Discharge override by team lead: ${text}`);
    return structuredClone(data);
  },

  async sendForFinalApproval(claimId, options?: DischargeServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    failIf(claimId, "scenario-send-error", "The discharge could not be sent.");
    const data = load(claimId);
    if (!data) throw new Error("Discharge has not started on this claim.");
    data.checks = data.sentAt ? data.checks : evaluateChecks(data); // a stale screen cannot send a check that fails now
    const check = checkSend(data);
    if (check.ok === false) throw new Error(check.reason);
    // the clock starts from the moment of sending, not from when the tab was opened
    data.sentAt = new Date().toISOString();
    data.deadlineAt = insurerDeadline(data.sentAt, data.insurerLimitMinutes);
    data.step = "sent";
    historyItem(claimId, "Hospital desk", data.override ? "Discharge sent for final approval with a team lead override" : "Discharge sent for final approval");
    return structuredClone(data);
  },
};
