import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { NodeResult } from "axe-core";

type Target = NodeResult["target"];

type IncompleteRule = {
  id: string;
  help?: string;
  error?: string;
  nodes: {
    target: Target;
    failureSummary?: string;
    messages: string[];
    control?: string;
  }[];
};

type Scan = {
  name: string;
  viewport: { width: number; height: number };
  forcedColors: boolean;
  incomplete: IncompleteRule[];
};

type ViolationScan = {
  name: string;
  violations: {
    id: string;
    targets: Target[];
    summaries: string[];
  }[];
  width: number;
};

type ReviewGroup = {
  rule: string;
  reason: string;
  control: string | Target | null;
  viewport: Scan["viewport"];
  forcedColors: boolean;
  occurrences: { scan: string; target: Target | null }[];
};

/** Groups known repeated components by state. Other findings retain their exact axe selector paths. */
export function buildAccessibilityReport(
  scans: readonly Scan[],
  violations: readonly ViolationScan[],
  complete: boolean,
) {
  const groups = new Map<string, ReviewGroup>();
  let affectedScans = 0;
  let occurrences = 0;

  for (const { name, viewport, forcedColors, incomplete } of scans) {
    if (incomplete.length) affectedScans++;
    for (const { id, nodes, error, help } of incomplete) {
      function addOccurrence(
        target: Target | null,
        reason: string,
        control: ReviewGroup["control"],
      ) {
        const key = JSON.stringify([
          id,
          reason,
          control,
          viewport,
          forcedColors,
        ]);
        let group = groups.get(key);
        if (!group) {
          group = {
            rule: id,
            reason,
            control,
            viewport,
            forcedColors,
            occurrences: [],
          };
          groups.set(key, group);
        }
        group.occurrences.push({ scan: name, target });
        occurrences++;
      }

      for (const { target, failureSummary, messages, control } of nodes) {
        const reason =
          failureSummary?.trim() ||
          messages.filter(Boolean).join("\n") ||
          "Axe could not determine the result and supplied no check message.";
        addOccurrence(target, reason, control ?? target);
      }

      const ruleError = error?.trim();
      if (ruleError || nodes.length === 0) {
        const reason = ruleError
          ? `Axe rule error: ${ruleError}`
          : `Axe returned an incomplete rule without a target.${help ? ` ${help}` : ""}`;
        addOccurrence(null, reason, null);
      }
    }
  }

  return {
    status: complete ? "complete" : "partial",
    scans: scans.map(({ name, viewport, forcedColors }) => ({
      name,
      viewport,
      forcedColors,
    })),
    violations,
    manualReview: {
      affectedScans,
      occurrences,
      groupCount: groups.size,
      groups: [...groups.values()],
    },
  };
}

export function publishAccessibilityReport(
  report: ReturnType<typeof buildAccessibilityReport>,
  outputPath: string | undefined,
  summaryPath: string | undefined,
) {
  const { affectedScans, occurrences, groupCount, groups } =
    report.manualReview;
  const phase = report.status === "complete" ? "Completed" : "Aborted";
  const summary =
    `${phase} accessibility run (${report.scans.length} axe scans recorded). ` +
    `Confirmed axe violations in ${report.violations.length} scan states.\n` +
    `Manual review: ${affectedScans} affected scan states, ${occurrences} occurrences, ${groupCount} review groups.`;

  console.log(summary);
  if (occurrences) {
    const [
      {
        rule,
        reason,
        occurrences: [example],
      },
    ] = groups;
    const explanation = reason
      .replace(/^Fix (?:any|all) of the following:\s*/, "")
      .split("\n")[0];
    console.log(
      `Review example: ${example.scan}, ${rule}, ${JSON.stringify(example.target)} — ${explanation}`,
    );
  }
  if (outputPath) {
    mkdirSync(dirname(outputPath), { recursive: true });
    writeFileSync(outputPath, JSON.stringify(report, null, 2) + "\n");
    console.log(`Accessibility report written to ${outputPath}`);
  } else if (occurrences) {
    console.log(
      "Set DREVAN_A11Y_REPORT to a JSON file path to keep all review details.",
    );
  }
  if (summaryPath) {
    const details = outputPath
      ? "\n\nDownload the **accessibility-report** artifact for scan names, selectors, and reasons."
      : "";
    appendFileSync(
      summaryPath,
      `## Accessibility results\n\n${summary}${details}\n`,
    );
  }
}
