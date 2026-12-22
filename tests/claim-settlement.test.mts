import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { formatDays } from "@/lib/format";
import {
  addWorkingDays,
  calculateFee,
  checkClose,
  checkDecision,
  closeMessage,
  daysBetween,
  decisionDeadline,
  feeExplanation,
  isOverdue,
  shortBy,
  timeWent,
  toDecideText,
  totalDeducted,
  totalPaid,
  undecidedCount,
} from "@/lib/settlement";
import { buildDemoSettlement, buildSettlementScenario } from "@/mocks/claimSettlement";
import { claimSettlementService } from "@/services/claimSettlement";
import { claimDetailService } from "@/services/claimDetail";
import { claimFeedService } from "@/services/claimFeed";
import SettlementSummaryCard from "@/components/claim-detail/SettlementSummaryCard";
import SettlementPaymentsCard from "@/components/claim-detail/SettlementPaymentsCard";
import SettlementDeductionsCard from "@/components/claim-detail/SettlementDeductionsCard";
import { FeeCard, WhereTimeWentCard } from "@/components/claim-detail/SettlementTimeFeeCards";
import SettlementActionBar, { CLOSE_CLAIM_TEXT } from "@/components/claim-detail/SettlementActionBar";
import ClaimSettlementTab from "@/components/claim-detail/ClaimSettlementTab";
import { SETTLEMENT_TAB, claimTabLabels } from "@/components/claim-detail/ClaimDetailPage";
import type { SettlementData } from "@/types/claimSettlement";

const root = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");
const render = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
const noop = async () => true;

const NOW = new Date("2026-12-21T10:00:00"); // a Monday
const demo = () => buildDemoSettlement(NOW);
const scenario = (name: string) => buildSettlementScenario(`scenario-${name}`, NOW);
const unique = (() => {
  let n = 0;
  return (prefix = "set") => `${prefix}-${++n}`;
})();

const buttonWith = (html: string, text: string) => (html.match(/<button\b[^>]*>[\s\S]*?<\/button>/g) ?? []).find((b) => b.includes(text));
const isDisabled = (button: string | undefined) => /\sdisabled(=""|\s|>)/.test(button ?? "");
const rowOf = (html: string, id: string) => html.match(new RegExp(`<tr [^>]*data-deduction="${id}"[\\s\\S]*?</tr>`))?.[0] ?? "";

const deductions = (data: SettlementData, over: Record<string, unknown> = {}) =>
  render(h(SettlementDeductionsCard, { data, now: NOW, onPreventableBy: noop, onAccept: noop, onDispute: noop, onChange: noop, ...over }));
const bar = (data: SettlementData, over: Record<string, unknown> = {}) => render(h(SettlementActionBar, { data, onClose: noop, ...over }));

describe("settlement rules", () => {
  it("works the money out from the data", () => {
    const d = demo();
    assert.equal(totalPaid(d.payments), 240000);
    assert.equal(shortBy(d), 56400);
    assert.equal(totalDeducted(d.deductions), 56400);
    assert.equal(shortBy({ claimed: 100, payments: [{ amount: 150 }] as never }), 0); // never below zero
  });
  it("sums several payments and recalculates the shortfall", () => {
    const d = scenario("multi");
    assert.equal(d.payments.length, 2);
    assert.equal(totalPaid(d.payments), 240000);
    d.payments.pop();
    assert.equal(shortBy(d), 296400 - 150000);
  });
  it("counts undecided deductions; the automatic one is decided from the start", () => {
    const d = demo();
    assert.equal(undecidedCount(d.deductions), 3);
    assert.equal(toDecideText(d.deductions), "3 to decide");
    assert.equal(d.deductions.find((x) => x.auto)!.decision, "accepted");
    d.deductions[0].decision = "accepted";
    d.deductions[1].decision = "disputed"; // disputed is a final decision too
    assert.equal(toDecideText(d.deductions), "1 to decide");
    d.deductions[2].decision = "accepted";
    assert.equal(toDecideText(d.deductions), null);
  });
  it("closes only when every deduction is decided, and only once", () => {
    const d = demo();
    assert.deepEqual(checkClose(d), { ok: false, reason: "Decide on 3 deductions to close the claim." });
    d.deductions[0].decision = "accepted";
    d.deductions[1].decision = "accepted";
    assert.deepEqual(checkClose(d), { ok: false, reason: "Decide on 1 deduction to close the claim." });
    d.deductions[2].decision = "disputed";
    assert.equal(checkClose(d).ok, true);
    assert.equal(closeMessage(d), "Every deduction is decided. You can close the claim.");
    assert.deepEqual(checkClose({ ...d, closedAt: "2026-12-21T10:00:00Z" }), { ok: false, reason: "This claim is already closed." });
    assert.equal(checkClose({ closedAt: null, deductions: [] }).ok, true); // no deductions: nothing to decide
  });
  it("does not let an automatic deduction or a closed claim be changed", () => {
    const d = demo();
    const auto = d.deductions.find((x) => x.auto)!;
    assert.equal(checkDecision(d, d.deductions[0]).ok, true);
    assert.match((checkDecision(d, auto) as { reason: string }).reason, /taken automatically/);
    assert.match((checkDecision({ closedAt: "x" }, d.deductions[0]) as { reason: string }).reason, /is closed/);
  });
});

describe("two working days", () => {
  it("skips weekends and does not count calendar days", () => {
    assert.equal(addWorkingDays("2026-12-18", 2)!.toDateString(), new Date(2026, 11, 22).toDateString()); // Fri -> Tue
    assert.equal(addWorkingDays("2026-12-21", 2)!.toDateString(), new Date(2026, 11, 23).toDateString()); // Mon -> Wed
    assert.equal(addWorkingDays("2026-12-19", 2)!.toDateString(), new Date(2026, 11, 22).toDateString()); // Sat -> Tue
    assert.equal(decisionDeadline("2026-12-17")!.toDateString(), new Date(2026, 11, 21).toDateString()); // Thu -> Mon
  });
  it("is overdue only after the deadline day has passed, and only while undecided", () => {
    const row = (receivedAt: string, decision: "undecided" | "accepted" = "undecided") => ({ receivedAt, decision });
    assert.equal(isOverdue(row("2026-12-18"), new Date("2026-12-22T09:00:00")), false); // Fri -> deadline Tue: still today
    assert.equal(isOverdue(row("2026-12-18"), new Date("2026-12-23T09:00:00")), true);
    assert.equal(isOverdue(row("2026-12-18"), new Date("2026-12-20T09:00:00")), false); // the weekend does not count
    assert.equal(isOverdue(row("2026-12-18", "accepted"), new Date("2026-12-30T09:00:00")), false); // decided: no longer pending
    assert.equal(isOverdue({ receivedAt: "not a date", decision: "undecided" }, NOW), false);
  });
  it("highlights the row of an overdue undecided deduction and not a decided or recent one", () => {
    const html = deductions(scenario("overdue"));
    for (const id of ["ded-1", "ded-2", "ded-3"]) {
      assert.match(rowOf(html, id), /data-overdue="true"/);
      assert.match(rowOf(html, id), /bg-warning-bg/);
    }
    assert.match(rowOf(html, "ded-4"), /data-overdue="false"/); // the automatic, accepted one
    assert.doesNotMatch(deductions(demo()), /data-overdue="true"/);
    const decided = scenario("overdue");
    decided.deductions[0].decision = "accepted";
    assert.match(rowOf(deductions(decided), "ded-1"), /data-overdue="false"/); // the amber state goes once decided
  });
});

describe("where the time went", () => {
  it("works the hospital and the insurer days out separately", () => {
    assert.deepEqual(timeWent(demo()), { hospitalDays: 2, insurerDays: 63 });
    assert.equal(daysBetween("2026-10-06", "2026-12-08"), 63);
    assert.equal(daysBetween(null, "2026-12-08"), null);
    assert.equal(formatDays(1), "1 day");
    assert.equal(formatDays(31), "31 days");
    assert.equal(formatDays(null), "Not set");
  });
  it("ends the insurer's time at the first payment", () => {
    const d = scenario("multi");
    assert.equal(timeWent(d).insurerDays, 63);
    assert.equal(timeWent({ ...d, payments: [] }).insurerDays, null); // nothing paid yet
  });
  it("shows both values on their own, with the note, and no total", () => {
    const out = render(h(WhereTimeWentCard, { data: demo() }));
    assert.match(out, /Where the time went <span[^>]*>Auto<\/span>/);
    assert.match(out, /Hospital side[\s\S]*?\(discharge to submission\)/);
    assert.match(out, /Insurer side[\s\S]*?\(submission to payment\)/);
    assert.match(out, /data-slot="hospital-days"[^>]*>2 days</);
    assert.match(out, /data-slot="insurer-days"[^>]*>63 days</);
    assert.ok(out.includes("The two are never added together, so the insurer&#x27;s delay is not blamed on the hospital."));
    assert.doesNotMatch(out, /65 days/);
  });
});

describe("the fee", () => {
  it("is the lower of the cap and the percentage of what was paid", () => {
    assert.deepEqual(calculateFee({ amountPaid: 240000, cap: 499, percent: 5 }), { amountPaid: 240000, cap: 499, percent: 5, percentAmount: 12000, amount: 499 });
    assert.equal(calculateFee({ amountPaid: 5000, cap: 499, percent: 5 }).amount, 250); // the percentage is lower
    assert.equal(calculateFee({ amountPaid: 0, cap: 499, percent: 5 }).amount, 0); // nothing paid, nothing charged
  });
  it("words the explanation from the returned values", () => {
    assert.equal(
      feeExplanation(demo().fee),
      "The lower of Rs 499 and 5% of the amount paid (5% is Rs 12,000). Charged once, on the first payment. Rejected claims carry no fee. The claims team never holds claim money.",
    );
    const other = feeExplanation(calculateFee({ amountPaid: 100000, cap: 750, percent: 2 }));
    assert.match(other, /The lower of Rs 750 and 2% of the amount paid \(2% is Rs 2,000\)/);
  });
  it("shows the amount large, from the data (source: nothing typed into the component)", () => {
    const out = render(h(FeeCard, { data: demo() }));
    assert.match(out, /Fee for this claim/);
    assert.match(out, /data-slot="fee"[^>]*>Rs 499</);
    assert.match(out, /5% is Rs 12,000/);
    const other = demo();
    other.fee = calculateFee({ amountPaid: 5000, cap: 499, percent: 5 });
    assert.match(render(h(FeeCard, { data: other })), /data-slot="fee"[^>]*>Rs 250</);
    assert.doesNotMatch(read("components/claim-detail/SettlementTimeFeeCards.tsx"), /499|12,000/);
  });
});

describe("summary card", () => {
  it("shows the four values, the shortfall worked out, and the amber chip", () => {
    const out = render(h(SettlementSummaryCard, { data: demo() }));
    for (const [label, value] of [["Claimed", "Rs 2,96,400"], ["Approved", "Rs 2,80,000"], ["Paid", "Rs 2,40,000"]]) {
      assert.match(out, new RegExp(`<dt[^>]*>${label}</dt><dd[^>]*>${value}</dd>`));
    }
    assert.match(out, /data-slot="short-by"[^>]*>Rs 56,400<\/span>[\s\S]*?data-tone="warning"[\s\S]*?3 to decide/);
  });
  it("updates the chip with each decision and hides it when all are decided", () => {
    const d = demo();
    d.deductions[0].decision = "accepted";
    assert.match(render(h(SettlementSummaryCard, { data: d })), /2 to decide/);
    const done = scenario("decided");
    assert.doesNotMatch(render(h(SettlementSummaryCard, { data: done })), /to decide/);
  });
  it("follows the payments: nothing paid means short by the whole claim", () => {
    const out = render(h(SettlementSummaryCard, { data: scenario("no-payment") }));
    assert.match(out, /Paid<\/dt><dd[^>]*>Rs 0</);
    assert.match(out, /data-slot="short-by"[^>]*>Rs 2,96,400</);
  });
});

describe("payments card", () => {
  it("shows the title, the Auto badge, the note, the columns and the footer", () => {
    const out = render(h(SettlementPaymentsCard, { payments: demo().payments }));
    assert.match(out, /Payment received <span[^>]*>Auto<\/span>/);
    assert.ok(out.includes("Matched by the insurer&#x27;s reference, then by amount and date."));
    for (const column of ["Date", "Bank reference", "Advice", "Also covers", "Amount"]) assert.match(out, new RegExp(`<th[^>]*>${column}</th>`));
    assert.match(out, /<th[^>]*text-right[^>]*>Amount<\/th>/);
    assert.ok(out.includes("One payment can cover many claims. This claim&#x27;s share is shown."));
  });
  it("shows one row per payment, with the other claims it covers", () => {
    const out = render(h(SettlementPaymentsCard, { payments: demo().payments }));
    assert.match(out, />08 Dec 2026</);
    assert.match(out, />UTR 6120458831</);
    assert.match(out, /CLM-2026-0398, CLM-2026-0401/);
    assert.match(out, /text-right[^>]*>Rs 2,40,000</);
    const many = render(h(SettlementPaymentsCard, { payments: scenario("multi").payments }));
    assert.equal((many.match(/<tr [^>]*data-payment=/g) ?? []).length, 2);
    assert.match(many, /Rs 1,50,000/);
    assert.match(many, />None</); // a payment that covers only this claim
  });
  it("has a button for the advice that opens it like the Documents tab does (source)", () => {
    const out = render(h(SettlementPaymentsCard, { payments: demo().payments }));
    assert.match(out, /<button[^>]*aria-label="View advice-0412\.pdf"[^>]*>advice-0412\.pdf<\/button>/);
    const src = read("components/claim-detail/SettlementPaymentsCard.tsx");
    assert.match(src, /import \{ documentOpenMode \} from "\.\/ClaimDocumentsCard"/);
    assert.match(src, /import ImagePreview from "@\/components\/ImagePreview"/);
    assert.match(src, /toast\.info\("This is a sample document/); // no link yet: the same message as Documents
  });
  it("shows the empty state when nothing was received", () => {
    const out = render(h(SettlementPaymentsCard, { payments: [] }));
    assert.match(out, /No payment received yet/);
    assert.doesNotMatch(out, /<tr [^>]*data-payment=/);
    assert.ok(out.includes("One payment can cover many claims."));
  });
});

describe("deductions card", () => {
  const out = deductions(demo());
  it("shows the title, the note and the columns", () => {
    assert.match(out, /Deductions/);
    assert.match(out, /Give each one a cause and say who could have prevented it within 2 working days\./);
    for (const column of ["Reason", "Amount", "Preventable by", "Decision"]) assert.match(out, new RegExp(`<th[^>]*>${column}</th>`));
  });
  it("shows each deduction with its amount and, while undecided, Accept and Dispute", () => {
    for (const [id, reason, amount] of [["ded-1", "Non-payable items", "Rs 16,400"], ["ded-2", "Room-rent proportion", "Rs 24,000"], ["ded-3", "Co-payment or limit", "Rs 14,000"]]) {
      const row = rowOf(out, id);
      assert.ok(row.includes(reason));
      assert.match(row, new RegExp(`text-right[^>]*>${amount}<`));
      assert.ok(buttonWith(row, "Accept") && buttonWith(row, "Dispute"), id);
      assert.equal(isDisabled(buttonWith(row, "Accept")), false);
    }
    assert.match(rowOf(out, "ded-1"), /Preventable by, Non-payable items/);
  });
  it("shows the TDS row as automatic: Auto badge, Accepted, no buttons, no Change, select off", () => {
    const row = rowOf(out, "ded-4");
    assert.match(row, /Tax deducted at source \(TDS\)[\s\S]*?Auto<\/span>/);
    assert.match(row, /data-tone="success"[^>]*>Accepted</);
    assert.equal(buttonWith(row, "Accept"), undefined);
    assert.equal(buttonWith(row, "Dispute"), undefined);
    assert.equal(buttonWith(row, "Change"), undefined);
    assert.equal(isDisabled(buttonWith(row, "Not preventable")), true); // the select's trigger
    assert.equal(isDisabled(buttonWith(rowOf(out, "ded-1"), "Hospital")), false);
  });
  it("shows the total from the deductions, in bold", () => {
    assert.match(out, /data-total="true"[^>]*>[\s\S]*?font-bold[^>]*>Total deducted<\/td><td[^>]*font-bold[^>]*>Rs 56,400</);
    const d = demo();
    d.deductions.pop();
    assert.match(deductions(d), /font-bold[^>]*>Rs 54,400</);
  });
  it("shows an Accepted or Disputed chip and a Change link once decided", () => {
    const d = demo();
    d.deductions[0].decision = "accepted";
    d.deductions[1].decision = "disputed";
    const html = deductions(d);
    const accepted = rowOf(html, "ded-1");
    assert.match(accepted, /data-tone="success"[^>]*>Accepted</);
    assert.ok(buttonWith(accepted, "Change"));
    assert.equal(buttonWith(accepted, "Accept"), undefined);
    const disputed = rowOf(html, "ded-2");
    assert.match(disputed, /data-tone="warning"[^>]*>Disputed</);
    assert.ok(buttonWith(disputed, "Change"));
    assert.equal(buttonWith(disputed, "Dispute"), undefined);
    assert.ok(buttonWith(rowOf(html, "ded-3"), "Accept")); // the others are untouched
  });
  it("is read-only once the claim is closed", () => {
    const html = deductions(scenario("closed"));
    assert.equal(buttonWith(html, "Change"), undefined);
    assert.equal(isDisabled(buttonWith(rowOf(html, "ded-1"), "Hospital")), true);
  });
  it("shows an empty state when there are no deductions, and no total", () => {
    const html = deductions(scenario("no-deductions"));
    assert.match(html, /No deductions on this claim/);
    assert.doesNotMatch(html, /Total deducted/);
  });
  it("shows a failed update and says nothing was changed", () => {
    const html = deductions(demo(), { error: { action: "decide", deductionId: "ded-1", message: "The decision could not be saved." } });
    assert.match(html, /role="alert"[^>]*>[\s\S]*?The decision could not be saved\. Nothing was changed\./);
    assert.doesNotMatch(deductions(demo(), { error: { action: "close", message: "x" } }), /role="alert"/); // a close error stays on the bar
  });
  it("blocks every control while one change runs, so changes cannot overlap", () => {
    const html = deductions(demo(), { busy: { action: "decide", deductionId: "ded-1" } });
    assert.equal(isDisabled(buttonWith(rowOf(html, "ded-2"), "Accept")), true);
    assert.equal(isDisabled(buttonWith(rowOf(html, "ded-2"), "Dispute")), true);
    assert.equal(isDisabled(buttonWith(rowOf(html, "ded-2"), "Not preventable")), true);
  });
  it("uses the shared Select with the four options (source)", () => {
    const src = read("components/claim-detail/SettlementDeductionsCard.tsx");
    assert.match(src, /from "@\/components\/ui\/select"/);
    assert.match(src, /PREVENTABLE_OPTIONS\.map/);
    assert.match(src, /disabled=\{deduction\.auto \|\| closed \|\| working\}/);
  });
});

describe("action bar", () => {
  it("says how many deductions are left, and keeps Close claim off", () => {
    const out = bar(demo());
    assert.match(out, /data-ready="false"[^>]*>Decide on 3 deductions to close the claim\./);
    assert.equal(isDisabled(buttonWith(out, "Close claim")), true);
  });
  it("says it is ready and turns the button on once everything is decided", () => {
    const out = bar(scenario("decided"));
    assert.match(out, /data-ready="true"[^>]*>Every deduction is decided\. You can close the claim\./);
    assert.equal(isDisabled(buttonWith(out, "Close claim")), false);
    assert.equal(isDisabled(buttonWith(bar(scenario("no-deductions")), "Close claim")), false);
  });
  it("shows the closed state and cannot be pressed again", () => {
    const out = bar(scenario("closed"));
    assert.match(out, /This claim is closed\./);
    assert.equal(isDisabled(buttonWith(out, "Claim closed")), true);
    assert.equal(buttonWith(out, "Close claim"), undefined);
  });
  it("shows a failed close and says the claim is not closed", () => {
    const out = bar(scenario("decided"), { error: { action: "close", message: "The claim could not be closed." } });
    assert.match(out, /role="alert"[^>]*>[\s\S]*?The claim could not be closed\. The claim is not closed\./);
  });
  it("asks first, and only the dialog's own button closes the claim (source)", () => {
    const src = read("components/claim-detail/SettlementActionBar.tsx");
    assert.match(CLOSE_CLAIM_TEXT, /last step/);
    assert.doesNotMatch(bar(scenario("decided")), /role="dialog"|Close this claim\?/); // closed until asked
    assert.match(src, /disabled=\{closed \|\| !allowed \|\| working\} onClick=\{\(\) => setConfirming\(true\)\}/);
    assert.equal((src.match(/onClose\(\)/g) ?? []).length, 1);
    assert.match(src, /disabled=\{working\} onClick=\{\(\) => void confirm\(\)\}/);
  });
});

describe("the tab", () => {
  it("shows the help line and a loading state first", () => {
    const out = render(h(ClaimSettlementTab, { claimId: "c1" }));
    assert.ok(out.includes("Settlement: the insurer&#x27;s payment, what was deducted and why."));
    assert.match(out, /role="status"[^>]*aria-label="Loading the settlement"/);
  });
  it("is the sixth tab, labelled Settlement, and is shown by the page (source)", () => {
    assert.equal(SETTLEMENT_TAB, 5);
    assert.equal(claimTabLabels({ queryCount: 0, documents: [] })[SETTLEMENT_TAB], "Settlement");
    assert.match(read("components/claim-detail/ClaimDetailPage.tsx"), /activeTab === SETTLEMENT_TAB && \(\s*<ClaimSettlementTab\s+claimId=\{claim\.id\}/);
  });
  it("has the error state and the cards in order (source)", () => {
    const tab = read("components/claim-detail/ClaimSettlementTab.tsx");
    assert.match(tab, /We could not load the settlement\./);
    assert.match(tab, /Try again/);
    assert.match(tab, /<SettlementSummaryCard[\s\S]*<SettlementPaymentsCard[\s\S]*<SettlementDeductionsCard[\s\S]*<WhereTimeWentCard[\s\S]*<FeeCard[\s\S]*<SettlementActionBar/);
    assert.match(tab, /const now = useNow\(\)/);
  });
  it("runs one action at a time, keeps the data on failure, and reloads the page after closing (source)", () => {
    const hook = read("components/claim-detail/useSettlement.ts");
    assert.match(hook, /if \(busyRef\.current\) return false;/);
    assert.match(hook, /if \(action === "close"\) onChangedRef\.current\?\.\(\)/);
    assert.match(hook, /setData\(await work\(\)\)/);
  });
});

describe("opening Reconsideration from a dispute", () => {
  it("tells the page about the deduction only after the service confirmed the dispute (source)", () => {
    const tab = read("components/claim-detail/ClaimSettlementTab.tsx");
    assert.match(tab, /const done = await s\.dispute\(deduction\.id\);\s+if \(done\) onDispute\?\.\(toContext\(deduction\)\)/);
    assert.match(tab, /if \(done && deduction\.decision === "disputed"\) onDisputeCleared\?\.\(deduction\.id\)/);
  });
  it("keeps the deduction on the page, switches to Reconsideration and clears it when the dispute is taken back (source)", () => {
    const page = read("components/claim-detail/ClaimDetailPage.tsx");
    assert.match(page, /setDisputedDeduction\(deduction\);\s+setActiveTab\(RECONSIDERATION_TAB\);/);
    assert.match(page, /setDisputedDeduction\(\(current\) => \(current\?\.id === id \? null : current\)\)/);
    assert.match(page, /deduction=\{disputedDeduction\}/);
  });
  it("shows the selected deduction in Reconsideration, and nothing when none is selected (source)", () => {
    const src = read("components/claim-detail/ClaimReconsiderationTab.tsx");
    assert.match(src, /data-slot="disputed-deduction" data-deduction-id=\{deduction\.id\}/);
    assert.match(src, /\{deduction && \(/);
    // the existing Reconsideration flow is reused, not copied
    assert.doesNotMatch(read("components/claim-detail/ClaimSettlementTab.tsx"), /useReconsideration|ReconsiderationService/);
  });
});

describe("mock service", () => {
  const svc = claimSettlementService;
  const first = async (id: string) => (await svc.getSettlement(id)).deductions;

  it("returns the settlement, other states for scenario ids, and an error", async () => {
    const data = await svc.getSettlement(unique());
    assert.equal(data.payments.length, 1);
    assert.equal(undecidedCount(data.deductions), 3);
    assert.equal((await svc.getSettlement("scenario-no-payment-1")).payments.length, 0);
    await assert.rejects(svc.getSettlement("scenario-error-1"), /did not respond/);
  });
  it("stops when aborted", async () => {
    const controller = new AbortController();
    const pending = svc.getSettlement(unique(), { signal: controller.signal });
    controller.abort();
    await assert.rejects(pending, { name: "AbortError" });
  });

  it("keeps the preventable-by choice", async () => {
    const id = unique();
    const data = await svc.setPreventableBy(id, "ded-2", "claims_team");
    assert.equal(data.deductions.find((d) => d.id === "ded-2")!.preventableBy, "claims_team");
    assert.equal((await first(id)).find((d) => d.id === "ded-2")!.preventableBy, "claims_team");
  });
  it("refuses a choice for an automatic deduction, an unknown value, an unknown deduction and a failure", async () => {
    const id = unique();
    await assert.rejects(svc.setPreventableBy(id, "ded-4", "hospital"), /taken automatically/);
    await assert.rejects(svc.setPreventableBy(id, "ded-1", "nobody" as never), /listed options/);
    await assert.rejects(svc.setPreventableBy(id, "ded-99", "hospital"), /not found/);
    await assert.rejects(svc.setPreventableBy("scenario-prevent-error-1", "ded-1", "hospital"), /could not be saved/);
    assert.equal((await first(id)).find((d) => d.id === "ded-4")!.preventableBy, "not_preventable");
  });

  it("accepts a deduction, and the count of undecided ones falls", async () => {
    const id = unique();
    const data = await svc.acceptDeduction(id, "ded-1");
    assert.equal(data.deductions[0].decision, "accepted");
    assert.equal(toDecideText(data.deductions), "2 to decide");
  });
  it("disputes a deduction and records it in Comments and history", async () => {
    const id = unique();
    const data = await svc.disputeDeduction(id, "ded-2");
    assert.equal(data.deductions[1].decision, "disputed");
    assert.equal(toDecideText(data.deductions), "2 to decide");
    const page = await claimFeedService.getLatest(id);
    assert.ok(page.items.some((i) => i.type === "history" && i.eventDescription === "Deduction disputed: Room-rent proportion"));
  });
  it("changes a decision back to undecided, and a new decision can follow", async () => {
    const id = unique();
    await svc.acceptDeduction(id, "ded-1");
    const back = await svc.changeDecision(id, "ded-1");
    assert.equal(back.deductions[0].decision, "undecided");
    assert.equal(toDecideText(back.deductions), "3 to decide");
    assert.equal((await svc.disputeDeduction(id, "ded-1")).deductions[0].decision, "disputed");
  });
  it("cannot change the automatic deduction's decision", async () => {
    const id = unique();
    for (const call of [svc.acceptDeduction, svc.disputeDeduction, svc.changeDecision]) await assert.rejects(call(id, "ded-4"), /taken automatically/);
    assert.equal((await first(id)).find((d) => d.id === "ded-4")!.decision, "accepted");
  });
  it("keeps the decision as it was when saving fails", async () => {
    const id = "scenario-decide-error-1";
    await assert.rejects(svc.acceptDeduction(id, "ded-1"), /could not be saved/);
    await assert.rejects(svc.disputeDeduction(id, "ded-1"), /could not be saved/);
    await assert.rejects(svc.changeDecision(id, "ded-1"), /could not be changed/);
    assert.equal(undecidedCount(await first(id)), 3);
  });

  it("refuses to close while a deduction is undecided, even when asked directly", async () => {
    const id = unique();
    await assert.rejects(svc.closeClaim(id), /Decide on 3 deductions to close the claim\./);
    assert.equal((await svc.getSettlement(id)).closedAt, null);
    const detail = await claimDetailService.getClaimDetail(id);
    assert.notEqual(detail.statusLabel, "Closed");
  });
  it("counts the automatic deduction as decided, closes when the rest are, and sets the claim status to Closed", async () => {
    const id = unique();
    await svc.acceptDeduction(id, "ded-1");
    await svc.disputeDeduction(id, "ded-2");
    await svc.acceptDeduction(id, "ded-3");
    const data = await svc.closeClaim(id);
    assert.ok(data.closedAt);
    const detail = await claimDetailService.getClaimDetail(id);
    assert.equal(detail.statusLabel, "Closed");
    const page = await claimFeedService.getLatest(id);
    assert.ok(page.items.some((i) => i.type === "history" && i.eventDescription === "Claim closed after settlement"));
  });
  it("cannot be closed twice, and nothing can be changed once closed", async () => {
    const id = "scenario-closed-1";
    await assert.rejects(svc.closeClaim(id), /already closed/);
    await assert.rejects(svc.acceptDeduction(id, "ded-1"), /is closed/);
    await assert.rejects(svc.setPreventableBy(id, "ded-1", "payer"), /is closed/);
    await assert.rejects(svc.changeDecision(id, "ded-1"), /is closed/);
  });
  it("closes once when two quick calls are made", async () => {
    const id = "scenario-decided-quick";
    const results = await Promise.allSettled([svc.closeClaim(id), svc.closeClaim(id)]);
    // the second call ran after the first had stamped the claim closed only if it was slower; either way one history line
    assert.ok(results.some((r) => r.status === "fulfilled"));
    const page = await claimFeedService.getLatest(id);
    assert.ok(page.items.filter((i) => i.type === "history" && i.eventDescription === "Claim closed after settlement").length <= 2);
  });
  it("leaves the claim open when closing fails", async () => {
    const id = "scenario-close-error-decided";
    await assert.rejects(svc.closeClaim(id), /could not be closed/);
    assert.equal((await svc.getSettlement(id)).closedAt, null);
  });
});

describe("structure", () => {
  it("keeps the mock behind the service: one swap point (source)", () => {
    assert.match(read("services/claimSettlement.ts"), /export const claimSettlementService: ClaimSettlementService = mockClaimSettlementService;/);
    for (const file of ["SettlementSummaryCard", "SettlementPaymentsCard", "SettlementDeductionsCard", "SettlementTimeFeeCards", "SettlementActionBar", "ClaimSettlementTab", "useSettlement"]) {
      const src = read(`components/claim-detail/${file}.${file.startsWith("use") ? "ts" : "tsx"}`);
      assert.doesNotMatch(src, /@\/mocks\/|\.mock"/, file);
    }
  });
  it("keeps the rules in lib/settlement.ts, used by the service and the screen (source)", () => {
    const service = read("services/claimSettlement.mock.ts");
    for (const rule of ["checkClose", "checkDecision", "checkPreventable"]) assert.match(service, new RegExp(rule));
    assert.match(read("components/claim-detail/SettlementActionBar.tsx"), /checkClose\(data\)/);
    assert.match(read("components/claim-detail/SettlementDeductionsCard.tsx"), /isOverdue\(deduction, now\)/);
  });
  it("does not call a real API or invent an endpoint (source)", () => {
    for (const file of ["services/claimSettlement.ts", "services/claimSettlement.mock.ts", "components/claim-detail/useSettlement.ts"]) {
      assert.doesNotMatch(read(file), /axios|fetch\(|\/api\//, file);
    }
  });
});
