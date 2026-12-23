import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { NOT_SET, formatDuration, formatReceived } from "@/lib/format";
import {
  ADVANCE_LABELS,
  checkAdvance,
  clockTone,
  countOpenQueries,
  defaultQueryId,
  itemsSummary,
  nextReplyStep,
  pendingItemCount,
  replySteps,
  reviewStatusesFor,
  sortQueriesNewestFirst,
} from "@/lib/claimQuery";
import { buildDemoQueries } from "@/mocks/claimQuery";
import { claimQueryService } from "@/services/claimQuery";
import { claimDetailService } from "@/services/claimDetail";
import { QueryCard, replyClock } from "@/components/claim-detail/QueryParts";
import QueryItemsCard, { itemDetail } from "@/components/claim-detail/QueryItemsCard";
import QueryReplyCard, { MEDICAL_HELP, SEND_CONFIRM_TEXT } from "@/components/claim-detail/QueryReplyCard";
import QueryListTable from "@/components/claim-detail/QueryListTable";
import ClaimQueryTab, { NO_QUERIES_MESSAGE, QUERY_HELP } from "@/components/claim-detail/ClaimQueryTab";
import { QUERY_TAB, claimTabLabels } from "@/components/claim-detail/ClaimDetailPage";
import type { ClaimQuery } from "@/types/claimQuery";

const root = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");
const render = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
const noop = async () => true;
/** how text appears in rendered markup */
const esc = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");

const NOW = new Date("2026-12-10T09:00:00");
const demo = () => buildDemoQueries(NOW);
const byId = (queries: ClaimQuery[], id: string) => queries.find((q) => q.id === id)!;
const pdf = (name = "report.pdf") => new File([new Uint8Array(100)], name, { lastModified: 1 });

describe("formats", () => {
  it("formats the received time as DD Mon YYYY, HH:mm", () => {
    assert.equal(formatReceived("2026-12-04T10:15:00"), "04 Dec 2026, 10:15");
    assert.equal(formatReceived("2026-12-04T09:05:00"), "04 Dec 2026, 09:05");
    assert.equal(formatReceived(null), NOT_SET);
  });
  it("formats durations as h and min", () => {
    assert.equal(formatDuration(110), "1 h 50 min");
    assert.equal(formatDuration(45), "45 min");
    assert.equal(formatDuration(120), "2 h");
    assert.equal(formatDuration(0), "0 min");
    assert.equal(formatDuration(null), NOT_SET);
  });
});

describe("query list rules", () => {
  it("counts open queries only", () => {
    assert.equal(countOpenQueries(demo()), 2);
    assert.equal(claimTabLabels({ queryCount: countOpenQueries(demo()), documents: [] })[QUERY_TAB], "Query (2)");
    assert.equal(claimTabLabels({ queryCount: 0, documents: [] })[QUERY_TAB], "Query");
  });
  it("sorts by received date, newest first", () => {
    assert.deepEqual(sortQueriesNewestFirst(demo()).map((q) => q.id), ["q3", "q2", "q1"]);
  });
  it("shows the open query with the earliest deadline first, else the newest", () => {
    assert.equal(defaultQueryId(demo()), "q2");
    assert.equal(defaultQueryId(demo().filter((q) => q.status === "answered")), "q1");
    assert.equal(defaultQueryId([]), null);
  });
  it("has medical and non-medical, open and answered queries, with the three item states", () => {
    const queries = demo();
    assert.ok(queries.some((q) => q.type === "medical") && queries.some((q) => q.type !== "medical"));
    assert.ok(queries.some((q) => q.status === "open") && queries.some((q) => q.status === "answered"));
    const states = new Set(queries.flatMap((q) => q.items.map((i) => i.status)));
    assert.deepEqual([...states].sort(), ["check", "done", "missing"]);
    assert.ok(new Set(queries.map((q) => q.reply.currentStep)).size >= 2);
  });
});

describe("open query card", () => {
  const q2 = byId(demo(), "q2");
  const out = render(h(QueryCard, { query: q2, now: NOW }));

  it("shows the title, type, reference and received time", () => {
    assert.match(out, /Query 2 from TPA One/);
    assert.match(out, /Type: <\/span><span class="font-semibold">Medical/);
    assert.match(out, /TPA-Q-88231/);
    assert.match(out, /04 Dec 2026, 10:15/);
  });
  it("shows the insurer's words exactly as received, with line breaks, in a read-only highlighted box", () => {
    assert.match(out, /<blockquote[^>]*whitespace-pre-wrap break-words[^>]*bg-warning-bg/);
    assert.ok(out.includes(esc(q2.originalText)));
    assert.doesNotMatch(out, /<textarea|<input|contenteditable/);
  });
  it("shows the four timing values", () => {
    assert.match(out, /Insurer reply clock/);
    assert.match(out, /2 h 10 min left/);
    assert.match(out, /Hospital side so far/);
    assert.match(out, /1 h 50 min/);
    assert.match(out, />Auto</);
    assert.match(out, /Paused while the query is open/);
    assert.match(out, /Rahul Nair \(claims executive\)/);
  });
  it("shows no Auto badge when the time was not worked out by the system", () => {
    assert.doesNotMatch(render(h(QueryCard, { query: byId(demo(), "q3"), now: NOW })), />Auto</);
  });
  it("wraps long payer names and references", () => {
    const long = { ...q2, payerName: "P".repeat(120), reference: "R".repeat(120) };
    const html = render(h(QueryCard, { query: long, now: NOW }));
    assert.match(html, /break-words/);
    assert.match(html, /break-all/);
  });
  it("works out the clock from the deadline: it counts down with time", () => {
    assert.equal(replyClock(q2, NOW).text, "2 h 10 min left");
    assert.equal(replyClock(q2, new Date(NOW.getTime() + 60_000)).text, "2 h 9 min left");
    assert.equal(replyClock(q2, new Date(NOW.getTime() + 10 * 60_000)).text, "2 h left");
  });
  it("is normal with time to spare, amber near the deadline and red once it has passed", () => {
    const deadline = new Date(q2.deadlineAt as string).getTime();
    assert.equal(replyClock(q2, NOW).tone, "normal");
    assert.equal(replyClock(q2, new Date(deadline - 30 * 60_000)).tone, "amber");
    assert.equal(replyClock(q2, new Date(deadline + 60_000)).tone, "red");
    assert.equal(replyClock(q2, new Date(deadline + 60_000)).text, "Time limit passed");
    assert.equal(clockTone("ok"), "normal");
  });
  it("applies the tone as a text colour", () => {
    const deadline = new Date(q2.deadlineAt as string).getTime();
    assert.match(render(h(QueryCard, { query: q2, now: new Date(deadline - 30 * 60_000) })), /text-warning-text" data-tone="amber"/);
    assert.match(render(h(QueryCard, { query: q2, now: new Date(deadline + 1000) })), /text-critical-text" data-tone="red"/);
  });
  it("refreshes every minute and stops on unmount (source)", () => {
    const src = read("components/claim-detail/useNow.ts");
    assert.match(src, /CLOCK_TICK_MS = 60_000/);
    assert.match(src, /return \(\) => clearInterval\(timer\)/);
    assert.match(read("components/claim-detail/ClaimQueryTab.tsx"), /const now = useNow\(\)/);
  });
  it("shows an answered query's reply time and the insurer's elapsed time", () => {
    const answered = byId(demo(), "q1");
    assert.match(replyClock(answered, NOW).text, /^Replied 28 Nov 2026, 18:50$/);
    assert.match(render(h(QueryCard, { query: answered, now: NOW })), /26 h 5 min/);
  });
});

describe("requested items", () => {
  const q2 = byId(demo(), "q2");
  const out = render(h(QueryItemsCard, { items: q2.items, onAttach: noop, onConfirm: noop }));

  it("shows the title, AI badge and note", () => {
    assert.match(out, /What the insurer asked for/);
    assert.match(out, />AI</);
    assert.match(out, /The items are read from the insurer&#x27;s letter\. A person checks them\./);
  });
  it("shows a row per item with name, description and status", () => {
    for (const item of q2.items) {
      assert.ok(out.includes(esc(item.name)), item.name);
      assert.ok(out.includes(esc(item.description as string)), item.description as string);
    }
    for (const label of [">Missing<", ">Check<", ">Done<"]) assert.ok(out.includes(label), label);
  });
  it("uses amber for Missing and Check and green for Done", () => {
    assert.equal((out.match(/bg-warning-bg text-warning-text/g) ?? []).length, 2);
    assert.equal((out.match(/bg-success-bg text-success-text/g) ?? []).length, 1);
  });
  it("offers Attach file only for a missing item and Hospital confirms only for a check item", () => {
    assert.equal((out.match(/Attach file/g) ?? []).length, 1);
    assert.equal((out.match(/Hospital confirms/g) ?? []).length, 1);
  });
  it("shows the file and the reason for a check item, and the file for a done item", () => {
    assert.equal(itemDetail(q2.items[1]), "blood-report.pdf · The report reads 'Sunita Roa'.");
    assert.equal(itemDetail(q2.items[0]), "consent-form.pdf");
    assert.equal(itemDetail(q2.items[2]), null);
  });
  it("counts items that are not done, including check items, in the footer", () => {
    assert.equal(pendingItemCount(q2.items), 2);
    assert.equal(itemsSummary(q2.items), "2 items still missing. Attach a file to each one, or confirm it if the file is already there.");
    assert.equal(itemsSummary(q2.items.slice(2)), "1 item still missing. Attach a file to each one, or confirm it if the file is already there.");
    // the Documents tab has no upload, so the summary must not send people there
    assert.doesNotMatch(itemsSummary(q2.items), /Documents tab/);
    assert.equal(itemsSummary(q2.items.slice(0, 1)), "All requested items are complete.");
  });
  it("lets a wrong file be replaced or removed: only on items that have a file", () => {
    assert.equal((out.match(/>Replace file</g) ?? []).length, 2); // check item and done item
    assert.equal((out.match(/>Remove file</g) ?? []).length, 2);
    assert.match(out, /aria-label="Replace file for Blood report"/);
    assert.match(out, /aria-label="Remove file from Blood report"/);
    assert.doesNotMatch(out, /aria-label="Replace file for Doctor&#x27;s notes"/); // missing: nothing to replace
    assert.match(out, /Hospital confirms/); // a check item can still be confirmed
  });
  it("sends a chosen file to replace or to attach, by which button was used (source)", () => {
    const src = read("components/claim-detail/QueryItemsCard.tsx");
    assert.match(src, /void \(chosen\.replace \? onReplace\(chosen\.itemId, file\) : onAttach\(chosen\.itemId, file\)\)/);
    assert.match(src, /onClick=\{\(\) => choose\(item\.id, true\)\}/);
  });
  it("has no buttons on an answered query", () => {
    const html = render(h(QueryItemsCard, { items: byId(demo(), "q1").items, readOnly: true, onAttach: noop, onConfirm: noop }));
    assert.doesNotMatch(html, /Attach file|Hospital confirms|Replace file|Remove file/);
  });
  it("accepts the document types and lets only one action run (source)", () => {
    assert.match(out, /accept="\.pdf,\.jpg,\.jpeg,\.png,\.doc,\.docx,\.xls,\.xlsx"/);
    assert.match(read("components/claim-detail/QueryItemsCard.tsx"), /disabled=\{working\}/);
  });
  it("shows a failed action on its own row (source)", () => {
    assert.match(read("components/claim-detail/QueryItemsCard.tsx"), /error\?\.itemId === item\.id \? error\.message/);
  });
});

describe("reply card", () => {
  const q2 = byId(demo(), "q2");
  const out = render(h(QueryReplyCard, { query: q2, onSave: noop, onAdvance: noop }));

  it("shows the title, AI badge and note", () => {
    assert.match(out, /Reply to the insurer/);
    assert.match(out, /Drafted from the case\. A person checks it before it is sent\./);
  });
  it("pre-fills an editable text box with the AI draft, apart from the insurer's text", () => {
    assert.match(out, /<textarea id="reply-text"/);
    assert.ok(out.includes("Thank you for your query."));
    assert.ok(!out.includes(q2.originalText.slice(0, 30)));
    assert.doesNotMatch(out, /<textarea[^>]*readonly/);
  });
  it("shows the four steps with the current one marked", () => {
    for (const label of ["Reply drafted", "Medical review", "Internal review", "Sent to insurer"]) assert.ok(out.includes(label));
    assert.match(out, /aria-current="step" data-state="current"/);
  });
  it("shows the help text, the send rule and both buttons", () => {
    assert.ok(out.includes(MEDICAL_HELP));
    assert.match(out, /To send: attach every item and get the medical review\./);
    assert.match(out, /Save draft/);
    assert.match(out, /Send for medical review/);
  });
  it("keeps the main button disabled while items are not done, and says why, while Save draft stays on", () => {
    assert.match(out, /<button[^>]*disabled=""[^>]*>[^<]*(?:<[^>]+>)*Send for medical review|<button[^>]*disabled=""[^>]*>Send for medical review/);
    assert.match(out, /2 items are not done yet\./);
    assert.doesNotMatch(out, /<button[^>]*disabled=""[^>]*>Save draft|<button[^>]*>Save draft<\/button>[^]*?disabled=""[^>]*>Save draft/);
  });
  it("enables the main button when every item is done", () => {
    const ready: ClaimQuery = { ...q2, items: q2.items.map((i) => ({ ...i, status: "done" as const })) };
    const html = render(h(QueryReplyCard, { query: ready, onSave: noop, onAdvance: noop }));
    assert.doesNotMatch(html, /<button[^>]*disabled=""[^>]*>Send for medical review/);
    assert.match(html, /<button[^>]*>Send for medical review<\/button>/);
  });
  it("skips Medical review for a non-medical query and starts at internal review", () => {
    const q3 = byId(demo(), "q3");
    const html = render(h(QueryReplyCard, { query: q3, onSave: noop, onAdvance: noop }));
    assert.match(html, /data-state="skipped"/);
    assert.match(html, /Not needed/);
    assert.match(html, /data-state="current"[^>]*>(?:(?!<li).)*Internal review/s);
  });
  it("is read-only for an answered query: no buttons, text locked, sent notice", () => {
    const html = render(h(QueryReplyCard, { query: byId(demo(), "q1"), onSave: noop, onAdvance: noop }));
    assert.match(html, /<textarea[^>]*readOnly=""/);
    assert.doesNotMatch(html, /Save draft|Send to insurer|Send for/);
    assert.match(html, /Sent to the insurer 28 Nov 2026, 18:50/);
    assert.equal((html.match(/data-state="completed"/g) ?? []).length, 3); // the skipped step is not "completed"
  });
  it("asks before sending to the insurer, which cannot be undone (source)", () => {
    const src = read("components/claim-detail/QueryReplyCard.tsx");
    assert.match(SEND_CONFIRM_TEXT, /cannot be undone/);
    assert.match(src, /const isFinalStep = check\.ok === true && check\.next === "sent"/);
    // the main button opens the question for the last step and moves on directly for the review steps
    assert.match(src, /onClick=\{\(\) => \(isFinalStep \? setConfirmingSend\(true\) : void advance\(\)\)\}/);
    // only the dialog's own button sends
    assert.match(src, /<DialogTitle>Send this reply to \{query\.payerName\}\?<\/DialogTitle>/);
    assert.match(src, /Cancel[\s\S]*Send to insurer/);
    assert.equal((src.match(/void advance\(\)/g) ?? []).length, 2); // the review steps, and the dialog's Send
    assert.match(src, /setConfirmingSend\(false\); \/\/ on a failure/);
  });
  it("does not show the question until the main button is pressed", () => {
    const q3 = byId(demo(), "q3");
    const ready: ClaimQuery = { ...q3, items: q3.items.map((i) => ({ ...i, status: "done" as const })), reply: { ...q3.reply, currentStep: "drafted" } };
    const html = render(h(QueryReplyCard, { query: ready, onSave: noop, onAdvance: noop }));
    assert.match(html, /<button[^>]*>Send for internal review<\/button>/);
    const last = render(h(QueryReplyCard, { query: { ...ready, reply: { ...ready.reply, currentStep: "internal_review" } }, onSave: noop, onAdvance: noop }));
    assert.match(last, /<button[^>]*>Send to insurer<\/button>/);
    for (const page of [html, last]) assert.doesNotMatch(page, /role="dialog"|cannot be undone/); // closed until asked for
  });
  it("keeps the text when saving or moving on fails, and shows the error (source)", () => {
    const src = read("components/claim-detail/QueryReplyCard.tsx");
    assert.match(src, /Your text is still here\./);
    assert.doesNotMatch(src, /setText\(""\)/);
    assert.match(src, /error\.action === "save" \|\| error\.action === "advance"/);
  });
});

describe("reply workflow rules", () => {
  const ready = (q: ClaimQuery): ClaimQuery => ({ ...q, items: q.items.map((i) => ({ ...i, status: "done" as const })) });

  it("moves a medical reply through all four steps, one at a time", () => {
    const q = ready(byId(demo(), "q2"));
    assert.equal(nextReplyStep(q), "medical_review");
    assert.equal(nextReplyStep({ ...q, reply: { ...q.reply, currentStep: "medical_review" } }), "internal_review");
    assert.equal(nextReplyStep({ ...q, reply: { ...q.reply, currentStep: "internal_review" } }), "sent");
    assert.equal(nextReplyStep({ ...q, reply: { ...q.reply, currentStep: "sent" } }), null);
  });
  it("skips medical review for other queries", () => {
    const q = byId(demo(), "q3");
    assert.equal(nextReplyStep({ ...q, reply: { ...q.reply, currentStep: "drafted" } }), "internal_review");
    assert.equal(replySteps(q)[1].state, "skipped");
    assert.equal(reviewStatusesFor(q, "internal_review").medicalReviewStatus, "not_required");
  });
  it("labels the main button by the step it leads to", () => {
    assert.deepEqual(ADVANCE_LABELS, { medical_review: "Send for medical review", internal_review: "Send for internal review", sent: "Send to insurer" });
    const q = ready(byId(demo(), "q2"));
    const labels = (["drafted", "medical_review", "internal_review"] as const).map((step) => {
      const check = checkAdvance({ ...q, reply: { ...q.reply, currentStep: step, medicalReviewStatus: "approved" } });
      return check.label;
    });
    assert.deepEqual(labels, ["Send for medical review", "Send for internal review", "Send to insurer"]);
  });
  it("is disabled until every item is done and there is a reply", () => {
    const q = byId(demo(), "q2");
    const blocked = checkAdvance(q);
    assert.equal(blocked.ok, false);
    assert.equal(checkAdvance(ready({ ...q, reply: { ...q.reply, draftText: "  " } })).ok, false);
    assert.equal(checkAdvance(ready(q)).ok, true);
  });
  it("does not allow sending a medical reply before the medical review is approved", () => {
    const q = ready(byId(demo(), "q2"));
    const result = checkAdvance({ ...q, reply: { ...q.reply, currentStep: "internal_review", medicalReviewStatus: "in_review" } });
    assert.equal(result.ok, false);
  });
  it("keeps the review statuses in step with the reply", () => {
    const q = byId(demo(), "q2");
    assert.deepEqual(reviewStatusesFor(q, "medical_review"), { medicalReviewStatus: "in_review", internalReviewStatus: "pending" });
    assert.deepEqual(reviewStatusesFor(q, "internal_review"), { medicalReviewStatus: "approved", internalReviewStatus: "in_review" });
    assert.deepEqual(reviewStatusesFor(q, "sent"), { medicalReviewStatus: "approved", internalReviewStatus: "approved" });
  });
  it("cannot change an answered query", () => {
    assert.equal(checkAdvance(byId(demo(), "q1")).ok, false);
  });
});

describe("all queries table", () => {
  const out = render(h(QueryListTable, { queries: demo(), selectedId: "q2", onSelect: () => {} }));

  it("lists the queries newest first", () => {
    const order = [...out.matchAll(/Show query (\d)/g)].map((m) => m[1]);
    assert.deepEqual(order, ["3", "2", "1"]);
  });
  it("has the columns and formatted values", () => {
    for (const heading of ["Received", "Type", "Status", "Hospital time", "Insurer time"]) assert.ok(out.includes(heading));
    assert.match(out, /04 Dec 2026, 10:15/);
    assert.match(out, /1 h 50 min/);
    assert.match(out, /26 h 5 min/);
    assert.match(out, />Paused</);
  });
  it("shows Open in amber and Answered in green", () => {
    assert.equal((out.match(/bg-warning-bg text-warning-text[^>]*>Open</g) ?? []).length, 2);
    assert.match(out, /bg-success-bg text-success-text[^>]*>Answered</);
  });
  it("marks the selected query", () => {
    assert.equal((out.match(/aria-selected="true"/g) ?? []).length, 1);
    assert.match(out, /class="[^"]*bg-primary-tint" data-selected="true" aria-selected="true"/);
  });
  it("loads a query when its row or its link is clicked (source)", () => {
    const src = read("components/claim-detail/QueryListTable.tsx");
    assert.match(src, /onClick=\{\(\) => onSelect\(query\.id\)\}/);
    assert.match(src, /event\.stopPropagation\(\);\s+onSelect\(query\.id\)/);
  });
});

describe("tab states", () => {
  const out = render(h(ClaimQueryTab, { claimId: "tab-1" }));
  it("shows only the loading state first", () => {
    assert.ok(!out.includes(QUERY_HELP));
    assert.equal(QUERY_HELP, "Query: the insurer asks for more details before it decides.");
    assert.match(out, /role="status" aria-label="Loading queries"/);
  });
  it("has the empty and error messages (source)", () => {
    assert.equal(NO_QUERIES_MESSAGE, "No query from the insurer");
    assert.match(read("components/claim-detail/ClaimQueryTab.tsx"), /<TabErrorState tabName="Query" onRetry=\{q\.reload\} \/>/);
  });
  it("is part of the Claim Detail page and reloads the claim after a change (source)", () => {
    assert.equal(QUERY_TAB, 2);
    assert.match(read("components/claim-detail/ClaimDetailPage.tsx"), /activeTab === QUERY_TAB && <ClaimQueryTab claimId=\{claim\.id\} onChanged=\{\(\) => void reload\(\)\} payerName=\{claim\.tpaName \?\? claim\.insuranceCompany\} \/>/);
  });
  it("lets the layout wrap on tablet widths (source)", () => {
    const parts = read("components/claim-detail/QueryParts.tsx");
    assert.match(parts, /grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4/);
    assert.match(read("components/claim-detail/QueryItemsCard.tsx"), /flex-col[^"]*sm:flex-row/);
    assert.match(read("components/claim-detail/StepProgress.tsx"), /grid-cols-2[^"]*sm:grid-cols-4/); // the step bar is shared with Reconsideration
  });
});

describe("mock query service", () => {
  it("returns every query with items and reply", async () => {
    const queries = await claimQueryService.getQueries("svc-1");
    assert.equal(queries.length, 3);
    assert.equal((await claimQueryService.getQuery("svc-1", "q2")).reference, "TPA-Q-88231");
  });

  it("attaches a file to a missing item and adds it to the Documents tab", async () => {
    await claimQueryService.getQueries("svc-2");
    const before = await claimDetailService.getClaimDetail("svc-2");
    const query = await claimQueryService.attachFile("svc-2", "q2", "q2-i3", pdf("doctor-notes.pdf"));
    const item = query.items.find((i) => i.id === "q2-i3")!;
    assert.equal(item.status, "done");
    assert.equal(item.attachment?.fileName, "doctor-notes.pdf");
    assert.equal(pendingItemCount(query.items), 1);
    const after = await claimDetailService.getClaimDetail("svc-2");
    assert.equal(after.documents.length, before.documents.length + 1);
    const doc = after.documents.find((d) => d.id === item.attachment?.documentId)!;
    assert.equal(doc.fileName, "doctor-notes.pdf");
    assert.equal(doc.stage, "QUERY");
    assert.equal(doc.documentType, "Doctor's notes");
  });

  it("does not attach to an item that is not missing, a bad file type, or an answered query", async () => {
    await assert.rejects(claimQueryService.attachFile("svc-3", "q2", "q2-i1", pdf()), /already has a file/);
    await assert.rejects(claimQueryService.attachFile("svc-3", "q2", "q2-i3", pdf("virus.exe")), /not supported/);
    await assert.rejects(claimQueryService.attachFile("svc-3", "q1", "q1-i1", pdf()), /answered/);
  });

  it("does not turn a check item into done because a file exists; a person confirms it", async () => {
    const queries = await claimQueryService.getQueries("svc-4");
    assert.equal(byId(queries, "q2").items[1].status, "check");
    const confirmed = await claimQueryService.confirmItem("svc-4", "q2", "q2-i2");
    assert.equal(confirmed.items[1].status, "done");
    assert.equal(pendingItemCount(confirmed.items), 1);
    await assert.rejects(claimQueryService.confirmItem("svc-4", "q2", "q2-i3"), /marked Check/);
  });

  it("replaces a wrong file on a Check item: the new file is Done and shows in Documents", async () => {
    await claimQueryService.getQueries("fix-1");
    const before = await claimDetailService.getClaimDetail("fix-1");
    const query = await claimQueryService.replaceFile("fix-1", "q2", "q2-i2", pdf("blood-report-correct.pdf"));
    const item = query.items.find((i) => i.id === "q2-i2")!;
    assert.equal(item.status, "done");
    assert.equal(item.attachment?.fileName, "blood-report-correct.pdf");
    assert.equal(item.confirmationDetails, null); // the AI's reason was about the old file
    const after = await claimDetailService.getClaimDetail("fix-1");
    assert.ok(after.documents.some((d) => d.fileName === "blood-report-correct.pdf" && d.stage === "QUERY"));
    // the old blood report was already a claim document, so it stays in Documents
    assert.ok(after.documents.some((d) => d.id === "d3"));
    assert.equal(after.documents.length, before.documents.length + 1);
  });
  it("removes a file that was attached by mistake, from the item and from Documents", async () => {
    await claimQueryService.getQueries("fix-2");
    const attached = await claimQueryService.attachFile("fix-2", "q2", "q2-i3", pdf("wrong.pdf"));
    const documentId = attached.items[2].attachment?.documentId as string;
    assert.ok((await claimDetailService.getClaimDetail("fix-2")).documents.some((d) => d.id === documentId));

    const removed = await claimQueryService.removeFile("fix-2", "q2", "q2-i3");
    assert.equal(removed.items[2].status, "missing");
    assert.equal(removed.items[2].attachment, null);
    assert.equal(pendingItemCount(removed.items), 2);
    assert.ok(!(await claimDetailService.getClaimDetail("fix-2")).documents.some((d) => d.id === documentId));
  });
  it("replacing a file removes the earlier upload from Documents, and a bad new file changes nothing", async () => {
    await claimQueryService.getQueries("fix-3");
    const first = await claimQueryService.attachFile("fix-3", "q2", "q2-i3", pdf("notes-v1.pdf"));
    const firstId = first.items[2].attachment?.documentId as string;
    await assert.rejects(claimQueryService.replaceFile("fix-3", "q2", "q2-i3", pdf("virus.exe")), /not supported/);
    assert.equal((await claimQueryService.getQuery("fix-3", "q2")).items[2].attachment?.fileName, "notes-v1.pdf");
    assert.ok((await claimDetailService.getClaimDetail("fix-3")).documents.some((d) => d.id === firstId));

    await claimQueryService.replaceFile("fix-3", "q2", "q2-i3", pdf("notes-v2.pdf"));
    const docs = (await claimDetailService.getClaimDetail("fix-3")).documents;
    assert.ok(!docs.some((d) => d.id === firstId));
    assert.ok(docs.some((d) => d.fileName === "notes-v2.pdf"));
  });
  it("takes a Done or Check item back to missing when its file is removed, keeping a document that was already on the claim", async () => {
    await claimQueryService.getQueries("fix-4");
    const removed = await claimQueryService.removeFile("fix-4", "q2", "q2-i2");
    assert.equal(removed.items[1].status, "missing");
    assert.equal(removed.items[1].confirmationDetails, null);
    assert.ok((await claimDetailService.getClaimDetail("fix-4")).documents.some((d) => d.id === "d3"));
  });
  it("refuses to replace or remove when there is no file, or when the query is answered", async () => {
    await assert.rejects(claimQueryService.replaceFile("fix-5", "q2", "q2-i3", pdf()), /no file to replace/);
    await assert.rejects(claimQueryService.removeFile("fix-5", "q2", "q2-i3"), /no file to remove/);
    await assert.rejects(claimQueryService.removeFile("fix-5", "q1", "q1-i1"), /answered/);
    await assert.rejects(claimQueryService.replaceFile("fix-5", "q1", "q1-i1", pdf()), /answered/);
  });
  it("saves the draft without moving the reply, and never touches the insurer's text", async () => {
    const original = byId(await claimQueryService.getQueries("svc-5"), "q2");
    const saved = await claimQueryService.saveDraft("svc-5", "q2", "My edited reply");
    assert.equal(saved.reply.draftText, "My edited reply");
    assert.equal(saved.reply.currentStep, "drafted");
    assert.equal(saved.reply.sentAt, null);
    assert.equal(saved.status, "open");
    assert.equal(saved.originalText, original.originalText);
    assert.equal(byId(await claimQueryService.getQueries("svc-5"), "q2").reply.draftText, "My edited reply");
    await assert.rejects(claimQueryService.saveDraft("svc-5", "q1", "x"), /answered/);
  });

  it("refuses to move the reply while items are not done, even if the UI asked", async () => {
    await claimQueryService.getQueries("svc-6");
    await assert.rejects(claimQueryService.advanceReply("svc-6", "q2", "drafted"), /items are not done/);
    assert.equal((await claimQueryService.getQuery("svc-6", "q2")).reply.currentStep, "drafted");
  });

  it("runs a medical reply through medical review, internal review and sending, only when each step is asked for", async () => {
    await claimQueryService.getQueries("svc-7");
    await claimQueryService.attachFile("svc-7", "q2", "q2-i3", pdf("notes.pdf"));
    await claimQueryService.confirmItem("svc-7", "q2", "q2-i2");

    // everything is ready, but nothing has been sent: sending needs an explicit step
    let query = await claimQueryService.getQuery("svc-7", "q2");
    assert.equal(query.status, "open");
    assert.equal(query.reply.currentStep, "drafted");
    assert.equal(query.reply.sentAt, null);
    assert.equal((await claimDetailService.getClaimDetail("svc-7")).queryCount, 2);

    query = await claimQueryService.advanceReply("svc-7", "q2", "drafted");
    assert.equal(query.reply.currentStep, "medical_review");
    assert.equal(query.reply.medicalReviewStatus, "in_review");
    await assert.rejects(claimQueryService.advanceReply("svc-7", "q2", "drafted"), /already moved on/); // a repeated click

    query = await claimQueryService.advanceReply("svc-7", "q2", "medical_review");
    assert.equal(query.reply.currentStep, "internal_review");
    assert.equal(query.reply.medicalReviewStatus, "approved");
    assert.equal(query.status, "open");

    query = await claimQueryService.advanceReply("svc-7", "q2", "internal_review");
    assert.equal(query.reply.currentStep, "sent");
    assert.equal(query.status, "answered");
    assert.ok(query.reply.sentAt);
    assert.equal(query.insurerMinutes, 0);
    assert.equal((await claimDetailService.getClaimDetail("svc-7")).queryCount, 1); // open queries only
    await assert.rejects(claimQueryService.saveDraft("svc-7", "q2", "late edit"), /answered/);
  });

  it("sends a non-medical reply from internal review once its items are done", async () => {
    await claimQueryService.getQueries("svc-8");
    await assert.rejects(claimQueryService.advanceReply("svc-8", "q3", "internal_review"), /not done/);
    await claimQueryService.attachFile("svc-8", "q3", "q3-i2", pdf("invoice.pdf"));
    const sent = await claimQueryService.advanceReply("svc-8", "q3", "internal_review");
    assert.equal(sent.status, "answered");
    assert.equal(sent.reply.medicalReviewStatus, "not_required");
  });

  it("fails and stops as the scenarios say", async () => {
    await assert.rejects(claimQueryService.getQueries("scenario-error-1"), /did not respond/);
    assert.deepEqual(await claimQueryService.getQueries("scenario-empty-1"), []);
    await assert.rejects(claimQueryService.attachFile("scenario-attach-error", "q2", "q2-i3", pdf()), /could not be uploaded/);
    await assert.rejects(claimQueryService.saveDraft("scenario-save-error", "q2", "x"), /could not be saved/);
    await assert.rejects(claimQueryService.advanceReply("scenario-advance-error", "q2", "drafted"), /could not be moved/);
    const controller = new AbortController();
    const pending = claimQueryService.getQueries("svc-9", { signal: controller.signal });
    controller.abort();
    await assert.rejects(pending, { name: "AbortError" });
  });
});

describe("hook and wiring (source)", () => {
  const hook = read("components/claim-detail/useClaimQueries.ts");
  it("runs one action at a time so a double click cannot repeat it", () => {
    assert.match(hook, /if \(busyRef\.current\) return false;/);
    assert.match(hook, /busyRef\.current = false;\s+setBusy\(null\)/);
  });
  it("leaves the query unchanged when an action fails", () => {
    assert.match(hook, /\} catch \(e\) \{\s+setError\(/);
    assert.match(hook, /setQueries\(\(current\) => current\.map\(\(q\) => \(q\.id === updated\.id \? updated : q\)\)\)/);
  });
  it("runs replace and remove like the other actions: one at a time, and the page reloads Documents (source)", () => {
    assert.match(hook, /run\("replace", itemId, "The file could not be replaced\.", \(\) => service\.replaceFile\(/);
    assert.match(hook, /run\("remove", itemId, "The file could not be removed\.", \(\) => service\.removeFile\(/);
    assert.match(hook, /if \(action !== "save"\) onChangedRef\.current\?\.\(\)/);
  });
  it("tells the page to reload after a change, but not after saving a draft", () => {
    assert.match(hook, /if \(action !== "save"\) onChangedRef\.current\?\.\(\)/);
  });
  it("moves the reply on only from the advance action, saving unsaved edits first", () => {
    assert.equal((hook.match(/advanceReply\(/g) ?? []).length, 1);
    assert.match(hook, /if \(text !== selected\.reply\.draftText\) await service\.saveDraft/);
    for (const name of readdirSync(new URL("../components/claim-detail/", import.meta.url))) {
      if (name !== "useClaimQueries.ts") assert.doesNotMatch(read(`components/claim-detail/${name}`), /advanceReply\(/, name);
    }
  });
  it("keeps mock data and hex colours out of the components", () => {
    for (const name of readdirSync(new URL("../components/claim-detail/", import.meta.url))) {
      const src = read(`components/claim-detail/${name}`);
      assert.doesNotMatch(src, /@\/mocks|claimQuery\.mock|buildDemoQueries/, name);
      assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b/, name);
    }
    assert.match(read("services/claimQuery.ts"), /export const claimQueryService: ClaimQueryService = mockClaimQueryService/);
  });
});
