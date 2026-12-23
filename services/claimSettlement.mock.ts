// MOCK implementation of the Settlement service. Everything is kept in memory (gone on reload).
// Test ids pick a starting state (see mocks/claimSettlement.ts). "scenario-error" fails to load; "scenario-prevent-error",
// "scenario-decide-error", "scenario-close-error" and "scenario-advice-error" fail that action.
// The mock does not read the advice: it records a fixed sample payment for it. The rules are checked here too, not only by the
// buttons. Closing the claim sets its status to Closed (claimDetail.mock.ts); decisions that matter are added to Comments
// and history (claimFeed.mock.ts).
import { buildSettlementScenario } from "@/mocks/claimSettlement";
import { closeMockClaimAsSettled } from "@/services/claimDetail.mock";
import { pushMockFeedItem } from "@/services/claimFeed.mock";
import { calculateFee, checkClose, checkDecision, checkPreventable, totalPaid } from "@/lib/settlement";
import { isPreventableBy } from "@/lib/reconsideration";
import type { ClaimSettlementService, SettlementServiceOptions } from "@/services/claimSettlement";
import type { SettlementData } from "@/types/claimSettlement";

const DELAY_MS = 400;
const store = new Map<string, SettlementData>();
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

function load(claimId: string): SettlementData {
  if (!store.has(claimId)) store.set(claimId, buildSettlementScenario(claimId));
  return store.get(claimId)!;
}

const failIf = (claimId: string, scenario: string, message: string) => {
  if (claimId.startsWith(scenario)) throw new Error(message);
};

function deductionOf(data: SettlementData, deductionId: string) {
  const deduction = data.deductions.find((d) => d.id === deductionId);
  if (!deduction) throw new Error("This deduction was not found.");
  return deduction;
}

const historyItem = (claimId: string, eventDescription: string) =>
  pushMockFeedItem(claimId, { id: `settlement-${++counter}`, type: "history", createdAt: new Date().toISOString(), sender: { name: "Hospital desk" }, eventDescription, channel: "Web" });

export const mockClaimSettlementService: ClaimSettlementService = {
  async getSettlement(claimId, options?: SettlementServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    failIf(claimId, "scenario-error", "The settlement service did not respond.");
    return structuredClone(load(claimId));
  },

  async recordPaymentAdvice(claimId, advice, options?: SettlementServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    failIf(claimId, "scenario-advice-error", "The payment advice could not be matched to this claim.");
    const data = load(claimId);
    if (data.payments.some((p) => p.advice?.id === advice.id)) return structuredClone(data);
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    data.payments.push({ id: `pay-advice-${++counter}`, receivedAt: today, bankReference: "UTR 6120458831", advice, alsoCovers: [], amount: 240000 });
    data.fee = calculateFee({ amountPaid: totalPaid(data.payments), cap: data.fee.cap, percent: data.fee.percent });
    historyItem(claimId, "Payment advice uploaded");
    return structuredClone(data);
  },

  async setPreventableBy(claimId, deductionId, value, options?: SettlementServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    failIf(claimId, "scenario-prevent-error", "The choice could not be saved.");
    const data = load(claimId);
    const deduction = deductionOf(data, deductionId);
    const check = checkPreventable(data, deduction);
    if (check.ok === false) throw new Error(check.reason);
    if (!isPreventableBy(value)) throw new Error("Choose one of the listed options.");
    deduction.preventableBy = value;
    return structuredClone(data);
  },

  async acceptDeduction(claimId, deductionId, options?: SettlementServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    failIf(claimId, "scenario-decide-error", "The decision could not be saved.");
    const data = load(claimId);
    const deduction = deductionOf(data, deductionId);
    const check = checkDecision(data, deduction);
    if (check.ok === false) throw new Error(check.reason);
    deduction.decision = "accepted";
    return structuredClone(data);
  },

  async disputeDeduction(claimId, deductionId, options?: SettlementServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    failIf(claimId, "scenario-decide-error", "The decision could not be saved.");
    const data = load(claimId);
    const deduction = deductionOf(data, deductionId);
    const check = checkDecision(data, deduction);
    if (check.ok === false) throw new Error(check.reason);
    deduction.decision = "disputed";
    historyItem(claimId, `Deduction disputed: ${deduction.reason}`);
    return structuredClone(data);
  },

  async changeDecision(claimId, deductionId, options?: SettlementServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    failIf(claimId, "scenario-decide-error", "The decision could not be changed.");
    const data = load(claimId);
    const deduction = deductionOf(data, deductionId);
    const check = checkDecision(data, deduction);
    if (check.ok === false) throw new Error(check.reason);
    deduction.decision = "undecided";
    return structuredClone(data);
  },

  async closeClaim(claimId, options?: SettlementServiceOptions) {
    await wait(DELAY_MS, options?.signal);
    failIf(claimId, "scenario-close-error", "The claim could not be closed.");
    const data = load(claimId);
    const check = checkClose(data); // a stale screen cannot close a claim that still has an undecided deduction
    if (check.ok === false) throw new Error(check.reason);
    data.closedAt = new Date().toISOString();
    closeMockClaimAsSettled(claimId);
    historyItem(claimId, "Claim closed after settlement");
    return structuredClone(data);
  },
};
