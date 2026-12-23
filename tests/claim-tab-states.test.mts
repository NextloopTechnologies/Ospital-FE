import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import EmptyState from "@/components/claim-detail/EmptyState";
import TabLoadingState from "@/components/claim-detail/TabLoadingState";
import TabErrorState from "@/components/claim-detail/TabErrorState";
import { noQueryText } from "@/components/claim-detail/ClaimQueryTab";
import { NO_PAYMENT_TEXT, NO_PAYMENT_TITLE, PAYMENT_ADVICE_STAGE, PAYMENT_ADVICE_TYPE } from "@/lib/settlement";
import { claimSettlementService as settlement } from "@/services/claimSettlement";

const root = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");
const tab = (name: string) => read(`components/claim-detail/${name}.tsx`);
const render = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);

/** the element a component returns, searched for the first node with an onClick */
function clickHandler(node: any): (() => void) | undefined {
  if (!node || typeof node !== "object") return undefined;
  if (Array.isArray(node)) return node.map(clickHandler).find(Boolean);
  return node.props?.onClick ?? clickHandler(node.props?.children);
}

describe("EmptyState", () => {
  it("shows the title and text, and no button unless one is asked for", () => {
    const out = render(h(EmptyState, { title: "Nothing here", description: "It appears later." }));
    assert.match(out, /<h2[^>]*>Nothing here<\/h2>/);
    assert.ok(out.includes("It appears later."));
    assert.doesNotMatch(out, /<button/);
  });
  it("shows the action and calls it", () => {
    let calls = 0;
    const props = { title: "No payment yet", actionLabel: "Upload payment advice", onAction: () => void calls++ };
    assert.match(render(h(EmptyState, props)), /<button[^>]*>Upload payment advice<\/button>/);
    clickHandler(EmptyState(props))?.();
    assert.equal(calls, 1);
  });
  it("disables the button while the action runs", () => {
    const out = render(h(EmptyState, { title: "t", actionLabel: "Go", actionLoading: true }));
    assert.match(out, /<button[^>]*disabled=""[^>]*aria-busy="true"/);
  });
});

describe("TabLoadingState", () => {
  it("announces the loading and hides the bars, which get shorter", () => {
    const out = render(h(TabLoadingState, { label: "Loading queries" }));
    assert.match(out, /role="status" aria-label="Loading queries"/);
    assert.match(out, /aria-hidden="true"/);
    const widths = [...out.matchAll(/w-\[(\d+)%\]/g)].map((m) => Number(m[1]));
    assert.equal(widths.length, 9);
    assert.deepEqual(widths, [...widths].sort((a, b) => b - a));
  });
});

describe("TabErrorState", () => {
  it("names the tab and retries", () => {
    let calls = 0;
    const props = { tabName: "Settlement", onRetry: () => void calls++ };
    const out = render(h(TabErrorState, props));
    assert.match(out, /role="alert"/);
    assert.ok(out.includes("Couldn&#x27;t load this tab"));
    assert.ok(out.includes("Something went wrong while opening Settlement. Your work is kept. Try again."));
    clickHandler(TabErrorState(props))?.();
    assert.equal(calls, 1);
  });
});

describe("every tab uses the shared states (source)", () => {
  const tabs: [string, string, string][] = [
    ["ClaimQueryTab", "Query", "q.reload"],
    ["ClaimReconsiderationTab", "Reconsideration", "r.reload"],
    ["ClaimDischargeTab", "Discharge", "d.reload"],
    ["ClaimSettlementTab", "Settlement", "s.reload"],
    ["ClaimDocumentsTab", "Documents", "d.reload"],
    ["ClaimHistoryTab", "Comments and history", "feed.reload"],
  ];
  for (const [file, name, retry] of tabs)
    it(`${name}: loading, error with its own retry, and empty`, () => {
      const src = tab(file);
      assert.match(src, /<TabLoadingState label="Loading [^"]+" \/>/);
      assert.ok(src.includes(`<TabErrorState tabName="${name}" onRetry={${retry}} />`));
      assert.match(src, /<EmptyState/);
      assert.doesNotMatch(src, /animate-pulse|We could not load the (queries|comments|rejection|discharge|settlement|documents)\./);
    });
  it("Details: only the Details tab shows a failed reload, and the header and tabs stay", () => {
    const page = tab("ClaimDetailPage");
    assert.match(page, /activeTab === 0 && detailsState === "error" && <TabErrorState tabName="Details"/);
    assert.match(page, /activeTab === 0 && detailsState === "loading" && <TabLoadingState/);
    assert.match(page, /\{claim && \(/);
    assert.match(page, /state === "error" && !claim && \(/);
  });
});

describe("work is kept", () => {
  it("keeps the comment box mounted while the feed loads or fails (source)", () => {
    const src = tab("ClaimHistoryTab");
    assert.match(src, /status !== "ready" && "hidden"/);
    assert.match(src, /<CommentComposer claimId=\{claimId\}/);
    assert.doesNotMatch(src, /status === "ready" && \(?\s*<CommentComposer/);
  });
  it("keeps waiting uploads on the page, and a failed refresh keeps the list (source)", () => {
    assert.match(tab("ClaimDetailPage"), /useClaimDocuments\(claimId/);
    assert.match(read("components/claim-detail/useClaimDocuments.ts"), /current === "ready" \? current : "error"/);
  });
});

describe("empty state texts", () => {
  it("names the claim's payer for a query", () => {
    assert.equal(noQueryText("TPA One"), "When TPA One asks for more details, the question and what to send appear here.");
    assert.match(noQueryText(null), /^When the insurer asks/);
    assert.doesNotMatch(tab("ClaimQueryTab"), /TPA One/);
  });
  it("matches the Settlement design", () => {
    assert.equal(NO_PAYMENT_TITLE, "No payment yet");
    assert.equal(NO_PAYMENT_TEXT, "When the insurer pays, upload the payment advice. The money is matched to this claim and every deduction is listed.");
  });
});

describe("payment advice", () => {
  it("opens the file picker from the empty state and uploads through the Documents upload (source)", () => {
    const src = tab("ClaimSettlementTab");
    assert.match(src, /onAction=\{\(\) => fileInput\.current\?\.click\(\)\}/);
    assert.match(src, /void advice\?\.upload\(file\)/);
    assert.match(tab("ClaimDetailPage"), /usePaymentAdvice\(claimId, \{ uploadDocument: documents\.uploadDocument \}\)/);
    const hook = read("components/claim-detail/usePaymentAdvice.ts");
    assert.match(hook, /checkSelection\(\[file\], \[\]\)/);
    assert.match(hook, /if \(busyRef\.current\) return false;/);
    assert.equal(PAYMENT_ADVICE_STAGE, "DISCHARGE");
    assert.equal(PAYMENT_ADVICE_TYPE, "Payment advice");
  });
  it("adds the payment once, so the empty state goes away", async () => {
    const claim = "scenario-no-payment-advice";
    assert.equal((await settlement.getSettlement(claim)).payments.length, 0);
    const advice = { id: "doc-advice", fileName: "advice.pdf", url: null };
    await settlement.recordPaymentAdvice(claim, advice);
    await settlement.recordPaymentAdvice(claim, advice);
    const after = await settlement.getSettlement(claim);
    assert.equal(after.payments.length, 1);
    assert.deepEqual(after.payments[0].advice, advice);
  });
  it("keeps the claim without a payment when matching fails", async () => {
    await assert.rejects(settlement.recordPaymentAdvice("scenario-advice-error", { id: "x", fileName: "a.pdf", url: null }), /could not be matched/);
  });
});
