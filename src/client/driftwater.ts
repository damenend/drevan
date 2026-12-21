import { refreshScrollableTables } from "./page-accessibility.js";

const page = document.querySelector<HTMLElement>("#driftwater-page");
const status = document.querySelector<HTMLElement>("#driftwater-status");
const recovery = document.querySelector<HTMLElement>("#driftwater-recovery");
const recoveryLink = recovery?.querySelector("a");
const mediaType = "text/vnd.drevan.driftwater+html";

function syncHabitatButton(root: ParentNode) {
  const select = root.querySelector<HTMLSelectElement>(
    "select[data-active-habitat]",
  );
  const button = select?.form?.querySelector<HTMLButtonElement>("button");
  if (select && button) {
    button.disabled =
      select.disabled || select.value === select.dataset.activeHabitat;
  }
}

if (page && status && recovery && recoveryLink) {
  let busy = false;
  syncHabitatButton(page);

  page.addEventListener("change", (event) => {
    const select = event.target;
    if (
      !busy &&
      select instanceof HTMLSelectElement &&
      select.hasAttribute("data-active-habitat")
    ) {
      syncHabitatButton(page);
    }
    if (
      !(select instanceof HTMLSelectElement) ||
      !select.hasAttribute("data-tackle-select")
    )
      return;
    const help = document.getElementById(
      select.getAttribute("aria-describedby") ?? "",
    );
    if (help)
      help.textContent =
        select.selectedOptions[0]?.dataset.effect ||
        "Compare available options below.";
  });

  page.addEventListener("submit", async (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    if (busy) {
      event.preventDefault();
      return;
    }
    if (!form.hasAttribute("data-driftwater-action")) return;
    const current = page.querySelector<HTMLElement>("[data-driftwater]");
    if (!current) return;

    event.preventDefault();
    busy = true;
    const submitter = event.submitter;
    const body = new URLSearchParams();
    for (const [name, value] of new FormData(form, submitter)) {
      if (typeof value === "string") body.append(name, value);
    }
    const siblings = [
      ...current.querySelectorAll<HTMLButtonElement>("button:not([disabled])"),
    ].filter((button) => button !== submitter);
    for (const button of siblings) button.disabled = true;
    submitter?.setAttribute("aria-disabled", "true");
    current.setAttribute("aria-busy", "true");
    const dismissing = new URL(form.action).pathname.endsWith("/dismiss");
    status.textContent = dismissing
      ? "Dismissing result…"
      : submitter?.id === "driftwater-cast"
        ? "Casting…"
        : "Resolving encounter…";

    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: { Accept: mediaType },
        redirect: "error",
        body,
      });
      if (
        !response.ok ||
        response.headers.get("Content-Type")?.split(";")[0] !== mediaType
      ) {
        throw new Error("Unexpected Driftwater response");
      }
      const template = document.createElement("template");
      template.innerHTML = await response.text();
      const next =
        template.content.querySelector<HTMLElement>("[data-driftwater]");
      const heading = next?.querySelector<HTMLElement>("#driftwater-feedback");
      const result = next?.querySelector<HTMLElement>("[data-announcement]");
      if (!next || !heading || !result)
        throw new Error("Missing Driftwater state");

      const url = new URL(window.location.href);
      url.searchParams.delete("feedback");
      url.searchParams.delete("result");
      if (next.dataset.resultContext)
        url.searchParams.set("result", next.dataset.resultContext);
      if (url.hash === "#driftwater-feedback") url.hash = "";
      window.history.replaceState(window.history.state, "", url);

      const retainedFocus = current.contains(document.activeElement);
      current.replaceWith(next);
      syncHabitatButton(next);
      refreshScrollableTables();
      const cast = next.querySelector<HTMLButtonElement>(
        "#driftwater-cast:not([disabled])",
      );
      if (submitter?.id === "driftwater-cast" && cast) {
        if (retainedFocus) cast.focus({ preventScroll: true });
        status.textContent = result.dataset.announcement ?? "";
      } else {
        status.textContent = "";
        if (retainedFocus || document.activeElement === document.body) {
          heading.focus({ preventScroll: dismissing });
          if (dismissing) heading.scrollIntoView({ block: "nearest" });
        }
      }
      busy = false;
    } catch {
      status.textContent = "";
      current.removeAttribute("aria-busy");
      if (submitter instanceof HTMLButtonElement) submitter.disabled = true;
      recoveryLink.href = dismissing
        ? "/game/fishing"
        : (current.dataset.recoveryHref ?? "/game/fishing");
      recovery.hidden = false;
      recovery.focus();
    }
  });

  // Pages restored from the back-forward cache may carry old form revisions.
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) window.location.reload();
  });
}
