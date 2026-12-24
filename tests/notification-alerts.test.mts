import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { toast } from "sonner";

import { announceAction, createAlertTracker, registerAlertRefresh, showAlerts } from "@/lib/notificationAlerts";

const root = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");
const item = (id: string, message = `message ${id}`, isRead = false) => ({ id, message, isRead });
const messages = () => toast.getHistory().map((t) => ("title" in t ? t.title : undefined));

describe("which notifications pop up", () => {
  it("shows only unread ones that arrive after the first list, once each", () => {
    const next = createAlertTracker();
    assert.deepEqual(next([item("a")]), []);
    assert.deepEqual(next([item("b"), item("c", "read", true), item("a")]), [item("b")]);
    assert.deepEqual(next([item("b"), item("a")]), []);
  });
  it("keeps the backend's text exactly, with its line breaks", () => {
    const text = "Claim CLM-1 updated.\n\nBy: Admin\n  Status: Approved";
    showAlerts([item("multi", text)]);
    assert.ok(messages().includes(text));
  });
});

describe("after an action", () => {
  it("uses the backend's notification and not the fallback", async () => {
    const off = registerAlertRefresh(async () => showAlerts([item("n1", "Assigned by the backend")]));
    await announceAction("local assign text");
    off();
    assert.ok(messages().includes("Assigned by the backend"));
    assert.ok(!messages().includes("local assign text"));
  });
  it("shows the fallback when there is none, or the list cannot be read", async () => {
    const off = registerAlertRefresh(async () => {});
    await announceAction("fallback one");
    off();
    const offFailing = registerAlertRefresh(async () => {
      throw new Error("offline");
    });
    await announceAction("fallback two");
    offFailing();
    assert.ok(messages().includes("fallback one"));
    assert.ok(messages().includes("fallback two"));
  });
  it("shows nothing without a fallback", async () => {
    const before = messages().length;
    await announceAction();
    assert.equal(messages().length, before);
  });
});

describe("wiring (source)", () => {
  it("reads alerts from the bell's own notification list", () => {
    const src = read("components/NotificationPopover.tsx");
    assert.match(src, /showAlerts\(newAlerts\.current\(res\.data\.data \?\? \[\]\)\)/);
    assert.match(src, /registerAlertRefresh\(\(\) => getNotifications\(true\)\)/);
  });
  it("keeps line breaks in pop-ups and in the bell", () => {
    assert.match(read("components/ui/sonner.tsx"), /title: "whitespace-pre-wrap \[overflow-wrap:anywhere\]"/);
    assert.equal(read("components/NotificationPopover.tsx").match(/whitespace-pre-wrap break-words/g)?.length, 2);
  });
  it("announces each admin action only where it succeeded", () => {
    const uses: [string, number][] = [
      ["components/AssigneeDropdown.tsx", 1],
      ["components/ClaimWorkspace.tsx", 1], // the popup forms announce their own save
      ["components/EditClaimForm.tsx", 1],
      ["app/(desk)/newClaim/NewClaimsContent.tsx", 2],
      ["components/CreateEnhancementPopup.tsx", 2],
      ["components/CreateQueryPopup.tsx", 2],
      ["components/CreateDischargePopup.tsx", 1],
      ["components/CreateSettlementPopup.tsx", 1],
      ["components/CreateUser.tsx", 2],
      ["app/(desk)/claims/ClaimsContent.tsx", 1],
      ["app/(desk)/settlements/SettlementsContent.tsx", 1],
      ["app/(desk)/user/UserTableContent.tsx", 1],
      ["app/(desk)/patients/page.tsx", 3],
      ["components/Comments.tsx", 1],
    ];
    for (const [file, count] of uses) {
      const src = read(file);
      assert.equal(src.match(/void announceAction\(/g)?.length, count, file);
      assert.match(src, /import \{ announceAction \} from "@\/lib\/notificationAlerts";/, file);
      assert.doesNotMatch(src, /catch[^{]*\{\s*void announceAction/, file);
    }
  });
});
