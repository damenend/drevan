# Update Driftwater actions in place

**Status.** The original line-cast enhancement shipped with the alpha fishing loop. F2.7 extends it on the Fishing V2 integration branch. [Milestone and rollout gates](../../planning/fishing-v2-implementation-roadmap.md#f27-integrated-driftwater-experience)

The signed-in forms submit to the same authenticated cast and encounter routes with or without JavaScript. Casts carry the displayed revision, habitat, and Central game date. Encounter actions carry the committed encounter revision and the player's decision. SQLite transactions protect inventory, rewards, discoveries, and encounter resolution from duplicate writes. Native POSTs redirect with 303. The destination reads the latest saved receipt or encounter resolution from the game database.

The existing Fetch module sends an explicit Accept header for cast and encounter actions. Express returns the same server-rendered controls, status, and result as a private HTML fragment with `Vary: Accept` and `Cache-Control: private, no-store`. The module updates this part of the page and keeps ordinary casting focus in place. A new decision or terminal result receives focus when the active action disappears. Location and setup forms use normal navigation.

The browser blocks competing submissions until it receives an authoritative fragment. A dropped response can follow a successful write. A failed request, unexpected redirect, or invalid response offers a GET to The Driftwater so the sign-in and expedition guards run again. The browser refreshes a page restored from the back-forward cache. The server revision also protects old forms when JavaScript is disabled.

Removing the page script restores native navigation for all forms. F2.7 uses the existing Fishing V2 tables and drops the old one-time fishing report from live session behavior. [Integration architecture](../architecture.md#rules-and-persistence)
