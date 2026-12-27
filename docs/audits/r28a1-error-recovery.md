# Context-aware error recovery verification

The baseline is [PR #97](https://github.com/damenend/drevan/pull/97) on `epic/ruins-v2` at `1931518819a6fba3ea0089e8b2110de012931a5b`. Finding A8 identified a mismatch between the signed-in error page’s recovery link and the expedition guard. [Phase A findings](r28a1-frontend-architecture.md#prioritized-findings)

## Matched active-expedition comparison

Both captures use Chromium 159.0.8154.6 on macOS at 390 × 844 with the same cached Roboto and Rajdhani fonts. Sign in with a disposable character, use the normal entry form, and stay at tile zero. Open `/missing-page` from the same signed-in session. The error page starts at scroll position zero with the heading focused.

| Revision  | Error page                                                 | Link behavior                                                                                       |
| --------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Baseline  | [Before](r28a1-error-recovery/active-error-390-before.jpg) | **Return to The Quarters** requests `/game`, which responds with a 303 guard redirect to The Ruins. |
| Candidate | [After](r28a1-error-recovery/active-error-390-after.jpg)   | **Return to The Ruins** requests `/game/ruins` and receives the map with a 200 response directly.   |

Tab reaches the recovery link from the heading and Enter follows it in both captures. The character’s position and expedition snapshot are identical before and after recovery. The browser regression also checks HP, revision, progress and inventory across Back, reload, and navigation with JavaScript disabled. The HTTP regressions cover guest and signed-in defaults, an origin check that runs before player loading, explicit registration, Registry, Equipment and Inventory destinations, and the guard’s response to a separate request for The Quarters. [Browser fixtures](../../scripts/test-accessibility.mjs) · [Route fixtures](../../tests/game-routes.test.ts)

Manual browser and assistive-technology acceptance remains in R2.8c. [Accessibility regression procedure](../design/accessibility.md#regression-procedure)
