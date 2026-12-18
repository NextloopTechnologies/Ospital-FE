import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { NOT_SET, formatDate, formatINR, isMissing, textOrNotSet, timeLeft } from "@/lib/format";
import { deriveSteps, sortDocumentsNewestFirst } from "@/lib/claimWorkflow";
import { buildDemoClaim, buildSparseClaim, MOCK_DOCUMENTS } from "@/mocks/claimDetail";
import { claimDetailService } from "@/services/claimDetail";
import { StatusType } from "@/types/claims";
import ClaimHeaderCard from "@/components/claim-detail/ClaimHeaderCard";
import ClaimInfoCard, { claimInfoFields } from "@/components/claim-detail/ClaimInfoCard";
import ClaimStatusCard from "@/components/claim-detail/ClaimStatusCard";
import ClaimDocumentsCard, { documentOpenMode } from "@/components/claim-detail/ClaimDocumentsCard";
import ClaimDetailPage, { DOCUMENTS_TAB, claimTabLabels } from "@/components/claim-detail/ClaimDetailPage";

const root = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");
const render = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);

const NOW = new Date(2026, 11, 4, 10, 0, 0);
const demo = () => buildDemoClaim("c1", NOW);

describe("formatting", () => {
  it("formats dates as DD MMM YYYY", () => {
    assert.equal(formatDate("2026-11-28"), "28 Nov 2026");
    assert.equal(formatDate("2026-12-04T10:42:00"), "04 Dec 2026");
    assert.equal(formatDate(new Date(2026, 0, 5).toISOString()), "05 Jan 2026");
  });

  it("formats rupees with Indian grouping", () => {
    assert.equal(formatINR(180000), "₹1,80,000");
    assert.equal(formatINR(1234567), "₹12,34,567");
    assert.equal(formatINR(999), "₹999");
    assert.equal(formatINR(0), "₹0");
    assert.equal(formatINR("250000"), "₹2,50,000");
    assert.equal(formatINR(1500.5), "₹1,500.50");
  });

  it("shows Not set for missing or unusable values, never null or undefined", () => {
    for (const value of [null, undefined, "", "   "]) {
      assert.equal(isMissing(value), true);
      assert.equal(textOrNotSet(value), NOT_SET);
      assert.equal(formatDate(value), NOT_SET);
      assert.equal(formatINR(value), NOT_SET);
    }
    assert.equal(formatDate("not a date"), NOT_SET);
    assert.equal(formatINR("abc"), NOT_SET);
    assert.equal(textOrNotSet("  Dr. Rao "), "Dr. Rao");
  });

  it("describes the time left, and an expired or missing limit", () => {
    const at = (ms: number) => new Date(NOW.getTime() + ms).toISOString();
    assert.deepEqual(timeLeft(at(24 * 60000), NOW), { text: "24 min left", state: "soon" });
    assert.deepEqual(timeLeft(at(30000), NOW), { text: "Less than 1 min left", state: "soon" });
    assert.deepEqual(timeLeft(at(125 * 60000), NOW), { text: "2 h 5 min left", state: "ok" });
    assert.deepEqual(timeLeft(at(3 * 3600000), NOW), { text: "3 h left", state: "ok" });
    assert.deepEqual(timeLeft(at(50 * 3600000), NOW), { text: "2 days left", state: "ok" });
    assert.deepEqual(timeLeft(at(-1000), NOW), { text: "Time limit passed", state: "expired" });
    assert.equal(timeLeft(null, NOW), null);
    assert.equal(timeLeft("garbage", NOW), null);
  });
});

describe("workflow steps", () => {
  it("marks steps completed, current and not started from the data", () => {
    const steps = deriveSteps(demo().workflow);
    assert.deepEqual(steps.map((s) => s.state), ["completed", "current", "upcoming", "upcoming", "upcoming"]);
    assert.deepEqual(steps.map((s) => s.label), ["Pre-Auth", "Enhancement", "Discharge", "Settlement", "Settled"]);
    assert.equal(steps[0].note, "Approved on 28 Nov. Approved amount ₹1,80,000.");
    assert.equal(steps[1].note, "Query open. TPA asked for more papers on 4 Dec, 10:42.");
    assert.equal(steps[2].note, "Not started");
  });

  it("follows the current stage instead of a fixed step", () => {
    const base = demo().workflow!;
    const atDischarge = deriveSteps({ ...base, currentStage: "DISCHARGE" });
    assert.deepEqual(atDischarge.map((s) => s.state), ["completed", "completed", "current", "upcoming", "upcoming"]);
    const atStart = deriveSteps({ ...base, currentStage: "PRE_AUTH" });
    assert.deepEqual(atStart.map((s) => s.state), ["current", "upcoming", "upcoming", "upcoming", "upcoming"]);
  });

  it("completes every step when the claim is closed, and starts none when the workflow is unknown", () => {
    assert.ok(deriveSteps({ ...demo().workflow!, closed: true }).every((s) => s.state === "completed"));
    assert.ok(deriveSteps(null).every((s) => s.state === "upcoming" && s.note === "Not started"));
  });

  it("gives a plain note when the data has none", () => {
    const steps = deriveSteps({ currentStage: "DISCHARGE", notes: {}, autoSteps: [] });
    assert.equal(steps[0].note, "Completed");
    assert.equal(steps[2].note, "In progress");
  });

  it("flags only the steps the data names as automatic", () => {
    const auto = deriveSteps(demo().workflow).filter((s) => s.auto).map((s) => s.key);
    assert.deepEqual(auto, ["DISCHARGE"]);
    assert.equal(deriveSteps({ ...demo().workflow!, autoSteps: [] }).some((s) => s.auto), false);
  });
});

describe("documents", () => {
  it("sorts newest first and keeps the order of equal dates", () => {
    const sorted = sortDocumentsNewestFirst(MOCK_DOCUMENTS);
    assert.deepEqual(sorted.slice(0, 5).map((d) => d.fileName), [
      "tpa-query-letter.pdf",
      "enhancement-request.docx",
      "pre-auth-form.pdf",
      "clinic-paper.jpg",
      "blood-report.pdf",
    ]);
    assert.equal(sortDocumentsNewestFirst([{ ...MOCK_DOCUMENTS[0], id: "x", date: null }, MOCK_DOCUMENTS[3]])[0].id, "d4");
  });

  it("shows the latest five of the real total, with a See all link", () => {
    const out = render(h(ClaimDocumentsCard, { documents: demo().documents, onSeeAll: () => {} }));
    assert.match(out, /Documents \(12\)/);
    assert.match(out, /Showing 5 of 12\./);
    assert.match(out, /See all documents/);
    assert.equal((out.match(/<tr data-slot="table-row"/g) ?? []).length, 1 + 5);
    assert.doesNotMatch(out, /insurance-card\.jpg/);
    for (const stage of ["Pre-Auth", "Enhancement", "Query"]) assert.match(out, new RegExp(`>${stage}<`));
    assert.match(out, /28 Nov 2026/);
    assert.match(out, />Not set</);
  });

  it("follows the data: the count and the rows change with it", () => {
    const three = demo().documents.slice(0, 3);
    const out = render(h(ClaimDocumentsCard, { documents: three, onSeeAll: () => {} }));
    assert.match(out, /Documents \(3\)/);
    assert.match(out, /Showing 3 of 3\./);
    assert.doesNotMatch(out, /See all documents/);
  });

  it("shows every document when there is no limit", () => {
    const out = render(h(ClaimDocumentsCard, { documents: demo().documents, limit: Infinity }));
    assert.match(out, /Showing 12 of 12\./);
    assert.match(out, /insurance-card\.jpg/);
  });

  it("shows an empty message and no counter line when there are no documents", () => {
    const out = render(h(ClaimDocumentsCard, { documents: [] }));
    assert.match(out, /Documents \(0\)/);
    assert.match(out, /No documents uploaded yet\./);
    assert.doesNotMatch(out, /Showing/);
  });

  it("opens a file by its type, and says so when there is no link yet", () => {
    const doc = { id: "1", fileName: "a.pdf", stage: "PRE_AUTH", documentType: null, date: null } as const;
    assert.equal(documentOpenMode({ ...doc }), "unavailable");
    assert.equal(documentOpenMode({ ...doc, url: "https://x/a.pdf" }), "tab");
    assert.equal(documentOpenMode({ ...doc, fileName: "scan.JPG", url: "https://x/scan.JPG" }), "image");
  });

  it("keeps long file names inside the table", () => {
    const long = { ...MOCK_DOCUMENTS[0], id: "long", fileName: "a".repeat(200) + ".pdf" };
    const out = render(h(ClaimDocumentsCard, { documents: [long] }));
    assert.match(out, /truncate/);
    assert.match(out, new RegExp(`title="a{200}\\.pdf"`));
  });
});

describe("header card", () => {
  const out = render(h(ClaimHeaderCard, { claim: demo(), updating: false, onUpdate: async () => true, now: NOW }));

  it("shows the patient, the identifiers and the three chips", () => {
    assert.match(out, />Sunita Patil</);
    assert.match(out, /PN-20418 · ID25326001 · Pune Pilot Hospital A/);
    assert.match(out, /Claim details/);
    assert.match(out, />Pre-auth sent</);
    assert.match(out, />PM-JAY</);
    assert.match(out, /Payer decision · 24 min left/);
  });

  it("has the Change Status dropdown and the Update Claim button", () => {
    assert.match(out, /aria-label="Change status"/);
    assert.match(out, /Change Status/);
    assert.match(out, />Update Claim</);
  });

  it("disables the update button while saving", () => {
    const busy = render(h(ClaimHeaderCard, { claim: demo(), updating: true, onUpdate: async () => true, now: NOW }));
    assert.match(busy, /<button[^>]*disabled[^>]*>(?:(?!<\/button>).)*Update Claim/s);
    assert.match(busy, /aria-busy="true"/);
  });

  it("leaves out chips and ids that the data does not have", () => {
    const sparse = render(h(ClaimHeaderCard, { claim: buildSparseClaim("s"), updating: false, onUpdate: async () => true, now: NOW }));
    assert.doesNotMatch(sparse, /Payer decision/);
    assert.doesNotMatch(sparse, /PM-JAY|undefined|null/);
    assert.match(sparse, /Ravi Deshmukh/);
  });

  it("marks a passed time limit", () => {
    const late = { ...demo(), decisionDueAt: new Date(NOW.getTime() - 60000).toISOString() };
    assert.match(render(h(ClaimHeaderCard, { claim: late, updating: false, onUpdate: async () => true, now: NOW })), /Payer decision · Time limit passed/);
  });
});

describe("claim information card", () => {
  it("shows the eight fields in the agreed order", () => {
    assert.deepEqual(claimInfoFields(demo()), [
      { label: "Hospital", value: "Pune Pilot Hospital A" },
      { label: "TPA", value: "TPA One" },
      { label: "Insurance company", value: "Insurer A" },
      { label: "Admission date", value: "28 Nov 2026" },
      { label: "Doctor", value: "Dr. Rajesh Panda" },
      { label: "Diagnosis", value: "Cholelithiasis" },
      { label: "Approved amount", value: "₹1,80,000" },
      { label: "Assignee", value: "Asha Verma" },
    ]);
  });

  it("shows Not set for every missing value", () => {
    assert.ok(claimInfoFields(buildSparseClaim("s")).every((f) => f.value === NOT_SET));
    assert.doesNotMatch(render(h(ClaimInfoCard, { claim: buildSparseClaim("s") })), /undefined|null/);
  });

  it("wraps long values and uses four columns on desktop", () => {
    const out = render(h(ClaimInfoCard, { claim: { ...demo(), diagnosis: "x".repeat(300) } }));
    assert.match(out, /lg:grid-cols-4/);
    assert.match(out, /break-words/);
  });
});

describe("claim status card", () => {
  const out = render(h(ClaimStatusCard, { workflow: demo().workflow }));

  it("shows five steps with their state", () => {
    assert.equal((out.match(/<li /g) ?? []).length, 5);
    assert.match(out, /Pre-Auth<span class="sr-only"> \(Completed\)/);
    assert.match(out, /Enhancement<span class="sr-only"> \(Current step\)/);
    assert.match(out, /Settled<span class="sr-only"> \(Not started\)/);
    assert.equal((out.match(/aria-current="step"/g) ?? []).length, 1);
    assert.match(out, /bg-success/);
    assert.match(out, /bg-warning/);
  });

  it("shows Now and Next, and the Auto badge only where the data says so", () => {
    assert.match(out, /<strong>Now:<\/strong> Query raised by TPA One on the enhancement request\./);
    assert.match(out, /<strong>Next:<\/strong> Reply to the query\./);
    assert.match(out, /At discharge the approval request is prepared and the three-hour clock starts\./);
    assert.equal((out.match(/>Auto</g) ?? []).length, 2);
    const none = render(h(ClaimStatusCard, { workflow: { ...demo().workflow!, next: { text: "Reply." }, autoSteps: [] } }));
    assert.equal((none.match(/>Auto</g) ?? []).length, 0);
  });

  it("handles a missing Now / Next", () => {
    const partial = render(h(ClaimStatusCard, { workflow: { ...demo().workflow!, now: null, next: null } }));
    assert.match(partial, /Now:<\/strong> Not set/);
    assert.doesNotMatch(partial, /undefined|null/);
  });

  it("shows an empty message when there is no workflow", () => {
    assert.match(render(h(ClaimStatusCard, { workflow: null })), /No workflow information yet/);
  });

  it("stays readable on tablet (three columns, five on desktop)", () => {
    assert.match(out, /sm:grid-cols-3 lg:grid-cols-5/);
  });
});

describe("tabs and page", () => {
  it("has the seven tabs with counts", () => {
    assert.deepEqual(claimTabLabels(demo()), [
      "Details",
      "Comments and history",
      "Query (2)",
      "Reconsideration",
      "Discharge",
      "Settlement",
      "Documents (12)",
    ]);
    assert.equal(claimTabLabels({ queryCount: 0, documents: [] })[2], "Query");
    assert.equal(claimTabLabels({ queryCount: 0, documents: [] })[DOCUMENTS_TAB], "Documents (0)");
  });

  it("shows a loading state first", () => {
    const out = render(h(ClaimDetailPage, { claimId: "c1" }));
    assert.match(out, /role="status"[^>]*aria-label="Loading claim details"/);
  });

  it("switches tabs and opens Documents from See all (source)", () => {
    const src = read("components/claim-detail/ClaimDetailPage.tsx");
    assert.match(src, /useState\(0\)/);
    assert.match(src, /onSeeAll=\{\(\) => setActiveTab\(DOCUMENTS_TAB\)\}/);
    assert.match(src, /onTabChange=\{setActiveTab\}/);
    assert.match(src, /Try again/);
    assert.match(src, /role="alert"/);
  });
});

describe("mock service", () => {
  it("returns a claim for any id and keeps the id", async () => {
    const claim = await claimDetailService.getClaimDetail("svc-1");
    assert.equal(claim.id, "svc-1");
    assert.equal(claim.documents.length, 12);
  });

  it("fails for the error scenario and returns sparse data for the sparse scenario", async () => {
    await assert.rejects(claimDetailService.getClaimDetail("scenario-error-1"), /did not respond/);
    const sparse = await claimDetailService.getClaimDetail("scenario-sparse-1");
    assert.equal(sparse.documents.length, 0);
    assert.equal(sparse.workflow, null);
  });

  it("updates the status and remembers it, and refuses a status that is not allowed", async () => {
    await claimDetailService.getClaimDetail("svc-2");
    const updated = await claimDetailService.updateClaim("svc-2", { status: StatusType.QUERY_REPLY_SENT });
    assert.equal(updated.statusType, StatusType.QUERY_REPLY_SENT);
    assert.equal(updated.statusLabel, "Query Reply Sent");
    assert.equal((await claimDetailService.getClaimDetail("svc-2")).statusType, StatusType.QUERY_REPLY_SENT);
    await assert.rejects(claimDetailService.updateClaim("svc-2", { status: StatusType.SETTLED }), /not allowed/);
  });

  it("stops when aborted", async () => {
    const controller = new AbortController();
    const pending = claimDetailService.getClaimDetail("svc-3", { signal: controller.signal });
    controller.abort();
    await assert.rejects(pending, { name: "AbortError" });
  });
});

describe("structure and styling guards", () => {
  const dir = "components/claim-detail";
  const files = readdirSync(new URL(`../${dir}/`, import.meta.url));

  it("keeps mock data out of the components (they use the service only)", () => {
    for (const file of files) {
      const src = read(`${dir}/${file}`);
      assert.doesNotMatch(src, /@\/mocks|claimDetail\.mock|buildDemoClaim|Sunita|Rajesh/, file);
    }
    assert.match(read("services/claimDetail.ts"), /export const claimDetailService: ClaimDetailService = mockClaimDetailService/);
  });

  it("uses theme tokens only: no hex colours or old palette classes", () => {
    for (const file of files) {
      const src = read(`${dir}/${file}`);
      assert.doesNotMatch(src, /#[0-9a-fA-F]{3,8}\b/, file);
      assert.doesNotMatch(src, /\b(?:text|bg|border)-(?:gray|blue|slate|red|green|yellow|amber|orange)-\d/, file);
    }
  });

  it("leaves the existing claim page and the Claims list alone", () => {
    assert.match(read("app/(desk)/claims/[id]/page.tsx"), /ClaimWorkspace/);
    assert.doesNotMatch(read("app/(desk)/claims/ClaimsContent.tsx"), /\/detail/);
    assert.match(read("app/(desk)/claims/[id]/detail/page.tsx"), /ClaimDetailPage/);
  });

  it("does not call the real claim API or invent an endpoint", () => {
    for (const file of ["services/claimDetail.ts", "services/claimDetail.mock.ts", "mocks/claimDetail.ts"]) {
      assert.doesNotMatch(read(file), /axios|api\.(get|post|put|patch)|fetch\(/, file);
    }
  });
});
