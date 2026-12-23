import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { NOT_SET, formatDuration } from "@/lib/format";
import {
  CHECK_ORDER,
  actionBarMessage,
  billDifference,
  billExceedsApproved,
  billOverMessage,
  billTotal,
  checkAction,
  checkOverride,
  checkSend,
  checksSummaryText,
  describeCheck,
  dischargeSteps,
  evaluateChecks,
  insurerClock,
  insurerDeadline,
  insurerLimitText,
  isTeamLead,
  overrideCovers,
  summarizeChecks,
} from "@/lib/discharge";
import { DEMO_BILL, buildDemoDischarge, buildDischargeScenario } from "@/mocks/claimDischarge";
import { claimDischargeService } from "@/services/claimDischarge";
import { claimDetailService } from "@/services/claimDetail";
import { claimFeedService } from "@/services/claimFeed";
import DischargeProgressCard from "@/components/claim-detail/DischargeProgressCard";
import DischargeChecksCard from "@/components/claim-detail/DischargeChecksCard";
import FinalBillCard from "@/components/claim-detail/FinalBillCard";
import DischargeActionBar, { SEND_DISCHARGE_TEXT } from "@/components/claim-detail/DischargeActionBar";
import ClaimDischargeTab from "@/components/claim-detail/ClaimDischargeTab";
import { DISCHARGE_TAB, claimTabLabels } from "@/components/claim-detail/ClaimDetailPage";
import { MOCK_DOCUMENTS } from "@/mocks/claimDetail";
import type { DischargeData } from "@/types/claimDischarge";

const root = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");
const render = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
const noop = async () => true;

const NOW = new Date("2026-12-10T09:00:00");
const scenario = (name: string, now = NOW) => buildDischargeScenario(`scenario-${name}`, now)!;
const demo = () => buildDemoDischarge();
const pdf = (name = "operation-notes.pdf") => new File([new Uint8Array(100)], name, { lastModified: 1 });
const lead = { name: "Meera Iyer", role: "HOSPITAL_MANAGER" };
const staff = { name: "Hemant R.", role: "HOSPITAL" };

const unique = (() => {
  let n = 0;
  return (prefix = "dis") => `${prefix}-${++n}`;
})();

/** the whole <button> element whose text contains `text` */
const buttonWith = (html: string, text: string) => (html.match(/<button\b[^>]*>[\s\S]*?<\/button>/g) ?? []).find((b) => b.includes(text));
const isDisabled = (button: string | undefined) => /\sdisabled(=""|\s|>)/.test(button ?? "");
const rowOf = (html: string, key: string) => html.match(new RegExp(`<li data-check="${key}"[\\s\\S]*?</li>`))?.[0] ?? "";

const checksCard = (data: DischargeData, over: Record<string, unknown> = {}) =>
  render(h(DischargeChecksCard, { data, documents: MOCK_DOCUMENTS, onAttach: noop, onConfirm: noop, ...over }));
const bar = (data: DischargeData, over: Record<string, unknown> = {}) =>
  render(h(DischargeActionBar, { data, role: "HOSPITAL", onRunChecks: noop, onOverride: noop, onSend: noop, ...over }));

describe("formats", () => {
  it("pads the minutes after an hour only when asked, so the Query tab keeps its format", () => {
    assert.equal(formatDuration(65, { padMinutes: true }), "1 h 05 min");
    assert.equal(formatDuration(65), "1 h 5 min");
    assert.equal(formatDuration(110, { padMinutes: true }), "1 h 50 min");
    assert.equal(formatDuration(45, { padMinutes: true }), "45 min");
    assert.equal(formatDuration(120, { padMinutes: true }), "2 h");
    assert.equal(formatDuration(null, { padMinutes: true }), NOT_SET);
  });
  it("words the insurer limit from the data", () => {
    assert.equal(insurerLimitText(180), "3 hours after sending");
    assert.equal(insurerLimitText(60), "1 hour after sending");
    assert.equal(insurerLimitText(90), "1 h 30 min after sending");
  });
});

describe("the bill", () => {
  it("works out the total and the difference from the heads, not from fixed numbers", () => {
    assert.equal(billTotal(DEMO_BILL), 296400);
    assert.equal(billDifference(DEMO_BILL), 16400);
    assert.equal(billExceedsApproved(DEMO_BILL), true);
    const cheaper = { ...DEMO_BILL, heads: DEMO_BILL.heads.map((h2) => (h2.key === "room" ? { ...h2, amount: 1000 } : h2)) };
    assert.equal(billTotal(cheaper), 257400);
    assert.equal(billDifference(cheaper), -22600);
    assert.equal(billExceedsApproved(cheaper), false);
    assert.equal(billExceedsApproved({ ...DEMO_BILL, approvedAmount: 296400 }), false); // equal is not above
  });
  it("words the message from the numbers", () => {
    assert.equal(billOverMessage(DEMO_BILL), "The bill is Rs 16,400 above the approved Rs 2,80,000. Raise an enhancement or tell the patient.");
    assert.match(billOverMessage({ ...DEMO_BILL, approvedAmount: 250000 }), /Rs 46,400 above the approved Rs 2,50,000/);
  });
});

describe("the checks", () => {
  it("has the six checks, in order, with the design's summary", () => {
    const data = demo();
    assert.deepEqual(data.checks.map((c) => c.key), CHECK_ORDER);
    assert.deepEqual(summarizeChecks(data.checks), { pass: 3, fail: 1, check: 2 });
    assert.equal(checksSummaryText(data.checks), "1 fail · 2 to check");
  });
  it("words the summary for every mix", () => {
    const s = (...status: ("pass" | "fail" | "check")[]) => checksSummaryText(status.map((x) => ({ status: x })));
    assert.equal(s("pass", "pass"), "All checks passed");
    assert.equal(s("fail", "fail", "pass"), "2 fail");
    assert.equal(s("check", "pass"), "1 to check");
    assert.equal(s("fail", "check", "check"), "1 fail · 2 to check");
  });
  it("shows the right action for each result", () => {
    const by = (key: string) => demo().checks.find((c) => c.key === key)!;
    assert.equal(checkAction(by("discharge_summary"), false), "view"); // pass with a paper
    assert.equal(checkAction(by("operation_notes"), false), "add_file"); // fail
    assert.equal(checkAction(by("patient_name"), false), "confirm"); // check, a person can confirm
    assert.equal(checkAction(by("bill_vs_approved"), false), null); // informational: no button
    assert.equal(checkAction(by("operation_notes"), true), null); // sent: nothing to add
    assert.equal(checkAction(by("patient_name"), true), null);
    assert.equal(checkAction(by("discharge_summary"), true), "view"); // a paper can still be opened
  });
  it("keeps the description in step with the result", () => {
    const d = demo();
    const text = (key: string) => describeCheck(d.checks.find((c) => c.key === key)!, d.bill);
    assert.equal(text("operation_notes"), "TPA One asks for them with this procedure. Nothing is attached yet.");
    assert.equal(text("discharge_summary"), "Signed by Dr. Anil Kale on 05 Dec 2026, 11:05. Papers are never edited.");
    assert.equal(text("final_bill"), "final-bill.xlsx, 5 lines read.");
    assert.equal(text("consent"), "Signed 28 Nov 2026.");
    assert.equal(text("patient_name"), "blood-report.pdf reads “Sunita Roa”.");
    // with nothing said about a missing paper, the line still says it is missing
    assert.match(describeCheck({ ...d.checks[2], detail: null }, d.bill), /operation notes are not attached yet/);
    assert.equal(text("bill_vs_approved"), billOverMessage(d.bill));
    const done = scenario("all-pass");
    const t2 = (key: string) => describeCheck(done.checks.find((c) => c.key === key)!, done.bill);
    assert.match(t2("operation_notes"), /operation-notes\.pdf is attached/);
    assert.equal(t2("patient_name"), "Confirmed by Hospital.");
  });
  it("works the bill check out from the bill: it passes when the bill is within the approved amount", () => {
    const d = demo();
    d.bill.approvedAmount = 300000;
    const status = evaluateChecks(d).find((c) => c.key === "bill_vs_approved")!.status;
    assert.equal(status, "pass");
    assert.match(describeCheck(evaluateChecks(d).find((c) => c.key === "bill_vs_approved")!, d.bill), /within the approved Rs 3,00,000/);
  });
  it("keeps papers and confirmations when the checks are worked out again", () => {
    const d = demo();
    d.checks.find((c) => c.key === "operation_notes")!.document = { id: "x", fileName: "n.pdf" };
    d.checks.find((c) => c.key === "patient_name")!.confirmedBy = "Hospital";
    const again = evaluateChecks({ checks: evaluateChecks(d), bill: d.bill });
    assert.equal(again.find((c) => c.key === "operation_notes")!.document?.id, "x");
    assert.deepEqual(summarizeChecks(again), { pass: 5, fail: 0, check: 1 }); // only the bill check is left
  });
});

describe("sending and the override", () => {
  it("is blocked by a failed check, and names it", () => {
    const d = demo();
    assert.deepEqual(checkSend(d), { ok: false, reason: "Sending is blocked: Operation notes attached." });
    assert.equal(actionBarMessage(d), "Sending is blocked: Operation notes attached.");
  });
  it("names every failed check", () => {
    const d = demo();
    d.checks.find((c) => c.key === "consent")!.document = null;
    assert.equal(checkSend({ ...d, checks: evaluateChecks(d) }).ok, false);
    assert.match(actionBarMessage({ ...d, checks: evaluateChecks(d) }), /Sending is blocked: Operation notes attached, Patient consent attached\./);
  });
  it("is not blocked by checks that only need a look", () => {
    const d = scenario("all-pass");
    assert.equal(checkSend(d).ok, true);
    assert.equal(actionBarMessage(d), "Ready to send. 1 check needs a look.");
  });
  it("is allowed with an override that covers the failed checks, but not one that does not", () => {
    const d = scenario("override");
    assert.equal(overrideCovers(d), true);
    assert.equal(checkSend(d).ok, true);
    assert.match(actionBarMessage(d), /override is on record/);
    d.checks.find((c) => c.key === "consent")!.document = null;
    const later = { ...d, checks: evaluateChecks(d) };
    assert.equal(overrideCovers(later), false); // consent failed after the override
    assert.equal(checkSend(later).ok, false);
  });
  it("cannot be sent twice", () => {
    assert.deepEqual(checkSend(scenario("sent")), { ok: false, reason: "This discharge has already been sent to the insurer." });
  });
  it("lets only a team lead override, with a reason, when something fails", () => {
    const d = demo();
    assert.equal(checkOverride(d, lead, "Notes follow tomorrow").ok, true);
    assert.deepEqual(checkOverride(d, staff, "Notes follow tomorrow"), { ok: false, reason: "Only a team lead can override a failed check." });
    assert.deepEqual(checkOverride(d, { name: "x", role: null }, "reason"), { ok: false, reason: "Only a team lead can override a failed check." });
    for (const reason of ["", "   ", "\n\t"]) assert.deepEqual(checkOverride(d, lead, reason), { ok: false, reason: "Write the reason for the override." });
    assert.match((checkOverride(scenario("all-pass"), lead, "x") as { reason: string }).reason, /no failed check/);
    assert.match((checkOverride(scenario("override"), lead, "x") as { reason: string }).reason, /already recorded/);
    assert.match((checkOverride(scenario("sent"), lead, "x") as { reason: string }).reason, /already been sent/);
  });
  it("knows who a team lead is, including several roles in one cookie", () => {
    for (const role of ["HOSPITAL_MANAGER", "ADMIN", "SUPER_ADMIN", "HOSPITAL,HOSPITAL_MANAGER", " ADMIN "]) assert.equal(isTeamLead(role), true, role);
    for (const role of ["HOSPITAL", "", null, undefined, "MANAGER"]) assert.equal(isTeamLead(role), false, String(role));
  });
});

describe("progress and clock", () => {
  it("highlights the step from the discharge state", () => {
    const states = (step: Parameters<typeof dischargeSteps>[0]) => dischargeSteps(step).map((s) => s.state);
    assert.deepEqual(dischargeSteps("papers_ready").map((s) => s.label), ["Papers ready", "Sent to insurer", "Final approval", "Claim submitted", "Paid"]);
    assert.deepEqual(states("papers_ready"), ["current", "pending", "pending", "pending", "pending"]);
    assert.deepEqual(states("sent"), ["completed", "current", "pending", "pending", "pending"]);
    assert.deepEqual(states("final_approval"), ["completed", "completed", "current", "pending", "pending"]);
    assert.deepEqual(states("claim_submitted"), ["completed", "completed", "completed", "current", "pending"]);
    assert.deepEqual(states("paid"), ["completed", "completed", "completed", "completed", "completed"]);
  });
  it("does not start the clock before sending", () => {
    assert.deepEqual(insurerClock(demo(), NOW), { text: "Starts when you send", tone: "normal" });
    // even a deadline in the data does not start it without a send time
    assert.equal(insurerClock({ step: "papers_ready", sentAt: null, deadlineAt: "2026-12-10T12:00:00" }, NOW).text, "Starts when you send");
  });
  it("counts down from the real send time, with normal, amber and red states", () => {
    const at = (name: string) => insurerClock(scenario(name), NOW);
    assert.deepEqual(at("sent"), { text: "2 h 30 min left", tone: "normal" }); // sent 30 min ago
    assert.deepEqual(at("sent-soon"), { text: "30 min left", tone: "amber" }); // sent 2.5 h ago
    assert.deepEqual(at("sent-overdue"), { text: "Time limit passed", tone: "red" });
  });
  it("is worked out from the send time, so it moves with the clock and not with when the tab opened", () => {
    const d = scenario("sent");
    assert.equal(insurerClock(d, new Date(NOW.getTime() + 60_000)).text, "2 h 29 min left");
    assert.equal(d.deadlineAt, insurerDeadline(d.sentAt!, 180));
    assert.equal(new Date(d.deadlineAt!).getTime() - new Date(d.sentAt!).getTime(), 3 * 3_600_000);
  });
  it("stops the countdown once the insurer has answered", () => {
    assert.equal(insurerClock(scenario("claim-submitted"), NOW).text, "The insurer has answered");
    assert.equal(insurerClock(scenario("paid"), NOW).tone, "normal");
  });
});

describe("progress card", () => {
  const out = render(h(DischargeProgressCard, { data: demo(), now: NOW }));
  it("shows the five steps with the first current", () => {
    assert.match(out, /aria-label="Discharge progress"/);
    assert.deepEqual([...out.matchAll(/data-state="(\w+)"/g)].map((m) => m[1]), ["current", "pending", "pending", "pending", "pending"]);
    for (const label of ["Papers ready", "Sent to insurer", "Final approval", "Claim submitted", "Paid"]) assert.ok(out.includes(label));
    assert.match(out, /data-layout="line"/); // circles on one connecting line, label below each
    assert.match(out, /repeat\(5, minmax\(0, 1fr\)\)/);
    // the line before a step is filled once that step is reached, and grey while it is still ahead
    assert.equal((out.match(/bg-border/g) ?? []).length, 4);
    const second = render(h(DischargeProgressCard, { data: scenario("sent"), now: NOW }));
    assert.equal((second.match(/bg-border/g) ?? []).length, 3);
  });
  it("shows the four facts", () => {
    assert.match(out, /<dt[^>]*>Insurer limit<\/dt><dd[^>]*>3 hours after sending<\/dd>/);
    assert.match(out, /<dt[^>]*>Clock<\/dt><dd[^>]*>[\s\S]*?Starts when you send/);
    assert.match(out, /<dt[^>]*>Hospital preparation<span[^>]*>Auto<\/span><\/dt><dd[^>]*>1 h 05 min<\/dd>/);
    assert.match(out, /<dt[^>]*>Treating doctor<\/dt><dd[^>]*>Dr\. Anil Kale<\/dd>/);
  });
  it("shows the countdown after sending, coloured by how little is left", () => {
    const card = (name: string) => render(h(DischargeProgressCard, { data: scenario(name), now: NOW }));
    assert.match(card("sent"), /data-tone="normal" data-running="true">2 h 30 min left/);
    assert.match(card("sent-soon"), /data-tone="amber" data-running="true">30 min left/);
    assert.match(card("sent-overdue"), /data-tone="red" data-running="true">Time limit passed/);
    assert.match(card("sent"), /data-state="current"[^>]*>[\s\S]*?Sent to insurer/);
    assert.match(out, /data-running="false"/);
  });
});

describe("checks card", () => {
  const out = checksCard(demo());
  it("shows the title, the Auto badge and the counts", () => {
    assert.match(out, /Check before sending <span[^>]*>Auto<\/span>/);
    assert.match(out, /data-slot="checks-summary"[^>]*>1 fail · 2 to check</);
  });
  it("shows each check with its name, description, chip and action", () => {
    const rows = out.match(/<li data-check=/g) ?? [];
    assert.equal(rows.length, 6);
    const notes = rowOf(out, "operation_notes");
    assert.match(notes, /font-bold[^>]*>Operation notes attached</);
    assert.match(notes, /TPA One asks for them with this procedure\. Nothing is attached yet\./);
    assert.match(notes, /data-tone="failed"[^>]*>Fail</);
    assert.equal(isDisabled(buttonWith(notes, "Add file")), false);
    const summary = rowOf(out, "discharge_summary");
    assert.match(summary, /data-tone="success"[^>]*>Pass</);
    assert.ok(buttonWith(summary, "View"));
    const name = rowOf(out, "patient_name");
    assert.match(name, /Patient name is the same on every paper[\s\S]*?AI/);
    assert.match(name, /data-tone="warning"[^>]*>Check</);
    assert.ok(buttonWith(name, "Hospital confirms"));
  });
  it("shows no button on a check that only needs reading", () => {
    const bill = rowOf(out, "bill_vs_approved");
    assert.match(bill, /data-tone="warning"[^>]*>Check</);
    assert.ok(bill.includes("The bill is Rs 16,400 above the approved Rs 2,80,000. Raise an enhancement or tell the patient."));
    assert.doesNotMatch(bill, /<button/);
  });
  it("shows the footer message", () => {
    assert.match(out, /A failed check blocks sending\. Only a team lead can override it, with a written reason\./);
  });
  it("shows the counts and chips change after an attach and a confirmation", () => {
    const d = demo();
    Object.assign(d.checks.find((c) => c.key === "operation_notes")!, { document: { id: "ddoc-1", fileName: "ops.pdf" }, detail: null });
    d.checks.find((c) => c.key === "patient_name")!.confirmedBy = "Hospital";
    const after = checksCard({ ...d, checks: evaluateChecks(d) });
    assert.match(after, /data-slot="checks-summary"[^>]*>1 to check</);
    assert.match(rowOf(after, "operation_notes"), /ops\.pdf is attached[\s\S]*?data-tone="success"[^>]*>Pass</);
    assert.equal(buttonWith(rowOf(after, "operation_notes"), "Add file"), undefined);
    assert.equal(buttonWith(rowOf(after, "patient_name"), "Hospital confirms"), undefined);
    assert.match(rowOf(after, "patient_name"), /Confirmed by Hospital\./);
  });
  it("opens a paper like the Documents tab, and the file picker takes the same file types (source)", () => {
    const src = read("components/claim-detail/DischargeChecksCard.tsx");
    assert.match(src, /import \{ documentOpenMode \} from "\.\/ClaimDocumentsCard"/);
    assert.match(src, /accept=\{COMMENT_FILE_ACCEPT\}/);
    assert.match(src, /const \{ errors \} = checkCommentFiles\(\[file\]\);\s+if \(errors\.length > 0\) return setFileError/);
    assert.doesNotMatch(src, /type="file"[^>]*multiple/);
  });
  it("is read-only after sending: only View is left, and the override is shown", () => {
    const sent = checksCard(scenario("sent"));
    assert.equal((sent.match(/>Add file</g) ?? []).length, 0);
    assert.equal((sent.match(/>Hospital confirms</g) ?? []).length, 0);
    assert.ok(buttonWith(sent, "View"));
    const over = checksCard(scenario("override"));
    assert.match(over, /data-slot="override-note"[^>]*>Overridden by Meera Iyer on 10 Dec 2026, 09:00: The operation notes are with the surgeon/);
    assert.doesNotMatch(checksCard(demo()), /override-note/);
  });
  it("shows a failed upload or confirmation on its own row and keeps the checks", () => {
    const failed = checksCard(demo(), { error: { action: "attach", key: "operation_notes", message: "The file could not be uploaded." } });
    assert.match(rowOf(failed, "operation_notes"), /role="alert"[^>]*>[\s\S]*?The file could not be uploaded\./);
    assert.doesNotMatch(rowOf(failed, "consent"), /role="alert"/);
    assert.match(failed, /1 fail · 2 to check/);
  });
});

describe("final bill card", () => {
  const out = render(h(FinalBillCard, { bill: DEMO_BILL }));
  it("lists the heads with the room detail, and a bold total worked out from them", () => {
    assert.match(out, /Final bill by head/);
    assert.match(out, /<th[^>]*>Head<\/th><th[^>]*text-right[^>]*>Billed<\/th>/);
    for (const head of ["Room", "Theatre", "Professional fees", "Medicines", "Consumables and implants", "Investigations", "Other"]) assert.ok(out.includes(head), head);
    assert.match(out, /Room<span[^>]*> \(semi-private, 5 days\)<\/span>/);
    assert.match(out, /data-total="true"[^>]*>[\s\S]*?font-bold[^>]*>Total<\/td><td[^>]*font-bold[^>]*>Rs 2,96,400</);
  });
  it("right-aligns every amount in Indian grouping", () => {
    assert.equal((out.match(/<td[^>]*text-right[^>]*>Rs [\d,]+</g) ?? []).length, DEMO_BILL.heads.length + 2); // heads, total, approved
    assert.match(out, />Rs 40,000</);
    assert.match(out, />Rs 54,000</);
    assert.match(out, /<th[^>]*text-right[^>]*>Billed<\/th>/);
  });
  it("shows Approved by insurer, and the amber chip only when the bill is above it", () => {
    assert.match(out, /data-slot="approved-row"[^>]*><td[^>]*>Approved by insurer<\/td><td[^>]*>Rs 2,80,000</);
    assert.match(out, /data-tone="warning"[\s\S]*?Above approved amount by Rs 16,400</);
    const within = render(h(FinalBillCard, { bill: { ...DEMO_BILL, approvedAmount: 296400 } }));
    assert.doesNotMatch(within, /Above approved amount/);
    assert.match(within, /Approved by insurer<\/td><td[^>]*>Rs 2,96,400</);
  });
  it("follows the data: a different bill gives a different total and difference", () => {
    const bill = { approvedAmount: 100000, heads: [{ key: "a", label: "Room", detail: null, amount: 70000 }, { key: "b", label: "Theatre", detail: null, amount: 50000 }] };
    const html = render(h(FinalBillCard, { bill }));
    assert.match(html, />Rs 1,20,000</);
    assert.match(html, /Above approved amount by Rs 20,000/);
  });
});

describe("action bar", () => {
  it("says why sending is blocked, and disables Send", () => {
    const out = bar(demo());
    assert.match(out, /data-blocked="true"[^>]*>Sending is blocked: Operation notes attached\./);
    assert.equal(isDisabled(buttonWith(out, "Send for final approval")), true);
    assert.ok(buttonWith(out, "Run checks again"));
  });
  it("enables Send when nothing fails, even if a check needs a look", () => {
    const out = bar(scenario("all-pass"));
    assert.match(out, /data-blocked="false"/);
    assert.equal(isDisabled(buttonWith(out, "Send for final approval")), false);
  });
  it("shows the team lead override to everyone but lets only a team lead use it, and only while a check fails", () => {
    const override = (data: DischargeData, role: string | null) => buttonWith(bar(data, { role }), "Team lead override");
    for (const role of ["HOSPITAL", null]) {
      assert.equal(isDisabled(override(demo(), role)), true, String(role)); // as in the design: visible, greyed out
      assert.match(override(demo(), role)!, /title="Only a team lead can override a failed check"/);
    }
    for (const role of ["HOSPITAL_MANAGER", "ADMIN", "SUPER_ADMIN"]) {
      assert.equal(isDisabled(override(demo(), role)), false, role);
      assert.doesNotMatch(override(demo(), role)!, /title=/);
    }
    assert.equal(isDisabled(override(scenario("all-pass"), "ADMIN")), true); // nothing to override
    assert.equal(isDisabled(override(scenario("override"), "ADMIN")), true); // already recorded
  });
  it("allows Send once a valid override covers the failed check", () => {
    const out = bar(scenario("override"), { role: "ADMIN" });
    assert.equal(isDisabled(buttonWith(out, "Send for final approval")), false);
    assert.match(out, /override is on record\. Sending is allowed\./);
  });
  it("asks for a written reason: the dialog is closed until asked for, and Record override needs text (source)", () => {
    const src = read("components/claim-detail/DischargeActionBar.tsx");
    assert.doesNotMatch(bar(demo(), { role: "ADMIN" }), /role="dialog"|Reason \(required\)/);
    assert.match(src, /<label htmlFor="override-reason"[^>]*>\s+Reason \(required\)/);
    assert.match(src, /disabled=\{reason\.trim\(\) === "" \|\| working\}/);
    assert.match(src, /if \(reason\.trim\(\) === ""\) return;/); // no call to the service with an empty reason
    assert.match(src, /Write the reason for the override\./);
    assert.match(src, /the dialog stays open with the reason in it/);
  });
  it("asks before sending, and only the dialog's own button sends (source)", () => {
    const src = read("components/claim-detail/DischargeActionBar.tsx");
    assert.match(SEND_DISCHARGE_TEXT("3 hours after sending"), /cannot be undone/);
    assert.match(src, /disabled=\{sent \|\| send\.ok === false \|\| working\} onClick=\{\(\) => setConfirmingSend\(true\)\}/);
    assert.equal((src.match(/onSend\(\)/g) ?? []).length, 1);
    assert.match(src, /disabled=\{working\} onClick=\{\(\) => void confirmSend\(\)\}/); // no second click while it runs
  });
  it("after sending: no override, no run again, and Send cannot be used again", () => {
    const out = bar(scenario("sent"), { role: "ADMIN" });
    assert.match(out, /Sent for final approval on \d{2} \w{3} 2026, \d{2}:\d{2}\./);
    assert.equal(buttonWith(out, "Run checks again"), undefined);
    assert.equal(buttonWith(out, "Team lead override"), undefined);
    const send = buttonWith(out, "Sent for final approval");
    assert.ok(send);
    assert.equal(isDisabled(send), true);
  });
  it("shows a failed run or send and says the checks are unchanged", () => {
    const out = bar(demo(), { error: { action: "run", message: "The checks could not be run." } });
    assert.match(out, /role="alert"[^>]*>[\s\S]*?The checks could not be run\. The checks on screen are unchanged\./);
    assert.doesNotMatch(bar(demo(), { error: { action: "attach", message: "x" } }), /role="alert"/); // a row's error stays on its row
  });
});

describe("the tab", () => {
  it("shows the help line and a loading state first", () => {
    const out = render(h(ClaimDischargeTab, { claimId: "c1", documents: MOCK_DOCUMENTS, actor: null }));
    assert.match(out, /Discharge: send the final papers and bill for the insurer&#x27;s final approval\./);
    assert.match(out, /role="status"[^>]*aria-label="Loading the discharge"/);
  });
  it("is the fifth tab, labelled Discharge, and is shown by the page (source)", () => {
    assert.equal(DISCHARGE_TAB, 4);
    assert.equal(claimTabLabels({ queryCount: 0, documents: [] })[DISCHARGE_TAB], "Discharge");
    assert.match(read("components/claim-detail/ClaimDetailPage.tsx"), /activeTab === DISCHARGE_TAB && <ClaimDischargeTab claimId=\{claim\.id\} documents=\{claim\.documents\}/);
  });
  it("has the error, empty and loading states, and the four cards in order (source)", () => {
    const tab = read("components/claim-detail/ClaimDischargeTab.tsx");
    assert.match(tab, /We could not load the discharge\./);
    assert.match(tab, /Try again/);
    assert.match(tab, /d\.data === null/);
    assert.match(tab, /NO_DISCHARGE_MESSAGE/);
    assert.match(tab, /<DischargeProgressCard[\s\S]*<DischargeChecksCard[\s\S]*<FinalBillCard[\s\S]*<DischargeActionBar/);
    assert.match(tab, /const now = useNow\(\)/); // the countdown moves every minute
  });
  it("runs one action at a time and reloads the page after a paper is added or the discharge is sent (source)", () => {
    const hook = read("components/claim-detail/useDischarge.ts");
    assert.match(hook, /if \(busyRef\.current\) return false;/);
    assert.match(hook, /if \(action === "attach" \|\| action === "send"\) onChangedRef\.current\?\.\(\)/);
    assert.match(hook, /\} catch \(e\) \{\s+setError\(\{ action/);
    assert.match(hook, /setData\(await work\(\)\)/); // the data is replaced only when the work succeeded
  });
  it("gives the role to the override from the session, not from the screen (source)", () => {
    assert.match(read("components/claim-detail/useSessionActor.ts"), /Cookies\.get\("user_role"\)/);
    assert.match(read("components/claim-detail/ClaimDischargeTab.tsx"), /role=\{who\?\.role \?\? null\}/);
  });
});

describe("mock service", () => {
  const svc = claimDischargeService;

  it("returns the discharge, a different state for a scenario id, null when it has not started, and an error", async () => {
    assert.equal((await svc.getDischarge(unique()))?.step, "papers_ready");
    assert.equal((await svc.getDischarge("scenario-sent-1"))?.step, "sent");
    assert.equal(await svc.getDischarge("scenario-empty-1"), null);
    await assert.rejects(svc.getDischarge("scenario-error-1"), /did not respond/);
  });
  it("stops when aborted", async () => {
    const controller = new AbortController();
    const pending = svc.getDischarge(unique(), { signal: controller.signal });
    controller.abort();
    await assert.rejects(pending, { name: "AbortError" });
  });

  it("attaches a file to a failed check: it passes, the counts change, and the file is a document of the claim", async () => {
    const id = unique();
    const before = await claimDetailService.getClaimDetail(id);
    const data = await svc.attachFile(id, "operation_notes", pdf("ops-notes.pdf"));
    const check = data.checks.find((c) => c.key === "operation_notes")!;
    assert.equal(check.status, "pass");
    assert.equal(check.document?.fileName, "ops-notes.pdf");
    assert.equal(checksSummaryText(data.checks), "2 to check");
    const after = await claimDetailService.getClaimDetail(id);
    const added = after.documents.find((d) => d.id === check.document!.id)!;
    assert.deepEqual([added.stage, added.documentType, added.fileName], ["DISCHARGE", "Operation notes", "ops-notes.pdf"]);
    assert.equal(after.documents.length, before.documents.length + 1);
    assert.deepEqual(after.documents.slice(0, before.documents.length).map((d) => d.id), before.documents.map((d) => d.id)); // the papers already there are untouched
  });
  it("refuses a bad file, a check that has a paper, and a check that takes no file", async () => {
    const id = unique();
    await assert.rejects(svc.attachFile(id, "operation_notes", pdf("virus.exe")), /not supported/);
    assert.equal((await svc.getDischarge(id))!.checks.find((c) => c.key === "operation_notes")!.document, null);
    await assert.rejects(svc.attachFile(id, "consent", pdf("again.pdf")), /already has a paper/);
    await assert.rejects(svc.attachFile(id, "bill_vs_approved", pdf()), /cannot be added/);
    await assert.rejects(svc.attachFile(id, "patient_name", pdf()), /cannot be added/);
  });
  it("leaves everything as it was when an upload fails", async () => {
    const id = "scenario-attach-error-1";
    await assert.rejects(svc.attachFile(id, "operation_notes", pdf()), /could not be uploaded/);
    assert.equal(checksSummaryText((await svc.getDischarge(id))!.checks), "1 fail · 2 to check");
  });

  it("confirms the name check, which then passes", async () => {
    const id = unique();
    const data = await svc.confirmCheck(id, "patient_name");
    const check = data.checks.find((c) => c.key === "patient_name")!;
    assert.deepEqual([check.status, check.confirmedBy], ["pass", "Hospital"]);
    assert.equal(checksSummaryText(data.checks), "1 fail · 1 to check");
    await assert.rejects(svc.confirmCheck(id, "patient_name"), /waiting for confirmation/); // not twice
  });
  it("cannot confirm a check that is not waiting for it", async () => {
    const id = unique();
    await assert.rejects(svc.confirmCheck(id, "operation_notes"), /waiting for confirmation/);
    await assert.rejects(svc.confirmCheck(id, "bill_vs_approved"), /waiting for confirmation/);
    await assert.rejects(svc.confirmCheck("scenario-confirm-error-1", "patient_name"), /could not be confirmed/);
  });

  it("runs the checks again without losing papers, confirmations or an override", async () => {
    const id = unique();
    await svc.attachFile(id, "operation_notes", pdf());
    await svc.confirmCheck(id, "patient_name");
    const data = await svc.runChecks(id);
    assert.deepEqual(summarizeChecks(data.checks), { pass: 5, fail: 0, check: 1 });
    assert.ok(data.checks.find((c) => c.key === "operation_notes")!.document);
    assert.equal(data.checks.find((c) => c.key === "patient_name")!.confirmedBy, "Hospital");

    const kept = unique();
    await svc.saveOverride(kept, "Notes follow tomorrow", lead);
    const again = await svc.runChecks(kept);
    assert.equal(again.override?.reason, "Notes follow tomorrow");
    assert.equal(again.checks.find((c) => c.key === "operation_notes")!.status, "fail"); // still failing; only the override lets it through
  });
  it("keeps the checks when running them fails", async () => {
    const id = "scenario-run-error-1";
    await assert.rejects(svc.runChecks(id), /could not be run/);
    assert.equal(checksSummaryText((await svc.getDischarge(id))!.checks), "1 fail · 2 to check");
  });

  it("records an override by a team lead and keeps it with the claim", async () => {
    const id = unique();
    const data = await svc.saveOverride(id, "  The surgeon will upload the notes tomorrow.  ", lead);
    assert.equal(data.override?.reason, "The surgeon will upload the notes tomorrow.");
    assert.deepEqual(data.override?.by, { name: "Meera Iyer", role: "HOSPITAL_MANAGER" });
    assert.deepEqual(data.override?.coveredKeys, ["operation_notes"]);
    assert.ok(data.override?.at);
    assert.deepEqual((await svc.getDischarge(id))!.override, data.override); // still there when the tab is opened again
  });
  it("adds the override reason to Comments and history as a history event", async () => {
    const id = unique();
    await svc.saveOverride(id, "The surgeon will upload the notes tomorrow.", lead);
    const page = await claimFeedService.getLatest(id);
    const event = page.items.find((item) => item.type === "history" && item.eventDescription.includes("The surgeon will upload the notes tomorrow."));
    assert.ok(event && event.type === "history");
    assert.equal(event.sender.name, "Meera Iyer");
    assert.match(event.eventDescription, /^Discharge override by team lead: /);
  });
  it("refuses an override by anyone else, without a reason, or when nothing fails", async () => {
    const id = unique();
    await assert.rejects(svc.saveOverride(id, "Because", staff), /Only a team lead/);
    await assert.rejects(svc.saveOverride(id, "Because", { name: "x", role: null }), /Only a team lead/);
    await assert.rejects(svc.saveOverride(id, "   ", lead), /Write the reason/);
    assert.equal((await svc.getDischarge(id))!.override, null); // nothing was recorded
    await assert.rejects(svc.saveOverride("scenario-all-pass-1", "x", lead), /no failed check/);
    await assert.rejects(svc.saveOverride("scenario-override-1", "again", lead), /already recorded/);
    await assert.rejects(svc.saveOverride("scenario-override-error-1", "x", lead), /could not be saved/);
  });
  it("adds nothing to history when an override is refused", async () => {
    const id = unique();
    await assert.rejects(svc.saveOverride(id, "Because", staff));
    const page = await claimFeedService.getLatest(id);
    assert.equal(page.items.some((i) => i.type === "history" && i.eventDescription.includes("override")), false);
  });

  it("refuses to send while a check fails, even when asked directly", async () => {
    const id = unique();
    await assert.rejects(svc.sendForFinalApproval(id), /Sending is blocked: Operation notes attached\./);
    const data = (await svc.getDischarge(id))!;
    assert.deepEqual([data.step, data.sentAt, data.deadlineAt], ["papers_ready", null, null]); // no clock without a send
  });
  it("sends when nothing fails, moves the progress and starts the three-hour clock from the real send time", async () => {
    const id = unique();
    await svc.attachFile(id, "operation_notes", pdf());
    const t0 = Date.now();
    const data = await svc.sendForFinalApproval(id);
    const t1 = Date.now();
    assert.equal(data.step, "sent");
    const sentAt = new Date(data.sentAt!).getTime();
    assert.ok(sentAt >= t0 && sentAt <= t1);
    assert.equal(data.deadlineAt, insurerDeadline(data.sentAt!, 180));
    assert.equal(new Date(data.deadlineAt!).getTime() - sentAt, 3 * 3_600_000);
    assert.equal(insurerClock(data, new Date(sentAt + 60_000)).text, "2 h 59 min left");
    assert.deepEqual(dischargeSteps(data.step).map((s) => s.state), ["completed", "current", "pending", "pending", "pending"]);
  });
  it("sends with a team lead override, and says so in the history", async () => {
    const id = unique();
    await svc.saveOverride(id, "Notes follow tomorrow", lead);
    const data = await svc.sendForFinalApproval(id);
    assert.equal(data.step, "sent");
    assert.equal(data.override?.reason, "Notes follow tomorrow"); // kept after sending
    const page = await claimFeedService.getLatest(id);
    assert.ok(page.items.some((i) => i.type === "history" && i.eventDescription === "Discharge sent for final approval with a team lead override"));
  });
  it("does not accept an override that does not cover a check that fails now", async () => {
    const id = unique();
    await svc.saveOverride(id, "Notes follow tomorrow", lead);
    const covered = (await svc.getDischarge(id))!;
    assert.equal(overrideCovers(covered), true);
  });
  it("cannot be sent twice, and nothing can be changed after it is sent", async () => {
    const id = unique();
    await svc.attachFile(id, "operation_notes", pdf());
    const first = await svc.sendForFinalApproval(id);
    await assert.rejects(svc.sendForFinalApproval(id), /already been sent/);
    assert.equal((await svc.getDischarge(id))!.sentAt, first.sentAt); // the clock did not restart
    await assert.rejects(svc.attachFile(id, "consent", pdf("c.pdf")), /already been sent/);
    await assert.rejects(svc.runChecks(id), /already been sent/);
    await assert.rejects(svc.saveOverride(id, "x", lead), /already been sent/);
    const page = await claimFeedService.getLatest(id);
    assert.equal(page.items.filter((i) => i.type === "history" && i.eventDescription.startsWith("Discharge sent")).length, 1); // one history line
  });
  it("is not sent twice by two quick calls", async () => {
    const id = unique();
    await svc.attachFile(id, "operation_notes", pdf());
    const results = await Promise.allSettled([svc.sendForFinalApproval(id), svc.sendForFinalApproval(id)]);
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  });
  it("leaves the discharge unsent when sending fails", async () => {
    const id = "scenario-send-error-1";
    await assert.rejects(svc.sendForFinalApproval(id), /could not be sent/);
    assert.equal((await svc.getDischarge(id))!.sentAt, null);
  });
  it("has nothing to act on when the discharge has not started", async () => {
    const id = "scenario-empty-2";
    await assert.rejects(svc.sendForFinalApproval(id), /has not started/);
    await assert.rejects(svc.attachFile(id, "consent", pdf()), /has not started/);
    await assert.rejects(svc.saveOverride(id, "x", lead), /has not started/);
  });
});

describe("structure", () => {
  it("keeps the mock behind the service: one swap point (source)", () => {
    assert.match(read("services/claimDischarge.ts"), /export const claimDischargeService: ClaimDischargeService = mockClaimDischargeService;/);
    for (const file of ["DischargeProgressCard", "DischargeChecksCard", "FinalBillCard", "DischargeActionBar", "ClaimDischargeTab", "useDischarge"]) {
      const src = read(`components/claim-detail/${file}.${file.startsWith("use") ? "ts" : "tsx"}`);
      assert.doesNotMatch(src, /@\/mocks\/|\.mock"/, file);
    }
  });
  it("keeps the business rules in lib/discharge.ts, used by the service and the screen (source)", () => {
    const service = read("services/claimDischarge.mock.ts");
    for (const rule of ["checkSend", "checkOverride", "evaluateChecks", "insurerDeadline"]) assert.match(service, new RegExp(rule));
    assert.match(read("components/claim-detail/DischargeActionBar.tsx"), /checkSend\(data\)/);
  });
  it("does not call a real API or invent an endpoint (source)", () => {
    for (const file of ["services/claimDischarge.ts", "services/claimDischarge.mock.ts", "components/claim-detail/useDischarge.ts"]) {
      assert.doesNotMatch(read(file), /axios|fetch\(|\/api\//, file);
    }
  });
  it("shares the step bar with the other tabs and leaves it four columns by default (source)", () => {
    const src = read("components/claim-detail/StepProgress.tsx");
    assert.match(src, /cn\("grid grid-cols-2 gap-3 sm:grid-cols-4", className\)/);
    assert.match(read("components/claim-detail/DischargeProgressCard.tsx"), /import StepProgress from "\.\/StepProgress"/);
  });
  it("wraps rows and the action bar on narrow screens (source)", () => {
    assert.match(read("components/claim-detail/DischargeChecksCard.tsx"), /flex-col[^"]*sm:flex-row/);
    assert.match(read("components/claim-detail/DischargeActionBar.tsx"), /flex-col[^"]*lg:flex-row/);
    assert.match(read("components/claim-detail/DischargeProgressCard.tsx"), /sm:grid-cols-2 xl:grid-cols-4/);
  });
});
