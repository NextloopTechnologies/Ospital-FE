import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { CLAIM_SEARCH_PLACEHOLDER, findExactClaim, noClaimText, searchClaims } from "@/lib/claimSearch";

const root = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");

const claim = (refNumber: string, status = "PENDING") => ({ refNumber, status });
const rows = [claim("CLM-2026-00120"), claim("CLM-2026-0012"), claim("CLM-2026-0099", "DRAFT")];

/** a list service that answers each call with the next response and remembers the queries */
function service(...responses: { data: ReturnType<typeof claim>[]; total?: number }[]) {
  const queries: Record<string, unknown>[] = [];
  const get = async (query: Record<string, unknown>) => {
    queries.push(query);
    const data = responses[queries.length - 1];
    if (!data) throw new Error("no answer");
    return { status: 200, data };
  };
  return { get, queries };
}
const query = { skip: 0, take: 2, sortBy: "createdAt", status: "PENDING", patientName: "t", hospitalName: "t", refNumber: "t" };

describe("exact claim number", () => {
  it("matches the whole number only, ignoring case and outer spaces", () => {
    assert.equal(findExactClaim(rows, "  clm-2026-0012 ")?.refNumber, "CLM-2026-0012");
    assert.equal(findExactClaim(rows, "CLM-2026"), null);
    assert.equal(findExactClaim(rows, "CLM-9999"), null);
    assert.equal(findExactClaim(rows, "   "), null);
  });
  it("never opens a draft", () => {
    assert.equal(findExactClaim(rows, "CLM-2026-0099"), null);
  });
});

describe("searching", () => {
  it("returns the filtered page and no match for part of a number", async () => {
    const s = service({ data: rows, total: 3 });
    const result = await searchClaims(s.get, query, "CLM-2026");
    assert.deepEqual(result, { rows, total: 3, exact: null });
    assert.equal(s.queries.length, 1);
  });
  it("finds an exact number that is not on the first page, keeping the filters", async () => {
    const s = service({ data: [rows[0]], total: 2 }, { data: rows, total: 3 });
    const result = await searchClaims(s.get, query, "CLM-2026-0012");
    assert.equal(result?.exact?.refNumber, "CLM-2026-0012");
    assert.deepEqual(result?.rows, [rows[0]]);
    assert.deepEqual(s.queries[1], { skip: 0, take: 100, sortBy: "createdAt", status: "PENDING", refNumber: "CLM-2026-0012" });
  });
  it("asks once when there is no term to match", async () => {
    const s = service({ data: [rows[0]], total: 20 });
    assert.equal((await searchClaims(s.get, {}, ""))?.exact, null);
    assert.equal(s.queries.length, 1);
  });
  it("keeps the list when the extra lookup fails", async () => {
    const s = service({ data: [rows[0]], total: 2 });
    assert.deepEqual(await searchClaims(s.get, query, "CLM-2026-0012"), { rows: [rows[0]], total: 2, exact: null });
  });
});

describe("texts", () => {
  it("names what was searched", () => {
    assert.equal(CLAIM_SEARCH_PLACEHOLDER, "Search by claim number");
    assert.equal(noClaimText("CLM-9999"), "No claim found for CLM-9999");
  });
});

describe("Claims list wiring (source)", () => {
  const list = read("app/(desk)/claims/ClaimsContent.tsx");
  const table = read("components/DataTable.tsx");
  it("keeps patient and hospital search, with the filters and sorting", () => {
    assert.match(list, /query\.patientName = term;\s+query\.hospitalName = term;\s+query\.refNumber = term;/);
    assert.match(list, /sortBy: "createdAt"/);
    assert.match(list, /const term = searchData\.debouncedSearchTerm\.trim\(\);/);
  });
  it("ignores late answers and does not repeat an unchanged search", () => {
    assert.match(list, /if \(request !== latestRequest\.current\) return;/);
    assert.match(list, /prev\[name\] === value \? prev :/);
  });
  it("opens the exact claim through the existing View action, only while the box still holds that term", () => {
    assert.match(table, /openClaimForView\(searchResult\.exact, stillWanted\)/);
    assert.match(table, /typedTerm\.current === searchResult\.term/);
    assert.match(table, /router\.push\(`\/claims\/\$\{encodeURIComponent\(row\?\.refNumber\)\}\/detail`\)/);
  });
  it("says not found only after the search for the current text has answered", () => {
    assert.match(table, /const notFound = !loading && !!searchResult\?\.term && searchResult\.term === searchTerm\.trim\(\);/);
    assert.match(table, /\{noClaimText\(searchResult!\.term\)\}/);
  });
});
