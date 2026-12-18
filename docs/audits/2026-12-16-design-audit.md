# December 16 Drevan design audit

**Historical evidence.** The original capture and the start of refinement both point to `07d7c063759da852579a48a7d19a925340e2fc15` on `epic/fishing-v2`. There are no intervening commits or working-tree edits to reconcile. See the [approved roadmap](../planning/design-refinement-roadmap.md) for implementation gates.

## Screenshot baseline

The local archive is `/private/tmp/drevan-design-audit.zip`. The extracted directory contains `manifest.json` and a README with fixture details. The manifest records routes, state, viewport, capture type, document dimensions, loaded fonts and image checksums. The 424 PNGs cover desktop (1440 × 900), tablet (768 × 1024), mobile (390 × 844), and narrow mobile (320 × 568). Tablet and narrow mobile have full-page captures only.

The archive used Node 26.13.1, headless Chromium 159.0.8154.6, Playwright Core 1.65.2, migrated and seeded SQLite fixtures, and controlled rolls for reproducible results. A new character covers the empty and starting states. An established Vanguard covers equipment, commerce, and discoveries. An injured Unaligned character covers defeat and recovery. A level-3 Unaligned character covers class selection. Admin appears only as the shared access-denied screen. Images establish browser layout at the recorded sizes. Physical touch, screen readers, native popup rendering, and other engines require separate checks.

## Findings and comparison matrix

Prioritize frequent decisions and the largest scrolling costs. Historical mobile document heights provide context for those decisions. Reading pages can remain long.

| Finding                                               | Historic mobile height                                 | Approved refinement                                                                         | Evidence to compare                                                                       |
| ----------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Brand and flat directory occupy early screen space    | Nexaris 1360 px                                        | Compact authenticated shell and grouped destinations                                        | Header and directory at all sizes, including current location and expedition restrictions |
| Character management shares one long page             | Established Quarters 6046 px                           | Focused sections with common character status                                               | Overview, Aptitudes, Equipment, and Inventory including collection controls               |
| Fishing controls compete with habitat imagery         | Default 1169 px, expanded setup 2048 px                | Prioritize controls at intermediate widths and put HP beside pending decisions              | Default, expanded setup and pending encounter                                             |
| Journal repeats unknown entries                       | Populated Journal 3815 px                              | Habitat disclosures, discovery counts, compact filters and readable details                 | Empty and populated Journal, active filters, discovered species detail                    |
| Commerce decisions are spread across long collections | Buy 5101 px, cart review 5398 px                       | Compact collection controls and clear quantity, price and reservation context               | Emporium buy, sell, filtered and cart review states                                       |
| Readiness and next actions vary across activities     | Dominion 1008 px, Sanctum 844 px, active Ruins 1802 px | Reuse relevant status, outcome and recovery conventions while keeping map-first exploration | Dominion readiness, Sanctum recovery, Ruins combat loot and expedition summaries          |
| Secondary pages need task-specific width and density  | Reliquary 3013 px                                      | Keep lore readable and retain native choices, public signup and semantic tables             | Reliquary, Conclave, Registry, profile and registration                                   |

For each milestone, record the implemented change, observed benefit, trade-offs and remaining checks against these findings. The original screenshot archive is the before evidence. Later captures should use comparable fixtures and make any differences explicit.

## Baseline checks and Admin disposition

At the baseline, `yarn check` passed 225 tests with the compiled-only group skipped as expected. The accessibility suite passed 103 scans and browser interaction checks using Chrome 159.0.8154.59. The original visual archive remains the comparison reference.

DA.1 deletes the development self-edit surface and uses disposable SQLite fixtures for route setup. The old URL now follows normal unavailable-route behavior. Request regressions verify sign-in, origin and expedition guards and unchanged XP and gold. Service tests exercise HP clamping, equipment eligibility and aptitude reconciliation. The production screenshot baseline already had Admin hidden. The exposed local Admin page has been removed, and its former access-denied accessibility case is covered by existing authorization and error checks. The installed deployment classifier continues to protect the deleted route when comparing with an older release.
