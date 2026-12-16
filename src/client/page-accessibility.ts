// Results are present when the page loads. Give them focus when a player
// has not already focused another control.
const result = document.querySelector<HTMLElement>("[data-result-focus]");
if (result && document.activeElement === document.body) result.focus();

export function observeScrollableTables(root: ParentNode) {
  const tables = root.querySelectorAll<HTMLElement>("[data-scroll-label]");
  if (tables.length === 0) return;
  /** Gives each overflowing table wrapper a named region and a Tab stop. */
  function updateScrollStops() {
    for (const table of tables) {
      const label = table.dataset.scrollLabel;
      if (label && table.scrollWidth > table.clientWidth) {
        table.tabIndex = 0;
        table.setAttribute("role", "region");
        table.setAttribute("aria-label", label);
      } else {
        table.removeAttribute("tabindex");
        table.removeAttribute("role");
        table.removeAttribute("aria-label");
      }
    }
  }

  updateScrollStops();
  const observer = new ResizeObserver(updateScrollStops);
  for (const wrapper of tables) {
    observer.observe(wrapper);
    const table = wrapper.querySelector("table");
    if (table) observer.observe(table);
  }
  return () => observer.disconnect();
}

observeScrollableTables(document);
