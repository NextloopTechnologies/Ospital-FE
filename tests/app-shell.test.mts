import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";

import {
  ALL_HOSPITALS,
  canSwitchHospital,
  formatRupees,
  hospitalScopeParams,
  resolveSelectedHospital,
} from "@/lib/hospitalSelection";
import { buildRoleMenus, getMenuForRole, getPageTitle, isNavActive } from "@/lib/shellNav";
import { MOCK_HOSPITALS } from "@/mocks/hospitals";
import api from "@/lib/axios";

const menus = [
  { role: "ADMIN", menu: [{ label: "Dashboard", path: "/" }, { label: "Claims", path: "/claims" }, { label: "Patients", path: "/patients" }] },
  { role: "HOSPITAL", menu: [{ label: "Claims", path: "/claims" }] },
];

describe("shell navigation", () => {
  it("returns the menu for a role and nothing for unknown roles", () => {
    assert.equal(getMenuForRole(menus, "HOSPITAL").length, 1);
    assert.deepEqual(getMenuForRole(menus, "NOPE"), []);
    assert.deepEqual(getMenuForRole(menus, null), []);
  });

  it("keeps a module active on its detail routes, and '/' only on itself", () => {
    assert.equal(isNavActive("/claims", "/claims"), true);
    assert.equal(isNavActive("/claims", "/claims/42"), true);
    assert.equal(isNavActive("/claims", "/claimsarchive"), false);
    assert.equal(isNavActive("/", "/claims"), false);
    assert.equal(isNavActive("/", "/"), true);
  });

  it("titles the header from the menu, including detail and new-claim routes", () => {
    const menu = getMenuForRole(menus, "ADMIN");
    assert.equal(getPageTitle(menu, "/"), "Dashboard");
    assert.equal(getPageTitle(menu, "/claims/42"), "Claims");
    assert.equal(getPageTitle(menu, "/newClaim"), "New Claim");
    assert.equal(getPageTitle(menu, "/unknown"), "");
  });
});

describe("hospital selection", () => {
  it("only admin roles can switch hospital", () => {
    assert.equal(canSwitchHospital("ADMIN"), true);
    assert.equal(canSwitchHospital("SUPER_ADMIN"), true);
    assert.equal(canSwitchHospital("HOSPITAL"), false);
    assert.equal(canSwitchHospital("HOSPITAL_MANAGER"), false);
    assert.equal(canSwitchHospital(undefined), false);
  });

  it("restores a saved hospital only if it still exists", () => {
    assert.equal(resolveSelectedHospital(MOCK_HOSPITALS, MOCK_HOSPITALS[1].id), MOCK_HOSPITALS[1].id);
    assert.equal(resolveSelectedHospital(MOCK_HOSPITALS, "deleted-hospital"), ALL_HOSPITALS);
    assert.equal(resolveSelectedHospital(MOCK_HOSPITALS, null), ALL_HOSPITALS);
  });

  it("scopes list requests to the selected hospital, and not at all for 'all'", () => {
    assert.deepEqual(hospitalScopeParams("h1"), { hospitalUserId: "h1" });
    assert.deepEqual(hospitalScopeParams(ALL_HOSPITALS), {});
    assert.deepEqual(hospitalScopeParams(undefined), {});
  });

  it("formats rupees with Indian grouping", () => {
    assert.equal(formatRupees(198000), "Rs 1,98,000");
  });
});

describe("hospitals service", () => {
  const original = process.env.NEXT_PUBLIC_USE_MOCK_API;
  const originalAdapter = api.defaults.adapter;
  let requests: any[] = [];

  beforeEach(() => {
    requests = [];
    api.defaults.adapter = async (config: any) => {
      requests.push(config);
      return {
        data: [{ id: 7, name: "Real Hospital" }, { id: 8, hospitalName: "Other" }, { name: "no id" }],
        status: 200,
        statusText: "OK",
        headers: {},
        config,
      } as any;
    };
  });
  afterEach(() => {
    api.defaults.adapter = originalAdapter;
    if (original === undefined) delete process.env.NEXT_PUBLIC_USE_MOCK_API;
    else process.env.NEXT_PUBLIC_USE_MOCK_API = original;
  });

  it("returns mock hospitals without calling the API when mocks are on", async () => {
    process.env.NEXT_PUBLIC_USE_MOCK_API = "true";
    const { getHospitals } = await import("@/services/hospitals");
    assert.deepEqual(await getHospitals(), MOCK_HOSPITALS);
    assert.equal(requests.length, 0);
  });

  it("maps the hospital-user dropdown to { id, name } when mocks are off", async () => {
    delete process.env.NEXT_PUBLIC_USE_MOCK_API;
    const { getHospitals } = await import("@/services/hospitals");
    assert.deepEqual(await getHospitals(), [
      { id: "7", name: "Real Hospital" },
      { id: "8", name: "Other" },
    ]);
    assert.equal(requests[0].url, "/users/dropdown");
    assert.equal(requests[0].params.role, "HOSPITAL");
  });

  it("claims summary changes with the selected hospital", async () => {
    const { getClaimsSummary } = await import("@/services/hospitals");
    const all = await getClaimsSummary("");
    const a = await getClaimsSummary("mock-hospital-a");
    const b = await getClaimsSummary("mock-hospital-b");
    assert.notDeepEqual(a, all);
    assert.notDeepEqual(a, b);
    assert.equal(a.totalClaims + b.totalClaims, all.totalClaims);
  });
});

describe("user display helpers", () => {
  it("builds two-letter initials from the first and last word", async () => {
    const { initialsOf } = await import("@/lib/userDisplay");
    assert.equal(initialsOf("Hemant Rajput"), "HR");
    assert.equal(initialsOf("Super Admin"), "SA");
    assert.equal(initialsOf("madonna"), "M");
    assert.equal(initialsOf("  Dr  A  K  Singh "), "DS");
    assert.equal(initialsOf(null), "?");
  });

  it("formats role names and the table range", async () => {
    const { roleLabel, showingRange } = await import("@/lib/userDisplay");
    assert.equal(roleLabel("SUPER_ADMIN"), "Super Admin");
    assert.equal(roleLabel("HOSPITAL_MANAGER"), "Hospital Manager");
    assert.equal(showingRange(1, 10, 8, 8), "Showing 1–8 of 8 claims");
    assert.equal(showingRange(2, 10, 10, 34), "Showing 11–20 of 34 claims");
    assert.equal(showingRange(1, 10, 0, 0), "");
  });
});

describe("buildRoleMenus", () => {
  it("keeps list order and drops the roles field", () => {
    const menus = buildRoleMenus(
      [
        { label: "A", path: "/a", roles: ["X", "Y"] },
        { label: "B", path: "/b", roles: ["Y"] },
      ],
      ["X", "Y"]
    );
    assert.deepEqual(menus[0].menu.map((m) => m.label), ["A"]);
    assert.deepEqual(menus[1].menu.map((m) => m.label), ["A", "B"]);
    assert.equal("roles" in menus[1].menu[0], false);
  });
});
