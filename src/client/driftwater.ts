const form = document.querySelector<HTMLFormElement>("#driftwater-cast-form");
if (form && typeof AbortSignal.timeout === "function") connectFishing(form);

function connectFishing(form: HTMLFormElement) {
  const line = form.querySelector<HTMLButtonElement>("#driftwater-cast-line");
  const net = form.querySelector<HTMLButtonElement>("button[formaction]");
  const meter = document.querySelector<HTMLMeterElement>(
    "#driftwater-cast-meter",
  );
  const count = document.getElementById("driftwater-cast-meter-value");
  const exhausted = document.getElementById("driftwater-exhausted");
  const status = document.getElementById("driftwater-status");
  const recovery = document.getElementById("driftwater-recovery");
  if (!line || !net || !meter || !count || !exhausted || !status || !recovery)
    return;

  const fragmentType = "text/vnd.drevan.driftwater+html";
  let pending = false;
  let needsRefresh = false;

  form.addEventListener("submit", async (event) => {
    if (pending || needsRefresh) {
      event.preventDefault();
      return;
    }
    if (event.submitter !== line) return;

    event.preventDefault();
    pending = true;
    status.textContent = "";
    form.setAttribute("aria-busy", "true");
    line.setAttribute("aria-disabled", "true");
    net.setAttribute("aria-disabled", "true");
    line.textContent = "Casting…";

    try {
      const response = await fetch(form.action, {
        method: "POST",
        mode: "same-origin",
        redirect: "manual",
        headers: { Accept: fragmentType },
        signal: AbortSignal.timeout(15_000),
      });
      if (
        !response.ok ||
        response.headers.get("content-type")?.split(";")[0] !== fragmentType
      ) {
        throw new Error("Unexpected fishing response");
      }

      // Read the server-rendered result in an inert template. Only the report
      // section is inserted, leaving the landmarks and form controls in place.
      const fragment = document.createElement("template");
      fragment.innerHTML = await response.text();
      const updated = fragment.content.querySelector<HTMLElement>(
        "section#driftwater-result",
      );
      const heading = updated?.querySelector<HTMLElement>(
        "#driftwater-last-cast",
      );
      const detail = updated?.querySelector("#driftwater-cast-result p");
      const remaining = Number(updated?.dataset.castsRemaining);
      const current = document.getElementById("driftwater-result");
      if (
        !updated ||
        !heading ||
        !detail ||
        !current ||
        !Number.isInteger(remaining) ||
        remaining < 0 ||
        remaining > meter.max
      ) {
        throw new Error("Incomplete fishing response");
      }

      const formHadFocus = form.contains(document.activeElement);
      meter.value = remaining;
      count.textContent = `${remaining} / ${meter.max}`;
      exhausted.hidden = remaining > 0;
      line.disabled = net.disabled = remaining === 0;
      current.replaceWith(updated);
      const hasReport = heading.hasAttribute("data-result-focus");
      if (remaining === 0 && formHadFocus) {
        heading.setAttribute(
          "aria-describedby",
          hasReport
            ? "driftwater-cast-result driftwater-exhausted"
            : "driftwater-exhausted",
        );
        heading.focus();
      } else {
        const remainingText =
          remaining === 1
            ? "1 cast remaining."
            : `${remaining} casts remaining.`;
        status.textContent = hasReport
          ? `${detail.textContent} ${remainingText}`
          : remainingText;
      }
    } catch {
      needsRefresh = true;
      const formHadFocus = form.contains(document.activeElement);
      line.disabled = net.disabled = true;
      recovery.hidden = false;
      if (formHadFocus) recovery.querySelector("a")?.focus();
      else status.textContent = recovery.textContent;
    } finally {
      pending = false;
      line.textContent = "Cast line";
      form.removeAttribute("aria-busy");
      line.removeAttribute("aria-disabled");
      net.removeAttribute("aria-disabled");
    }
  });

  // A restored document may predate a cast or a server-side session change.
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) window.location.reload();
  });
}
