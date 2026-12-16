# Design refinement roadmap

**Approved direction.** The maintainer approved the December 16 Design Audit Draft 1 recommendations. This initiative improves task flow on the Fishing V2 integration branch after the F2.8a balance baseline. Fishing balance tuning and the comprehensive repository engineering audit are deferred.

Start revision: `07d7c063759da852579a48a7d19a925340e2fc15`, verified against the remote `epic/fishing-v2` tip. The [audit record](../audits/2026-12-16-design-audit.md) owns the baseline and findings disposition.

| Milestone                                    | Depends on                  | Review gate                                                                                                                                                                                                                                                       |
| -------------------------------------------- | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DA.0 — Specification and baseline            | —                           | Record approved scope, verify the starting revision, and establish screenshot and test baselines.                                                                                                                                                                 |
| DA.1 — Admin retirement                      | DA.0                        | Delete the local self-edit surface. Use disposable fixture writes for XP and gold. Verify ordinary 404 behavior and existing guards, including with stale configuration.                                                                                          |
| DA.2 — Shell and Nexaris                     | DA.1                        | Compact the authenticated header, retain the public tagline and restricted expedition navigation, and group the illustrated directory into Adventure & training, Character & supplies, and World & community. Define standard and compact introductions.          |
| DA.3 — The Quarters                          | DA.2, coordinated with DA.5 | Add server-rendered Overview, Aptitudes, Equipment, and Inventory URLs with shared compact identity and status. Preserve contextual deep links, forms and pagination. Show fishing tackle read-only with a link to The Driftwater.                                |
| DA.4 — The Driftwater and Journal            | DA.2                        | Prioritize casting controls and encounter HP. Keep native setup and habitat controls. Place Journal progress near the top and use habitat disclosures and compact filters that expose matching results. Preserve safe detail navigation and discovery visibility. |
| DA.5 — Commerce and collections              | DA.3 contract               | Share category navigation and item hierarchy between inventory and commerce. Review native category selection, page density, cart visibility, and reserved-item guidance. Preserve server transaction rules.                                                      |
| DA.6 — Combat, recovery and exploration      | DA.2 and DA.4               | Reuse relevant readiness and outcome conventions across Dominion, fishing, Sanctum and Ruins. Keep the expedition map and keyboard model. Show persisted loot as a list and place valid next actions near summaries.                                              |
| DA.7 — Secondary locations and design system | DA.2–DA.6                   | Review Conclave, Registry, profiles, Reliquary and authentication. Preserve native choices, tabular data, lore and public artwork. Document resulting shared patterns and accessibility contracts.                                                                |
| DA.8 — Integrated closeout                   | DA.1–DA.7                   | Compare the required states at all four reference viewports. Record interaction checks, finding dispositions, review links and remaining manual verification.                                                                                                     |

Preserve dark surfaces, semantic colors, muted gold actions, Rajdhani headings and controls, Roboto body text and location art. Put immediate decisions first and keep secondary details available through progressive disclosure. Use the existing [design system](../design/design-system.md), native controls and server-rendered links. Consider contextual return links, actionable empty states and layout stability where browser evidence shows a gain. Route or layout variants, heading and disclosure details, and collection page sizes should be settled with browser evidence in the owning milestone.

## Progress

**Accepted for integration.** The maintainer completed design review and accepted DA.0–DA.8 as a combined candidate. Integrate the candidate in a single maintainer merge of [PR #71](https://github.com/damenend/drevan/pull/71) into `epic/fishing-v2`. It contains the overlap resolutions and verification for the combined changes.

PRs #64 through #70 are the historical milestone reviews. Once GitHub confirms that PR #71 merged into `epic/fishing-v2`, close any of those PRs that remain open as superseded by PR #71. Retain their review records.

The six non-blocking design observations and outstanding manual accessibility checks are recorded in the [closeout audit](../audits/2026-12-16-design-refinement-closeout.md). They remain follow-up work after design acceptance.

## DA.9 — Post-playtest UX refinements

**Implemented for review.** DA.9 starts from integrated revision `102bd897aced251e5cd3c60dc9a131b1c92288c7` on `epic/fishing-v2`.

- **DA.9a — Shared disclosure affordance.** Give native summaries a recognizable full-width surface, open state and focus treatment, with a compact variant for nested help. Verify keyboard, forced colors, reflow, and operation with JavaScript disabled.
- **DA.9b — Driftwater result presentation lifecycle.** Show completed outcomes in their immediate action context and preserve saved receipts, rewards, and pending encounters. Verify navigation, habitat and tackle changes, dismissal, refresh, interrupted responses, and gameplay state integrity.

Review the [post-playtest findings and verification](../audits/2026-12-16-design-refinement-closeout.md#da9-post-playtest-findings) before acceptance.

## Review and verification

Use focused feature branches and pull requests targeting `epic/fishing-v2`. Maintain deployment classification and leave changes for maintainer review. Use disposable saves and sessions. Any unexpected persistence or deployment-contract change requires approval. Do not deploy or merge into `main`.

Run the pinned runtime with locked dependencies, `yarn check`, `yarn build`, `yarn test:a11y`, and the compiled production test. Rebuild and review both generated Sass files when editing styles. Confirm hosted CI on each PR. Test deep links, history, native forms, enhancements, errors, stale requests, filtered and empty states, keyboard focus, forced colors, text resizing and narrow portrait and landscape reflow. Keep automated scans, browser interactions and manual assistive technology checks distinct. Target WCAG 2.2 AA.

Capture full-page and viewport-only comparisons using the four reference sizes. Store bulk images outside the source tree and record revision, fixture, viewport, and limitations in a manifest. See the [baseline and comparison matrix](../audits/2026-12-16-design-audit.md).
