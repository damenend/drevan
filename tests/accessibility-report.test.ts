import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  buildAccessibilityReport,
  publishAccessibilityReport,
} from "../scripts/accessibility-report.js";

type Scan = Parameters<typeof buildAccessibilityReport>[0][number];
type IncompleteRule = Scan["incomplete"][number];

const viewport = { width: 320, height: 768 };
const contrastReason =
  "Unable to determine contrast from the background image.";

function scan(name: string, incomplete: IncompleteRule[] = []): Scan {
  return { name, viewport, forcedColors: false, incomplete };
}

test("a clean run replaces stale details with a complete report and zero review items", (t) => {
  const directory = mkdtempSync(join(tmpdir(), "drevan-accessibility-report-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const log = t.mock.method(console, "log", () => {});
  const path = join(directory, "report.json");
  const summary = join(directory, "summary.md");
  writeFileSync(path, '{"stale":true}');
  const report = buildAccessibilityReport([scan("login")], [], true);

  publishAccessibilityReport(report, path, summary);

  assert.deepEqual(JSON.parse(readFileSync(path, "utf8")), {
    status: "complete",
    scans: [{ name: "login", viewport, forcedColors: false }],
    violations: [],
    manualReview: {
      affectedScans: 0,
      occurrences: 0,
      groupCount: 0,
      groups: [],
    },
  });
  assert.match(
    String(log.mock.calls[0].arguments[0]),
    /Completed.*\nManual review: 0 affected scan states/,
  );
  assert.match(readFileSync(summary, "utf8"), /accessibility-report.*artifact/);
});

test("groups repeated controls while preserving selectors and separating states", () => {
  const reason = "Element contains non-text content.";
  const rule = (target: string, state: "met" | "unmet"): IncompleteRule => ({
    id: "color-contrast",
    nodes: [
      {
        target: [target],
        control: `Equipment requirement mark (${state})`,
        failureSummary: reason,
        messages: [],
      },
    ],
  });

  const report = buildAccessibilityReport(
    [
      scan("inventory", [
        rule("#first > span", "met"),
        rule("#second > span", "unmet"),
      ]),
      scan("inventory-next", [rule("#third > span", "met")]),
      {
        ...scan("inventory-forced-colors", [rule("#first > span", "met")]),
        forcedColors: true,
      },
      scan("sanctum"),
    ],
    [],
    true,
  );

  const { groups, ...counts } = report.manualReview;
  assert.deepEqual(counts, { affectedScans: 3, occurrences: 4, groupCount: 3 });
  assert.deepEqual(groups[0], {
    rule: "color-contrast",
    reason,
    control: "Equipment requirement mark (met)",
    viewport,
    forcedColors: false,
    occurrences: [
      { scan: "inventory", target: ["#first > span"] },
      { scan: "inventory-next", target: ["#third > span"] },
    ],
  });
  assert.equal(groups[1].control, "Equipment requirement mark (unmet)");
  assert.equal(groups[2].forcedColors, true);
});

test("preserves future rules, nested targets, check messages, and rules without nodes", () => {
  const target: ["#frame", ["#shadow-host", "button"]] = [
    "#frame",
    ["#shadow-host", "button"],
  ];
  const report = buildAccessibilityReport(
    [
      scan("inventory", [
        {
          id: "future-rule",
          nodes: [{ target, messages: ["First check", "Second check"] }],
        },
        {
          id: "missing-message",
          nodes: [{ target: ["#other"], messages: [] }],
        },
        {
          id: "failed-rule",
          error: "Rule could not inspect the shadow tree",
          nodes: [],
        },
        { id: "missing-node", help: "Check the label.", nodes: [] },
      ]),
    ],
    [],
    false,
  );
  assert.equal(report.status, "partial");
  const { affectedScans, occurrences, groupCount, groups } =
    report.manualReview;
  assert.deepEqual([affectedScans, occurrences, groupCount], [1, 4, 4]);
  assert.deepEqual(
    groups.map(({ rule, reason, occurrences: [{ target }] }) => [
      rule,
      reason,
      target,
    ]),
    [
      ["future-rule", "First check\nSecond check", target],
      [
        "missing-message",
        "Axe could not determine the result and supplied no check message.",
        ["#other"],
      ],
      [
        "failed-rule",
        "Axe rule error: Rule could not inspect the shadow tree",
        null,
      ],
      [
        "missing-node",
        "Axe returned an incomplete rule without a target. Check the label.",
        null,
      ],
    ],
  );
});

test("keeps violation-only and mixed scan results in separate categories", () => {
  const violations = [
    {
      name: "inventory",
      width: 320,
      violations: [
        {
          id: "button-name",
          targets: [["#remove"]],
          summaries: ["Add an accessible name."],
        },
      ],
    },
  ];
  const incomplete = [
    {
      id: "color-contrast",
      nodes: [
        {
          target: ["select"],
          failureSummary: contrastReason,
          messages: ["Less specific reason"],
        },
      ],
    },
  ];
  const violationOnly = buildAccessibilityReport(
    [scan("inventory")],
    violations,
    true,
  );
  const mixed = buildAccessibilityReport(
    [scan("inventory", incomplete)],
    violations,
    true,
  );
  assert.deepEqual(violationOnly.violations, violations);
  assert.equal(violationOnly.manualReview.occurrences, 0);
  assert.deepEqual(mixed.violations, violations);
  assert.equal(mixed.manualReview.occurrences, 1);
  assert.equal(mixed.manualReview.groups[0].reason, contrastReason);
});
