import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { MAX_SUGGESTIONS, matchDoctors, uniqueDoctorNames } from "@/lib/doctorSuggestions";
import { isDraftFilled } from "@/lib/claimDraft";
import { startOfTodayISO } from "@/lib/utils";
import PatientSearch from "@/components/PatientSearch";
import DoctorAutocomplete from "@/components/DoctorAutocomplete";

const root = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");
const render = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);
const noop = () => {};
const form = read("components/CreateClaim.tsx");

const patientProps = { id: "claim-patient", term: "", onTermChange: noop, search: async () => [], selectedName: "", onSelect: noop, onClear: noop, onAddNew: noop };

describe("patient search", () => {
  it("shows a box, a Search button and no results until a search", () => {
    const out = render(h(PatientSearch, { ...patientProps, term: "Sun" }));
    assert.match(out, /id="claim-patient"/);
    assert.match(out, />Search<\/button>/);
    assert.doesNotMatch(out, /Matching patients|No patients found/);
    assert.match(out, /Add New Patient/);
  });
  it("cannot search for nothing", () => {
    assert.match(render(h(PatientSearch, { ...patientProps, term: "   " })), /<button[^>]*disabled=""[^>]*>(?:(?!<\/button>).)*Search<\/button>/);
  });
  it("shows the chosen patient with a way to change", () => {
    const out = render(h(PatientSearch, { ...patientProps, selectedName: "Sunita Patil" }));
    assert.match(out, /value="Sunita Patil"/);
    assert.match(out, />Change<\/button>/);
  });
  it("searches only from the button or Enter (source)", () => {
    const src = read("components/PatientSearch.tsx");
    assert.equal(src.match(/void runSearch\(\)/g)?.length, 2);
    assert.doesNotMatch(src, /useEffect|setTimeout/);
  });
  it("is what the new form uses, with the existing patient service (source)", () => {
    assert.match(form, /\{aiEnabled \? patientSearch : patientSelect\}/);
    assert.match(form, /getPatientsByDropdownParams\(query\)/);
    assert.match(form, /if \(aiEnabled\) return; \/\/ the new form searches only when asked/);
  });
});

describe("doctor suggestions", () => {
  const names = uniqueDoctorNames(["Dr. Meera Iyer", "DR.  meera iyer", "Dr. ", "", null, "Rajesh Panda", "Dr. Drishti Shah"]);
  it("lists each doctor once and skips empty names", () => {
    assert.deepEqual(names, ["Dr. Meera Iyer", "Rajesh Panda", "Dr. Drishti Shah"]);
  });
  it("matches what was typed, with or without Dr.", () => {
    assert.deepEqual(matchDoctors(names, "mee"), ["Dr. Meera Iyer"]);
    assert.deepEqual(matchDoctors(names, "DR. pan"), ["Rajesh Panda"]);
    assert.deepEqual(matchDoctors(names, "dri"), ["Dr. Drishti Shah"]);
  });
  it("suggests nothing for an empty box, no match, or the name already chosen", () => {
    for (const typed of ["", "DR. ", "zzz", "Dr. Meera Iyer"]) assert.deepEqual(matchDoctors(names, typed), [], typed);
  });
  it("limits the list", () => {
    assert.equal(matchDoctors(Array.from({ length: 20 }, (_, i) => `Dr. Rao ${i}`), "rao").length, MAX_SUGGESTIONS);
  });
  it("is a combobox that keeps the field's id, with a clear button once a name is typed", () => {
    const out = render(h(DoctorAutocomplete, { id: "claim-doctor", value: "Dr. Me", onChange: noop }));
    assert.match(out, /role="combobox"/);
    assert.match(out, /id="claim-doctor"/);
    assert.match(out, /Clear doctor name/);
    assert.doesNotMatch(render(h(DoctorAutocomplete, { value: "DR. ", onChange: noop })), /Clear doctor name/);
  });
  it("uses names from the existing claims list, not sample data (source)", () => {
    const src = read("services/doctors.ts");
    assert.match(src, /getClaimsByParams\(query\)/);
    assert.doesNotMatch(src, /mock|api\.(get|post)/i);
  });
});

describe("admission date", () => {
  it("starts as today on a new claim", () => {
    assert.equal(new Date(startOfTodayISO()).toDateString(), new Date().toDateString());
    assert.match(read("app/(desk)/newClaim/NewClaimsContent.tsx"), /dateOfAdmission: startOfTodayISO\(\)/);
  });
  it("accepts a future date and still needs a real one", () => {
    const next = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    assert.equal(isDraftFilled({ dateOfAdmission: next }, "admittedOn"), true);
    assert.equal(isDraftFilled({ dateOfAdmission: "" }, "admittedOn"), false);
    assert.equal(isDraftFilled({ dateOfAdmission: "31-31-2026" }, "admittedOn"), false);
  });
  it("does not block future days in the picker (source)", () => {
    const picker = form.slice(form.indexOf("<DatePicker2"), form.indexOf('placeholder="dd-mm-yyyy"'));
    assert.doesNotMatch(picker, /disableFuture|disableBefore/);
  });
});

describe("description", () => {
  it("is not on the new form, and stays for existing claims (source)", () => {
    assert.match(form, /\{!aiEnabled && \(\s*<div className="mt-5">\s*\{showDescription/);
    assert.match(read("app/(desk)/newClaim/NewClaimsContent.tsx"), /description: "",/);
  });
});
