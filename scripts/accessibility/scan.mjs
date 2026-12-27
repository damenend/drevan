import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import path from "node:path";

export function createScan({ page, base, scans, violations, htmlDirectory }) {
  let documentResponse;
  page.on("response", (response) => {
    if (
      response.request().resourceType() === "document" &&
      !response.headers().location
    ) {
      documentResponse = response;
    }
  });

  /** Scans the current page or the given route and optionally saves the raw response HTML. */
  return async function scan(name, route, expectedStatus = 200) {
    if (route) await page.goto(base + route);
    await page.waitForLoadState();
    assert.equal(documentResponse.status(), expectedStatus, name);
    const { incomplete, forcedColors, ...result } = await page.evaluate(
      async () => {
        const results = await window.axe.run({
          elementRef: true,
          runOnly: {
            type: "tag",
            values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
          },
        });
        return {
          violations: results.violations.map(({ id, nodes }) => ({
            id,
            targets: nodes.map(({ target }) => target),
            summaries: nodes.map(
              ({ failureSummary, any, all, none }) =>
                failureSummary?.trim() ||
                [...any, ...all, ...none]
                  .map(({ message }) => message)
                  .filter(Boolean)
                  .join("\n") ||
                "Axe did not provide a failure explanation.",
            ),
          })),
          incomplete: results.incomplete.map(({ id, nodes, error, help }) => ({
            id,
            help,
            error: error?.message,
            nodes: nodes.map(
              ({ target, failureSummary, any, all, none, element }) => {
                let control;
                // Use component state from the node itself. Unknown and nested controls keep their selector paths.
                if (
                  element?.matches(
                    ".item-requirement--met > span[aria-hidden='true']",
                  )
                ) {
                  control = "Equipment requirement mark (met)";
                } else if (
                  element?.matches(
                    ".item-requirement--unmet > span[aria-hidden='true']",
                  )
                ) {
                  control = "Equipment requirement mark (unmet)";
                } else if (
                  element?.matches(
                    ".item-category-nav__form select[name='category']",
                  )
                ) {
                  const state = element.matches(":disabled")
                    ? "disabled"
                    : element.matches(":focus")
                      ? "focused"
                      : "enabled";
                  control = `Item category select (${state})`;
                }
                return {
                  target,
                  failureSummary,
                  messages: [...any, ...all, ...none].map(
                    ({ message }) => message,
                  ),
                  control,
                };
              },
            ),
          })),
          forcedColors: matchMedia("(forced-colors: active)").matches,
          width: document.documentElement.scrollWidth,
        };
      },
    );
    const viewport = page.viewportSize();
    scans.push({ name, viewport, forcedColors, incomplete });
    if (result.violations.length) violations.push({ name, ...result });
    assert.ok(result.width <= viewport.width, `${name} overflows the page`);
    if (htmlDirectory) {
      writeFileSync(
        path.join(htmlDirectory, `${name}.html`),
        await documentResponse.text(),
      );
    }
    // The Journal checks the original server response even after expanding hints.
    return documentResponse;
  };
}
