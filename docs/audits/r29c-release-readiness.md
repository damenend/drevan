# R2.9c Ruins V2 release rehearsal

**December 26, 2026 · Hold alpha.** The local upgrade and recovery drills passed. The previous application refused to start on the upgraded game database. A rollback needs the matching pre-update game backup and build. The tested epic has divergent history from `main`. Keep the [release gate](../planning/ruins-v2-implementation-roadmap.md#r29-gates) open for the actual release pair and outstanding player checks.

## Revisions and deployment compatibility

| Role                | Verified Git commit                        | Evidence                                                                                                                                                                                                                                                              |
| ------------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Prior application   | `065876f5f53749f3a32b627709389937bf4605f7` | Fetched `main`, [PR #110](https://github.com/damenend/drevan/pull/110). The [Foundations record](../planning/engineering-foundations-roadmap.md) reports deployment. Running host identity was not queried.                                                           |
| Rehearsal candidate | `0e532dc4c26d6a73ef3c121854ae42bfa62892c4` | Fetched `epic/ruins-v2`, [PR #132](https://github.com/damenend/drevan/pull/132). Both PR checks passed in [Actions](https://github.com/damenend/drevan/actions/runs/51998860006). The squash and reviewed head share tree `be4f6caf0bbf843469dac4f16b5271cf9652e35c`. |

Both compiled builds reported `0.1.0-alpha.3` and their respective full commit IDs. Use the SHA to distinguish them. The version decision and CI for an eventual release on `main` remain open.

Run from the candidate with complete local history. Compare the two trees directly so the comparison includes changes on both branches.

```sh
prior=065876f5f53749f3a32b627709389937bf4605f7
candidate=0e532dc4c26d6a73ef3c121854ae42bfa62892c4
git rev-list --left-right --count "$prior...$candidate"
git merge-tree --write-tree "$prior" "$candidate"
git diff --name-status "$prior" "$candidate"
yarn deploy:plan --from "$prior" --to "$candidate"
```

Git counted one commit unique to `main` and 52 unique to the epic. [PR #111](https://github.com/damenend/drevan/pull/111) backported the dependency fix. Git's trial merge produced the epic tree without conflicts. This computation leaves both branches unchanged. The [planner](../development/deployment-automation.md) blocked routine deployment on ancestry and classified 282 of 480 changed paths as restricted. Even after integration, the changed persistence marker, five migrations and catalog refresh require a controlled update. Review the changed CI and deployment tools separately. No installed policy or automation setting was inspected or changed.

## Clean builds and tests

Use fresh checkouts without local environment files, Node 26.13.1 and Yarn 4.18.1. Run `yarn install --immutable` and `yarn build` in each. Compare `dist/build-identity.json` with `git rev-parse HEAD` and confirm a clean `git status --porcelain`. Both passed on macOS arm64. Yarn warned about disabled dependency build scripts. SQLite and authentication worked in both compiled applications.

| Candidate check                                                                         | Local result                                                                                                                                                                                       |
| --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `yarn check`                                                                            | Formatting, lint and types passed. 416 tests passed, zero failed. Two Linux lock checks skipped on macOS.                                                                                          |
| `DREVAN_TEST_COMPILED=1 yarn node --import tsx --test tests/production-runtime.test.ts` | Four passed. The compatible switch in this suite uses a fixture. The two actual builds were tested separately below.                                                                               |
| `yarn test:a11y`                                                                        | Chromium 159.0.8154.113 and axe-core 4.14.1 completed 195 scans and interaction checks with zero confirmed violations. Manual review covers 612 occurrences in 97 states grouped into 53 findings. |

## Reproduce on disposable copies

Use the [isolated runtime procedure](../development/deployment-recovery.md#check-a-candidate-against-restored-data) with generated credentials, a separate absolute game and session path per trial and loopback only. The compiled servers received simulated HTTPS proxy headers. The rehearsal used four synthetic prior accounts, one fresh account and a temporary local restic 0.20.0 repository. It did not access alpha, private backups or a real proxy.

1. **Fresh install.** Run `yarn db:migrate` then `yarn db:seed` on an empty candidate database. Repeat both. All 32 migration records and 116 catalog rows including IDs stayed the same. Register and enter The Ruins. Floor 1 started at tile 0 with definition version 2.
2. **Baseline.** Migrate and seed a separate prior database through 0026 (27 migration records, 90 items). Register the four accounts below. Set fixture equipment, stats and encounters directly and use the prior HTTP actions to create trips, a defeat and a fishing receipt. Stop the server. Capture the two databases and prior SHA in `release.txt` together. Run `restic check --read-data` and restore that exact snapshot with `--verify` into separate empty directories for each trial.
3. **Forward upgrade.** Keep the session file and signing secret. Run the candidate migration and seed commands on a restored game. [0027](../development/database.md#ruins-multi-floor-migration) moves active visits into versioned state and adds unlocks. 0028 adds boss victories, 0029 adds stack protection, 0030 adds equipment modifiers and 0031 adds commerce orders. Refresh the [catalog](../development/database.md#ruins-named-equipment-refresh) before startup. The original 27 migrations matched the prefix and all 32 SQL hashes matched the fresh install. All 90 legacy item IDs still named the same items. Stack IDs, owners, quantities and item references matched. Protection started off and order history started empty. Repeating both commands preserved the compared game rows and all 116 catalog rows.
4. **Check the copies.** Expect `PRAGMA integrity_check` to return `ok` and `PRAGMA foreign_key_check` to return no rows for each database. Both passed. Run `yarn node scripts/check-ruins-saves.mjs "$DATABASE_URL"` against the upgraded copy. It reported three outside, one active and zero unsupported before and after descent. After exit all four were outside.

### Player outcomes

All four original cookies worked after the switch. The same game file and session store also survived a candidate process restart.

| Prior fixture                                                                                                                           | Observed result                                                                                                                                                                                                                                                                                                                                       |
| --------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Explorer with Sword +1, 6,300 XP, 35 HP and Luck 1. Move east through an 8-gold cache to the stairs. Leave a Vault Scavenger on tile 7. | Floor 1 kept version 1, tile 2, revision 3, stats, equipment, exploration, enemy and claimed cache. Only this character unlocked Floor 2. Descend opened version 5. Replaying the stale descent left the save unchanged. After restart the explorer ascended, retraced the cache and exited with exactly 8 gold on the two-floor version 2 receipt.   |
| One HP, forced Alloy Warden encounter on tile 1                                                                                         | The prior unversioned defeat report retained its bytes and rendered the final encounter and enemy.                                                                                                                                                                                                                                                    |
| Merchant with spare swords and armor                                                                                                    | The old buy, manual sale and bulk sale submissions redirected without changing balances or inventory. The merchant completed a reviewed purchase, a manual sale and a bulk sale, then protected Armor +1. After restart the protection remained. Repeating each confirmation returned its receipt without another charge, credit or inventory change. |
| Angler with a simple rod and iron hook                                                                                                  | A prior Nexaris Spring cast wrote a receipt. The Driftwater opened and the saved setup, receipt, abundance and observation tables matched the baseline. The cast outcome was random.                                                                                                                                                                  |

### Failure and recovery drills

- **Invalid old trip.** Set the active tile to 49 on a separate prior copy. Migration failed with exit 1. Running the 0027 SQL in a transaction confirmed the named Floor 1 guard. The old records matched and no unlock table remained. Stop and investigate the preserved copy.
- **Invalid new records.** A separate copy with an unknown visit version caused the compiled checker to exit 1 with one unsupported character. Gameplay returned HTTP 409. Another character's broken summary returned 409 only on the summary page and still allowed access to The Quarters. The reads preserved both records.
- **Code-only rollback failed.** Start the prior compiled app on a separate backup of the candidate-written pair. It exited 1 at the game schema check before sign-in. Migration 0027 removes required Floor 1 columns. The earlier build also lacks protection, multi-floor saves and reviewed orders. Do not run old migrations or seed commands to repair this mismatch.
- **Matched recovery passed.** Restore the pre-upgrade snapshot to a clean directory, verify the SHA and start that exact prior build without migrating. With the synthetic session pair the explorer resumed at tile 2, moved west without a second award and the defeat report reopened. On a separate game-only restore with a fresh session store and signing secret, a new login resumed the same stair position.

Restoring this point erased the later Floor 2 visit and receipt, protection choice and three transactions. The pre-existing stair position and gold remained. A real restore loses **all writes after capture** across accounts, including later signups, progress, equipment, boss victories and fishing. Preserve the incident files first and assess a forward repair. Obtain explicit approval for the recovery point and loss. Default to fresh sign-in. Restoring sessions separately requires approval because it can revive revoked access. [Recovery procedure](../development/deployment-recovery.md#decide-whether-to-switch-code-or-restore-data)

## Before any release

- Resolve the [integrated presentation](r28c-integrated-review.md#remaining-acceptance) and [player checks](r29b-player-accessibility.md#hands-on-acceptance-record), including native Safari log navigation. Record the maintainer's decision.
- Verify the actual running SHA and exact integrated candidate. Repeat ancestry, cumulative policy, [clean checks](../development/testing.md#before-a-release) and hosted validation on those revisions. Coordinate automation before any approved integration into `main`.
- Rehearse with an authorized, verified off-server copy and the matching release. Check account counts, unsupported saves, session behavior and recovery. The local synthetic snapshot was discarded and cannot serve as a recovery point.
- Require explicit approval before a [controlled update](../development/deployment-updates.md). Stop writers and verify a fresh paired backup off-server. Keep access closed on an unexplained difference. Verify identity, private HTTPS, sign-in and saved progress on the host before reopening.
