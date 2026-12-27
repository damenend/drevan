# Testing Drevan

Run commands from the repository root after `nvm use`. Use the Yarn version in `package.json`.

| Command           | What it verifies                                                                               |
| ----------------- | ---------------------------------------------------------------------------------------------- |
| `yarn test`       | Node unit, HTTP integration, migration, and production-process tests.                          |
| `yarn test:watch` | The same test files in watch mode.                                                             |
| `yarn check`      | Formatting, lint, application, test and analysis types, and the Node suite.                    |
| `yarn test:a11y`  | Browser module compilation, Chromium journeys, axe checks, overflow, and keyboard interaction. |
| `yarn build`      | Compiled Node application and the Sass build.                                                  |

See [simulation checks and on-demand journeys](simulations.md) for `yarn typecheck:analysis` and deterministic analysis fixtures.

`yarn test` and `yarn test:watch` discover `tests/*.test.ts` and `tests/controlled/*.test.mjs`. Watch mode reruns affected tests on edits. Restart it after adding files so the shell expands both patterns again. Use Ctrl+C to stop. Browser checks, compiled runtime verification and the longer deployment campaigns are separate.

## Independent journeys

Run any command below on its own from the repository root. Each journey creates disposable data and exercises the named flow without a running development server.

```sh
yarn node --import tsx --test tests/equipment-journey.test.ts
yarn node --import tsx --test tests/purchase-journey.test.ts
yarn node --import tsx --test tests/bulk-sale-journey.test.ts
yarn node --import tsx --test tests/manual-sale-journey.test.ts
```

## Choose the smallest useful test

A **unit test** checks a rule in isolation, such as XP required for a level. An **HTTP integration test** submits a real request to Express and inspects the response and saved state, such as whether buying a potion both charges gold and grants inventory. A **browser accessibility test** opens the rendered page in Chromium and checks selected keyboard, accessibility, and layout outcomes. A **production runtime test** launches the app as a separate process to check deployment behavior such as session persistence after a restart.

- Keep rule cases in the matching domain file under [tests](../../tests/). Use fixed values for thresholds, controlled rolls for combat or loot, and deliberate Central calendar boundaries for daily limits.
- Use [game-routes.test.ts](../../tests/game-routes.test.ts) for server validation or game state that crosses routes and SQLite writes. Send real requests, assert the feedback or redirect, and inspect rewards, ownership, balances, or unchanged state after rejection. The suite shares a disposable player and resets its mutable state between cases. Keep cases serial when they use the shared player or mock Date or Math.random.
- Use [production-runtime.test.ts](../../tests/production-runtime.test.ts) for startup configuration, persistence across genuine process restarts, or interactions between isolated accounts. It uses the real catalog and child processes. Reserve this layer for behavior that depends on the runtime boundary.
- Use the [Chromium runner](../../scripts/test-accessibility.mjs) when keyboard use, interaction with real forms, result focus, or layout matters. Check named controls and landmarks alongside axe. Use fixture data to set up costly or random states and keep real player actions in the interaction under test.

The browser runner starts a [disposable game](../../scripts/accessibility/fixture.mjs) and [Chromium](../../scripts/accessibility/browser.mjs) once per run. Keep journeys in order because later checks reuse player state. The [scan helper](../../scripts/accessibility/scan.mjs) records axe findings and checks page width and HTTP status. Some interactions run after the last scan, including [purchase corrections](../../scripts/accessibility/commerce/purchase-corrections.mjs) with JavaScript disabled, storage blocked and normal browser settings. Check the process exit status and the [report](../design/accessibility.md#review-inconclusive-axe-results) before treating a run as complete.

Follow the [runner](../../scripts/test-accessibility.mjs) for journey order. Account navigation, Quarters, equipment, training and recovery have their own modules. Look under [commerce](../../scripts/accessibility/commerce/), [fishing](../../scripts/accessibility/fishing/) and [Ruins](../../scripts/accessibility/ruins/) for related journeys. The JavaScript-disabled tab carries the same player from signup validation through fishing, purchases and exploration. Leave the expedition active for the defeat and recovery checks in the main tab.

Run one domain or match one integration case by name.

```sh
yarn node --import tsx --test tests/fishing-ecology.test.ts tests/fishing-cast.test.ts tests/fishing-equipment.test.ts
yarn node --import tsx --test --test-name-pattern="equipment reads" tests/game-routes.test.ts
yarn node --import tsx --test --test-name-pattern="Ruins defeat" tests/game-routes.test.ts
yarn node --import tsx --test tests/production-runtime.test.ts
```

Run `yarn node --import tsx --test tests/equipment-comparison.test.ts tests/equipment-journey.test.ts` for slot replacements, caps, refusal and saved outcomes. Compare small and full pages in the equipment reads diagnostics. The normal stock or inventory query is separate from the single equipped lookup. Empty slots need no equipped lookup. Browser checks cover independent disclosures, cart quantities and keyboard focus with native and enhanced forms.

The equipment reads case records the player IDs for equipped-item lookups on each page and checks for a fresh lookup inside the potion transaction. It excludes stock and supply lists.

After `yarn build`, test the compiled application by running `DREVAN_TEST_COMPILED=1 yarn node --import tsx --test tests/production-runtime.test.ts`. Expect the focused Node test run to exit successfully with zero failures. The test harness and seed still use TypeScript. The application child starts a copy of `dist/app.js` directly under Node with access to the public assets and installed dependencies. It checks the version and commit identity in the startup log and verifies that Express serves browser modules with a JavaScript content type.

## Fixtures and diagnosis

The HTTP and browser suites configure absolute paths in fresh temporary directories before importing the runtime or seed. The route suite uses a small synthetic catalog for precise assertions. The browser and production suites load the real catalog. The production suite has a separate temporary session file. These fixtures model startup and proxy behavior on loopback. Fixtures use disposable accounts and restore mocked rolls or clocks after the case. Tests close browser, server, and database handles and remove their temporary directories.

- For a loopback `listen EPERM`, run in an environment that allows loopback networking. The suites bind only to loopback and never select an existing game database.
- For native SQLite module errors, verify the pinned Node version and reinstall the pinned dependencies. For schema or seed errors, check the failing temporary fixture and compare it with the checked-in migrations and catalog.
- For a missing Chromium binary, run `yarn playwright-core install chromium` or set `DREVAN_CHROMIUM` to the absolute path of an installed Chromium executable. The [accessibility guide](../design/accessibility.md#regression-procedure) describes HTML capture and manual checks.
- For HTTP form fixtures, send the test server's origin. For the production fixture, the HTTP client models the adjacent proxy's HTTPS scheme and the browser's public Host and Origin. Actual Tailscale verification takes place on the deployed service.

For Aptitudes, the [effect tests](../../tests/aptitude-effects.test.ts) check exact probability and potion boundaries. Route fixtures cover two concurrent submissions, XP changes, real activity effects, and an upgrade from migration 0021. The [Quarters journey](../../scripts/accessibility/quarters.mjs) opens the locked, unlocked, review, and confirmation flows and checks keyboard focus and forced colors. Run the [seeded balance comparison](../audits/2026-12-08-v25-aptitude-balance.md#reproduce-the-assessment) when evaluating formula changes.

## Before a release

Run these from a clean candidate checkout using the pinned tools. The compiled test uses the output from the build step.

```sh
yarn install --immutable
yarn build
yarn check
DREVAN_TEST_COMPILED=1 yarn node --import tsx --test tests/production-runtime.test.ts
yarn test:a11y
```

Verify the [CI result and build identity](releases.md) for the approved SHA. Rehearse clean initialization and any changed migration or catalog refresh with disposable data. Follow the [deployment guide](deployment.md) for the selected SHA, private HTTPS, and operational checks.

For gameplay milestone 6b, observe first-time Floor 1 exploration with a player who has no route hints. Solo staging can begin after Gate 3 while this verification is pending. Follow the [manual accessibility procedure](../design/accessibility.md#regression-procedure) for screen readers, text sizing, browser zoom, touch and orientation, high contrast, and cross-browser checks. Record tester observations and platforms alongside the automated results.

## Controlled deployment drills

Run `yarn node --test tests/controlled/recovery.test.mjs` for UTC retention, monitoring, failure and status rules. That fast suite substitutes the expedition check. For the separate hourly campaign, install restic and run `yarn build` first so the actual compiled expedition reader is available. Check that the worker accepts legacy and outside saves, rejects unknown floors and leftover data without changing the source or verified point, and captures a separate integrity alert during critical age. Run `node tests/controlled/hourly.mjs` for a disposable local restic campaign. It exercises WAL commits, restores exact IDs, forgets only named disposable snapshots across simulated capture years and prints simulated email. Record peak storage, contention and elapsed time. No external credentials required. Repeat monthly and after backup changes alongside the [replacement walkthrough](deployment-recovery.md#restore-on-a-replacement-machine).

For Linux, use the [installed helper procedure](deployment-automation.md#rehearse-the-installed-helper-on-disposable-linux) in a disposable guest with independent test storage. Include the [inactive plan](deployment-automation.md#hourly-protection-and-activation-plan). Hold the manual lock during starts, release it and expect the backup to retry while routine and controlled requests refuse contention. Reconnect by original ID, terminate a fixture worker during private HTTP 503 and reboot. Require a persistent closed gate and no replay. Recover independently in another guest. Verify fresh login and all three receipt types against unchanged balances and stock. Keep session recovery a separate fixture choice.

Run `yarn node --test tests/controlled/control.test.mjs` for the quick file-backed state, refusal, interruption and loopback guard tests. These run in `yarn check` too. Linux exercises the installed lock syntax. Other platforms skip that check. Use the [two-terminal fixture](deployment-automation.md#try-a-disposable-update) to exercise command transport and status.

Run `node tests/controlled/pair.mjs` from the repository root for the longer offline drill. It needs pinned Node and Yarn, cached Corepack and Yarn packages, a local restic executable, loopback access, several GiB of temporary space and local commits `065876f5f53749f3a32b627709389937bf4605f7` and `b9704df4ee52029f02144a7b96a35763b1914f42` with their parents. Missing inputs should fail the drill. It creates its own repository, six compiled builds, synthetic character, private session and encrypted local backup repositories. It never targets a real host or configured backup store.

The historical main and epic trees diverge. Only the offline conversion exercise uses that pair. Execution uses a disposable child of main with the epic tree and a separate compatible forward pair from PR #119. Check preserved balances, inventory IDs, equipment, HP, activity and sign-in, malformed trips, catalog failure, previous-reader refusal and matching backup recovery. Two additional disposable children inject a gold cap or lost inventory into 0031. Both must fail the stopped trial without source writes. A discrepancy injected after the write must keep the gate closed and backup intact. The fixture supplies local pointers and process adapters. It does not exercise production credentials, systemd, off-server transport or the eventual release pair.
