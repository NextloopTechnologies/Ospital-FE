import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { colors, contrastPairs, contrastRatio, onSolidNight, spacing } from "@/theme/tokens";
import { nextEnabledTab } from "@/lib/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/ui/field";
import { RadioGroup } from "@/components/ui/radio-group";
import { StatusChip, STATUS_TONE_ICONS, type StatusTone } from "@/components/ui/status-chip";
import { StatusPill } from "@/components/StatusPill";
import { Tabs } from "@/components/Tabs";
import FileDrag from "@/components/FileDrag";
import { Table, TableBody, TableEmpty, TableHead, TableHeader, TableRow, TableSkeletonRows, TableSortHead } from "@/components/ui/table";
import { DialogBody, DialogFooter, DialogHeader } from "@/components/ui/dialog";
import { Toaster, TOAST_CLASSES } from "@/components/ui/sonner";
import { STATUS_TONE } from "@/lib/claimStatus";
import { StatusType } from "@/types/claims";

const root = new URL("../", import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), "utf8");
const h = createElement;
const render = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);

// ---------------------------------------------------------------- tokens

// theme/tokens.ts name -> CSS variable in app/globals.css
const CSS_VARS: Record<string, string> = {
  primary: "--primary", primaryPressed: "--primary-pressed", primaryTint: "--primary-tint", link: "--link",
  page: "--page", surface: "--background", text: "--foreground", textSecondary: "--muted-foreground",
  controlBorder: "--input", divider: "--border", focus: "--focus",
  critical: "--critical", criticalBg: "--critical-bg", criticalText: "--critical-text",
  warning: "--warning", warningBg: "--warning-bg", warningText: "--warning-text",
  info: "--info", infoBg: "--info-bg", infoText: "--info-text",
  success: "--success", successBg: "--success-bg", successText: "--success-text",
  neutralBg: "--neutral-bg", neutralText: "--neutral-text",
};

function cssBlock(css: string, selector: string) {
  const start = css.indexOf(`${selector} {`);
  assert.ok(start >= 0, `${selector} block missing in globals.css`);
  return css.slice(start, css.indexOf("\n}", start));
}
const cssVar = (block: string, name: string) => block.match(new RegExp(`${name}:\\s*(#[0-9a-fA-F]{6})\\s*;`))?.[1]?.toLowerCase();

describe("theme tokens", () => {
  const css = read("app/globals.css").replace(/\r\n/g, "\n");

  for (const [theme, selector] of [["light", ":root"], ["night", ".dark"]] as const) {
    it(`globals.css ${theme} variables match theme/tokens.ts`, () => {
      const block = cssBlock(css, selector);
      for (const [token, variable] of Object.entries(CSS_VARS)) {
        const expected = (colors[theme] as Record<string, string>)[token].toLowerCase();
        assert.equal(cssVar(block, variable), expected, `${variable} (${token}) in ${selector}`);
      }
    });
  }

  it("keeps the approved teal brand colour", () => {
    assert.equal(colors.light.primary, "#00687D");
    assert.equal(cssVar(cssBlock(css, ":root"), "--primary"), "#00687d");
  });

  it("keeps the old --brand-primary name as an alias of the theme primary", () => {
    assert.match(css, /--brand-primary:\s*var\(--primary\)/);
  });

  it("uses a 4px spacing scale", () => {
    for (const value of Object.values(spacing)) assert.equal(value % 4, 0);
  });
});

// ---------------------------------------------------------------- accessibility: contrast

describe("WCAG AA contrast", () => {
  for (const theme of ["light", "night"] as const) {
    for (const pair of contrastPairs) {
      it(`${theme}: ${pair.name} >= ${pair.min}:1`, () => {
        const palette = colors[theme];
        const ratio = contrastRatio(palette[pair.fg], palette[pair.bg]);
        assert.ok(ratio >= pair.min, `${ratio.toFixed(2)}:1 is below ${pair.min}:1`);
      });
    }
  }

  it("light: white text on solid primary, pressed, critical, success and info is >= 4.5:1", () => {
    for (const bg of ["primary", "primaryPressed", "critical", "success", "info"] as const) {
      assert.ok(contrastRatio("#FFFFFF", colors.light[bg]) >= 4.5, bg);
    }
  });

  it("night: dark text on solid primary, critical, success and info is >= 4.5:1", () => {
    for (const bg of ["primary", "critical", "success", "info"] as const) {
      assert.ok(contrastRatio(onSolidNight, colors.night[bg]) >= 4.5, bg);
    }
  });

  it("measures contrast with the WCAG formula", () => {
    assert.equal(Math.round(contrastRatio("#000000", "#FFFFFF")), 21);
    assert.equal(contrastRatio("#777777", "#777777"), 1);
  });
});

// ---------------------------------------------------------------- Button

describe("Button", () => {
  it("renders the primary variant with theme classes and no hardcoded colours", () => {
    const html = render(h(Button, null, "Save"));
    assert.match(html, /bg-primary/);
    assert.match(html, /focus-ring/);
    assert.doesNotMatch(html, /#[0-9a-f]{6}/i);
  });

  it("supports secondary, outline, text and destructive variants", () => {
    assert.match(render(h(Button, { variant: "secondary" }, "x")), /bg-secondary/);
    assert.match(render(h(Button, { variant: "outline" }, "x")), /border-input/);
    assert.match(render(h(Button, { variant: "text" }, "x")), /text-link/);
    assert.match(render(h(Button, { variant: "destructive" }, "x")), /bg-critical/);
  });

  it("supports sizes and 44px touch targets", () => {
    assert.match(render(h(Button, { size: "sm" }, "x")), /h-8/);
    assert.match(render(h(Button, { size: "lg" }, "x")), /h-11/);
    assert.match(render(h(Button, { size: "icon", "aria-label": "Delete" })), /pointer-coarse:size-11/);
    assert.match(render(h(Button, null, "x")), /pointer-coarse:min-h-11/);
  });

  it("disabled buttons are disabled", () => {
    assert.match(render(h(Button, { disabled: true }, "x")), /disabled=""/);
  });

  it("loading disables the button, sets aria-busy and shows a hidden spinner", () => {
    const html = render(h(Button, { loading: true }, "Saving"));
    assert.match(html, /disabled=""/);
    assert.match(html, /aria-busy="true"/);
    assert.match(html, /animate-spin/);
    assert.match(html, /aria-hidden="true"/);
  });

  it("is not busy by default", () => {
    assert.doesNotMatch(render(h(Button, null, "x")), /aria-busy=/);
  });
});

// ---------------------------------------------------------------- form controls

describe("form controls", () => {
  it("Input and Textarea use the control border token and mark invalid state", () => {
    const input = render(h(Input, { "aria-invalid": true }));
    assert.match(input, /border-input/);
    assert.match(input, /aria-invalid="true"/);
    assert.match(input, /aria-invalid:border-critical/);
    assert.match(render(h(Textarea, null)), /<textarea/);
  });

  it("Field links the label, helper text and control", () => {
    const html = render(h(Field, { label: "Patient name", id: "name", helper: "As on the ID" }, h(Input, null)));
    assert.match(html, /<label[^>]*for="name"/);
    assert.match(html, /id="name"/);
    assert.match(html, /aria-describedby="name-helper"/);
    assert.match(html, /id="name-helper"/);
  });

  it("Field shows a required word, not only an asterisk", () => {
    assert.match(render(h(Field, { label: "Mobile", id: "m", required: true }, h(Input, null))), /Required/);
  });

  it("Field announces errors and marks the control invalid", () => {
    const html = render(h(Field, { label: "Mobile", id: "m", error: "Enter 10 digits", helper: "hint" }, h(Input, null)));
    assert.match(html, /role="alert"/);
    assert.match(html, /Enter 10 digits/);
    assert.match(html, /aria-invalid="true"/);
    assert.match(html, /aria-describedby="m-error m-helper"/);
  });

  it("Field has no error markup when valid", () => {
    const html = render(h(Field, { label: "Mobile", id: "m" }, h(Input, null)));
    assert.doesNotMatch(html, /role="alert"|aria-invalid=|aria-describedby=/);
  });

  it("RadioGroup is a labelled fieldset with checked and disabled options", () => {
    const html = render(
      h(RadioGroup, {
        name: "mode",
        legend: "Admission type",
        value: "cashless",
        options: [
          { value: "cashless", label: "Cashless" },
          { value: "other", label: "Other", disabled: true },
        ],
      })
    );
    assert.match(html, /<fieldset/);
    assert.match(html, /<legend[^>]*>Admission type/);
    assert.match(html, /value="cashless"[^>]*checked=""|checked=""[^>]*value="cashless"/);
    assert.match(html, /disabled=""/);
  });
});

// ---------------------------------------------------------------- StatusChip

describe("StatusChip", () => {
  const tones = Object.keys(STATUS_TONE_ICONS) as StatusTone[];

  it("has a distinct icon for every tone", () => {
    assert.equal(new Set(Object.values(STATUS_TONE_ICONS)).size, tones.length);
  });

  for (const tone of tones) {
    it(`renders the ${tone} tone with a word and a decorative icon`, () => {
      const html = render(h(StatusChip, { tone, label: "Label" }));
      assert.match(html, new RegExp(`data-tone="${tone}"`));
      assert.match(html, />Label</);
      assert.match(html, /<svg[^>]*aria-hidden="true"/);
      assert.doesNotMatch(html, /#[0-9a-f]{6}/i);
    });
  }

  it("can hide the icon and change size", () => {
    assert.doesNotMatch(render(h(StatusChip, { tone: "success", label: "Done", showIcon: false })), /<svg/);
    assert.match(render(h(StatusChip, { tone: "success", label: "Done", size: "md" })), /text-sm/);
  });

  it("every claim status has a tone and renders through StatusPill", () => {
    for (const status of Object.values(StatusType)) {
      assert.ok(STATUS_TONE[status], status);
      assert.match(render(h(StatusPill, { status })), new RegExp(`data-tone="${STATUS_TONE[status]}"`));
    }
  });

  it("StatusPill falls back to neutral for unknown statuses", () => {
    const html = render(h(StatusPill, { status: "SOMETHING_NEW" }));
    assert.match(html, /data-tone="neutral"/);
    assert.match(html, /SOMETHING_NEW/);
  });
});

// ---------------------------------------------------------------- Tabs

describe("Tabs", () => {
  const labels = ["One", "Two", "Three"];

  it("renders a tablist with roving tabindex and selected state", () => {
    const html = render(h(Tabs, { labels, activeTab: 1, onTabChange: () => {} }));
    assert.match(html, /role="tablist"/);
    assert.equal(html.match(/role="tab"/g)?.length, 3);
    assert.equal(html.match(/aria-selected="true"/g)?.length, 1);
    assert.equal(html.match(/tabindex="0"/g)?.length, 1);
    assert.equal(html.match(/tabindex="-1"/g)?.length, 2);
  });

  it("scrolls sideways on narrow screens", () => {
    assert.match(render(h(Tabs, { labels, activeTab: 0, onTabChange: () => {} })), /overflow-x-auto/);
  });

  it("disabled tabs are disabled and exposed as such", () => {
    const html = render(h(Tabs, { labels, activeTab: 0, onTabChange: () => {}, disabledTabs: [2] }));
    assert.match(html, /aria-disabled="true"/);
    assert.equal(html.match(/disabled=""/g)?.length, 1);
  });

  describe("keyboard navigation", () => {
    it("moves with the arrow keys and wraps", () => {
      assert.equal(nextEnabledTab("ArrowRight", 0, 3), 1);
      assert.equal(nextEnabledTab("ArrowRight", 2, 3), 0);
      assert.equal(nextEnabledTab("ArrowLeft", 0, 3), 2);
    });
    it("jumps with Home and End", () => {
      assert.equal(nextEnabledTab("Home", 2, 4), 0);
      assert.equal(nextEnabledTab("End", 0, 4), 3);
    });
    it("skips disabled tabs", () => {
      assert.equal(nextEnabledTab("ArrowRight", 0, 4, [1]), 2);
      assert.equal(nextEnabledTab("ArrowLeft", 0, 4, [3]), 2);
      assert.equal(nextEnabledTab("Home", 1, 4, [0]), 1);
      assert.equal(nextEnabledTab("End", 0, 4, [3]), 2);
    });
    it("ignores other keys and fully disabled strips", () => {
      assert.equal(nextEnabledTab("a", 0, 3), null);
      assert.equal(nextEnabledTab("ArrowRight", 0, 2, [0, 1]), null);
    });
  });
});

// ---------------------------------------------------------------- Table

describe("Table", () => {
  it("header uses the teal primary token", () => {
    const html = render(h(Table, null, h(TableHeader, null, h(TableRow, null, h(TableHead, null, "Name")))));
    assert.match(html, /<thead[^>]*bg-primary/);
    assert.match(html, /overflow-x-auto/);
  });

  it("rows have hover and selected styles", () => {
    const html = render(h(TableRow, { "data-state": "selected" }));
    assert.match(html, /hover:bg-accent/);
    assert.match(html, /data-\[state=selected\]:bg-accent/);
  });

  it("sortable headers expose aria-sort and a keyboard button", () => {
    const sorted = (direction: "asc" | "desc" | "none") =>
      render(h("table", null, h("thead", null, h("tr", null, h(TableSortHead, { direction, onSort: () => {} }, "Amount")))));
    assert.match(sorted("asc"), /aria-sort="ascending"/);
    assert.match(sorted("desc"), /aria-sort="descending"/);
    assert.match(sorted("none"), /aria-sort="none"/);
    assert.match(sorted("asc"), /<button type="button"/);
  });

  it("empty state spans the columns with a message", () => {
    const html = render(h("table", null, h("tbody", null, h(TableEmpty, { colSpan: 5 }))));
    assert.match(html, /colSpan="5"|colspan="5"/);
    assert.match(html, /No records found/);
    assert.match(render(h("table", null, h("tbody", null, h(TableEmpty, { colSpan: 2 }, "Nothing here")))), /Nothing here/);
  });

  it("loading state renders hidden placeholder rows", () => {
    const html = render(h("table", null, h("tbody", null, h(TableSkeletonRows, { columns: 3, rows: 4 }))));
    assert.equal(html.match(/<tr/g)?.length, 4);
    assert.equal(html.match(/animate-pulse/g)?.length, 12);
    assert.match(html, /aria-hidden="true"/);
  });
});

// ---------------------------------------------------------------- Dialog and Toast

describe("Dialog layout", () => {
  it("header, body and footer render their slots", () => {
    assert.match(render(h(DialogHeader, null, "H")), /data-slot="dialog-header"/);
    assert.match(render(h(DialogBody, null, "B")), /data-slot="dialog-body"/);
    const footer = render(h(DialogFooter, null, "F"));
    assert.match(footer, /data-slot="dialog-footer"/);
    assert.match(footer, /sm:flex-row/); // buttons stack on small screens, sit in a row from tablet up
  });

  it("dialog content is capped to the screen and sized by token classes", () => {
    const source = read("components/ui/dialog.tsx");
    assert.match(source, /max-h-\[90vh\]/);
    assert.match(source, /max-w-\[calc\(100%-2rem\)\]/);
    for (const size of ["sm", "md", "lg", "xl"]) assert.match(source, new RegExp(`${size}: "sm:max-w-`));
    assert.match(source, /Close/); // close button has an accessible name
  });
});

describe("Toast", () => {
  it("has a style for each toast type", () => {
    for (const type of ["success", "error", "warning", "info"] as const) assert.match(TOAST_CLASSES[type], /!bg-/);
  });

  it("uses tokens, not hardcoded colours", () => {
    assert.doesNotMatch(JSON.stringify(TOAST_CLASSES), /#[0-9a-f]{3,6}/i);
  });

  it("mounts as a labelled live region", () => {
    const html = render(h(Toaster, null));
    assert.match(html, /aria-label="Notifications/);
  });
});

// ---------------------------------------------------------------- legacy styles

function walk(dir: string, out: string[] = []) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === ".next") continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.(tsx|ts|css)$/.test(name)) out.push(path);
  }
  return out;
}

describe("old styles are gone from migrated screens", () => {
  const dir = (p: string) => new URL(p, root).pathname.replace(/^\/([A-Za-z]:)/, "$1");
  const files = [...walk(dir("app")), ...walk(dir("components"))].filter((f) => !/[\\/](login|forgot-password)[\\/]/.test(f));

  it("no legacy blue (#3E79D6 / #F2F7FC) remains", () => {
    const offenders = files.filter((f) => /#3E79D6|#F2F7FC/i.test(readFileSync(f, "utf8")));
    assert.deepEqual(offenders, []);
  });

  it("no screen reads var(--brand-primary) directly; they use the theme token", () => {
    const offenders = files.filter((f) => !f.endsWith("globals.css") && /--brand-primary/.test(readFileSync(f, "utf8")));
    assert.deepEqual(offenders, []);
  });

  it("shared UI primitives contain no hardcoded hex colours", () => {
    const ui = walk(dir("components/ui"));
    const offenders = ui.filter((f) => /#[0-9a-fA-F]{3,8}\b/.test(readFileSync(f, "utf8")));
    assert.deepEqual(offenders, []);
  });
});

// ---------------------------------------------------------------- Add New Claim form

describe("Field required marks", () => {
  it("asterisk mark is hidden from screen readers and read out as required", () => {
    const html = render(h(Field, { label: "Patient name", id: "p", required: true, requiredMark: "asterisk" }, h(Input, null)));
    assert.match(html, /<span aria-hidden="true" class="ml-1 text-critical">\*<\/span>/);
    assert.match(html, /sr-only[^>]*> \(required\)/);
    assert.doesNotMatch(html, /Required/);
  });

  it("injectProps=false leaves the control untouched so a composite control can take the id itself", () => {
    const html = render(h(Field, { label: "TPA", id: "t", helper: "hint", injectProps: false }, h("button", { id: "t", "aria-describedby": "t-helper" }, "Select")));
    assert.equal(html.match(/id="t"/g)?.length, 1);
    assert.match(html, /<label[^>]*for="t"/);
    assert.match(html, /id="t-helper"/);
  });
});

describe("FileDrag dropzone (claim form)", () => {
  const noop = () => {};

  it("shows the title above a full-width dashed teal upload button", () => {
    const html = render(h(FileDrag, { title: "ICP", name: "ICP", variant: "dropzone", onChange: noop, claimInputs: [] }));
    assert.match(html, /uppercase[^>]*>ICP</);
    assert.match(html, /<button type="button"[^>]*aria-labelledby=/);
    assert.match(html, /border-dashed border-primary/);
    assert.match(html, /w-full/);
    assert.match(html, /Upload doc/);
    assert.doesNotMatch(html, /#[0-9a-f]{6}/i);
  });

  it("the hidden file input keeps the type filter and multiple selection", () => {
    const html = render(h(FileDrag, { title: "ICP", name: "ICP", variant: "dropzone", multiple: true, onChange: noop, claimInputs: [] }));
    assert.match(html, /accept="[^"]+"/);
    assert.match(html, /multiple=""/);
    assert.match(html, /aria-label="Upload ICP"/);
  });

  it("the default (popup) variant keeps its compact bar", () => {
    const html = render(h(FileDrag, { title: "Query reply", name: "Q", onChange: noop, claimInputs: [] }));
    assert.match(html, />Upload</);
    assert.doesNotMatch(html, /Upload doc/);
    assert.doesNotMatch(html, /blue-/);
  });
});

describe("Add New Claim form source", () => {
  const source = read("components/CreateClaim.tsx");

  it("shows Pre-auth documents only while Is Pre-Auth Done? is ticked, and never clears them", () => {
    assert.match(source, /claimInputs\?\.isPreAuth && \(\s*<FileDrag title="Pre-auth documents"/);
    assert.doesNotMatch(source, /PRE_AUTH: ""/);
  });

  it("the pre-auth label points at the checkbox", () => {
    assert.match(source, /id="isPreAuth"/);
    assert.match(source, /htmlFor="isPreAuth"/);
  });

  it("keeps the same submit statuses", () => {
    for (const call of ['submit("draft", "DRAFT")', 'submit("create", "PENDING")', 'submit("update")', 'submit("create", claimInputs.status)']) {
      assert.ok(source.includes(call), call);
    }
  });

  it("ignores a second click while a save is running", () => {
    assert.match(source, /if \(submittingRef\.current\) return;/);
    assert.match(source, /disabled=\{disabled\}/);
  });

  it("uses no hardcoded colours", () => {
    assert.doesNotMatch(source, /#[0-9a-fA-F]{3,8}\b|-(blue|gray|red)-\d{2,3}/);
  });
});

// ---------------------------------------------------------------- snapshots
// Markup snapshots (tests/design-system.test.mts.snapshot). Review the diff before updating them with
// --test-update-snapshots: a class change here is a visible design change.

describe("snapshots", () => {
  it("button variants", (t) => {
    const variants = ["default", "secondary", "outline", "text", "destructive"] as const;
    t.assert.snapshot(variants.map((variant) => render(h(Button, { variant }, "Label"))));
  });

  it("button states", (t) => {
    t.assert.snapshot([
      render(h(Button, { disabled: true }, "Disabled")),
      render(h(Button, { loading: true }, "Saving")),
      render(h(Button, { size: "icon", "aria-label": "Close" })),
    ]);
  });

  it("field with validation error", (t) => {
    t.assert.snapshot(render(h(Field, { label: "Mobile number", id: "mobile", required: true, helper: "10 digits", error: "Enter the mobile number: 10 digits" }, h(Input, null))));
  });

  it("status chips", (t) => {
    const tones = Object.keys(STATUS_TONE_ICONS) as StatusTone[];
    t.assert.snapshot(tones.map((tone) => render(h(StatusChip, { tone, label: tone }))));
  });

  it("tabs with a disabled tab", (t) => {
    t.assert.snapshot(render(h(Tabs, { labels: ["Details", "Documents", "Settlement"], activeTab: 0, onTabChange: () => {}, disabledTabs: [2] })));
  });

  it("table with header, sortable column, selected row and empty state", (t) => {
    t.assert.snapshot(
      render(
        h(Table, null,
          h(TableHeader, null, h(TableRow, null, h(TableHead, null, "Patient"), h(TableSortHead, { direction: "asc", onSort: () => {} }, "Amount"))),
          h(TableBody, null, h(TableRow, { "data-state": "selected" }, h("td", null, "Meera"), h("td", null, "1,24,000")), h(TableEmpty, { colSpan: 2 }))
        )
      )
    );
  });
});
