# Database development

SQLite is the database engine that reads and writes data. The engine runs inside Drevan through the `better-sqlite3` driver. The SQLite file holds the saved data. Drizzle gives TypeScript code typed operations for reading and writing rows.

| Concept        | Why it matters in Drevan                                                                                                                                                                             |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schema         | [Table definitions](../../src/db/schema.ts) describe what each row can store. For example, inventory refers to a player and a catalog item.                                                          |
| Constraints    | SQLite enforces rules such as unique player names and valid references between tables. Route validation explains errors to players while database constraints protect saved data across write paths. |
| ORM operations | Drizzle builds SQL from table definitions and values. Use it to query or update the current rows, such as a player's gold and potion count.                                                          |
| Migrations     | [Ordered SQL files](../../drizzle/) upgrade the structure of existing databases and can transform old data as part of the upgrade.                                                                   |
| Seed data      | The [seed script](../../src/db/seed.ts) supplies catalog rows under the current schema. Catalog definitions describe the shared item. Player inventory and equipment store ownership of those items. |
| Transactions   | A group of writes commits as a unit. For example, a failed potion grant rolls back the matching gold deduction.                                                                                      |

Run commands from the repository root after `nvm use`. Runtime, Drizzle Kit, and the seed all read `DATABASE_URL` as a SQLite file path. The local default is `./data/game.sqlite` relative to the working directory. Production requires an absolute path to the migrated file.

[The package manifest](../../package.json) overrides `esbuild` only for `@esbuild-kit/core-utils`. Drizzle Kit's legacy loader brings in that package, whose `~0.18.20` range excludes the fix in `esbuild` 0.25.0. Drizzle Kit's direct `esbuild` range already allows patched versions. Revisit the override when a stable Drizzle Kit release drops the legacy loader or updates its dependency. Check `yarn why -R esbuild`, run `yarn deps:audit`, and verify `db:generate` and `db:migrate` against a disposable database after changing the dependency chain. [esbuild advisory](https://github.com/advisories/GHSA-67mh-4wv8-2f99) · [Drizzle Kit upstream issue](https://github.com/drizzle-team/drizzle-orm/issues/5481)

## Set up a fresh local database

Complete the environment setup in [Run Drevan locally](getting-started.md). Then run the following commands.

```sh
mkdir -p data
yarn db:migrate
yarn db:seed
```

On a fresh file, migrations create the tables. On an existing file, they apply pending changes. The seed loads the catalog and prints `Database seeded!` on success.

Production startup checks the table schema and the catalog rows needed for starter potions, Driftwater catches, and the Recall Beacon. If startup reports missing or invalid items, seed the intended database before restarting. An upgrade still needs the release's migration and catalog refresh steps.

## Add a column or change a table

1. Edit [src/db/schema.ts](../../src/db/schema.ts). For example, `defense: integer("defense").notNull().default(0)` makes defense required and gives existing users a starting value of zero when the column is added.
2. Run `yarn db:generate`. It compares your schema (the table definitions in TypeScript) with the last saved snapshot. It writes a migration (a SQL file with instructions for changing the tables) in `drizzle/` and updates the metadata in `drizzle/meta/`. The snapshot describes the resulting tables, and the journal lists the migrations in order.
3. Review the generated SQL, snapshot, and journal together. For a new column, look for `ALTER TABLE ... ADD` and check that the column type and default match your intent.
4. Run `yarn db:migrate`. This runs the migrations your database has yet to apply and records each one in the database.
5. Commit the schema change, the SQL migration, and the generated snapshot and journal changes together.

### Migrate existing player names

The unique name index compares names without regard to ASCII capitalization. Existing names retain their spelling and capitalization. If the migration reports a uniqueness error, find the conflicting names with this read-only query.

```sql
SELECT lower(name) AS player_name, count(*) AS matches
FROM users
GROUP BY lower(name)
HAVING count(*) > 1;
```

Resolve each conflict with the affected players before rerunning `yarn db:migrate`.

## Add an item to the catalog

1. Open [src/db/seed.ts](../../src/db/seed.ts) and add an entry to the appropriate catalog list. The current seed includes potions, weapons, armor, [Ruins materials and equipment](../../src/db/ruins-loot-catalog.ts), and the Recall Beacon. Copy a similar entry to see which fields it uses. The seed uses a description for the item type when an entry omits its own.
2. Run `yarn db:seed`. It inserts new item names and updates existing items with matching names. For example, changing the price of `Sword +1` updates that row. Changing its name creates a new row and leaves the original in place.

Fishing V2 fish and gear use stable keys and have a separate [catalog refresh procedure](#fishing-v2-catalog-refresh).

An item is a row in the existing table, so adding one only needs the seed script. If the item needs a new database column, apply the migration first and then run the seed.

The solo alpha catalog adds the level 20–100 Emporium pairs and two healing potions. [Migration 0019](../../drizzle/0019_numbered_equipment.sql) renames existing swords and armor in place so their IDs, inventory, and equipped slots are preserved. Back up an existing save, then run `yarn db:migrate` followed by `yarn db:seed` from the updated checkout with `DATABASE_URL` pointing to the intended game database. The earlier app looks up Ruins rewards by their old names, so rolling back to it requires the matching pre-migration backup. Follow the [deployment update and recovery guidance](deployment-updates.md).

## Review existing player data

Treat schema upgrades and catalog refreshes separately. After pulling catalog changes, apply pending migrations first, then seed. The seed preserves IDs on matching item names and leaves inventory and character progression intact. Equipped gear uses any updated bonuses. If a level requirement now exceeds the character's level, the seed clears that slot and the item stays in inventory. The Driftwater and The Ruins rely on seeded items.

Test migrations on a disposable database first when possible. Before a destructive operation or data reset, get maintainer approval. Take a consistent backup before repairing migration history or changing important existing data.

These migrations illustrate adjustments that preserved character progress.

- [0011](../../drizzle/0011_fortitude.sql) preserves spent HP points as Fortitude allocations.
- [0012](../../drizzle/0012_fortitude_health.sql) converts legacy base health and Fortitude to the nearest nonnegative base Fortitude, keeps allocated points, and clamps HP when the new cap is lower.
- [0013](../../drizzle/0013_character_class_and_speed.sql) keeps Agility and allocated Agility, initializes independent Speed from their sum, and converts the old weapon and armor Strength effect to Attack Power in place.
- [0017](../../drizzle/0017_tired_kronos.sql) adds separate Speed allocation storage. Existing characters start with zero allocated Speed and retain their base Speed and other spent points.

Migration 0014 introduced discovery persistence. At that revision, seeding refreshed the Ruins equipment, material, and price rows. Upgrading an existing save to the current checkout requires all pending migrations before seeding.

### V2 early equipment refresh

V2.6 changes the purchase prices of the level-8 and level-10 numbered pairs and adds class weapons and a loot accessory. Run the catalog seed before starting the updated app so the new Ruins rewards resolve to item rows. There is no new schema migration. The seed updates the numbered rows by name and preserves their IDs, buyback prices, and owned and equipped copies. Back up game and session data before rollout as described in the [update and rollback procedure](deployment-updates.md).

### Fishing V2 catalog refresh

**Aquatic signature buyback.** Stop the app, back up the save and run `yarn db:seed` before starting the updated version. No new migration is required. The refresh sets the five [signature sell prices](../planning/fishing-v2-content-catalog.md#signature-equipment) by fishing key. Existing stacks keep their IDs, quantities and protection settings. Unprotected, unequipped copies become eligible for individual and bulk sales. The previous version expects null sell prices and rejects the refreshed catalog at startup. Keep the matching pre-refresh backup for [recovery](deployment-recovery.md).

F2.8b.2 changes base catch XP in the compiled catalog. An existing Fishing V2 database needs no migration or seed rerun for this adjustment. Previously credited XP and saved receipts keep their original amounts. The initial Fishing V2 rollout still requires the migrations and catalog refresh below.

F2.7 activated the existing V2 schema and seed without another migration. SQLite retains the legacy daily cast columns. [Current casts](../../src/services/fishing/cast.ts) use the Central game date and habitat abundance. The [original allowance](https://github.com/damenend/drevan/blob/ba00013ca66b2ea996fd92495fcbdf3aaf853e1a/src/services/fishing.ts) and [its tests](https://github.com/damenend/drevan/blob/ba00013ca66b2ea996fd92495fcbdf3aaf853e1a/tests/fishing.test.ts) remain available at the F2.0 baseline.

Apply [migration 0026](../../drizzle/0026_fishing_v2_journal.sql) before running the Journal build. It adds empty ordinary catch aggregates and preserves F2.5 encounter records. The current seed is repeatable and does not infer Journal history from inventory or receipts.

Apply migration 0025 before refreshing the F2.5 catalog. The seed adds hunting stock and signature equipment by stable fishing key and preserves numeric inventory IDs across reruns. It also restores F2.4 pending hostile handoffs using the stored receipt. Earlier peaceful receipts carried no XP or durable observation history. The F2.5 seed leaves them as historical receipts. Run the new code and seed against a disposable copy during upgrade verification. Production checks the observation schema and catalog bindings at startup.

On a disposable database, apply the tracked migrations and then run `yarn db:seed`. F2.4 added no schema migration. The seed uses the existing `fishing_key` column from migration 0024 and loads the full ordinary catch catalog together with gear and dedicated bait.

The seed binds the existing Murkfin, Glassscale, and Astral Koi rows once by historic name and fish category. It then uses their keys to update metadata in place. This preserves numeric IDs, inventory stacks, character progression, and fishing setup and receipts. A conflicting binding aborts the transaction. Production startup requires the refreshed catalog and shipped art assets. [F2.9 rollout and rehearsal](releases.md#fishing-v2-private-alpha-release) · [Fishing V2 content catalog](../planning/fishing-v2-content-catalog.md)

### Fishing V2 equipment and bait

[Migration 0024](../../drizzle/0024_fishing_v2_equipment.sql) adds a unique nullable fishing key to items and permits an incomplete fishing setup. It preserves existing item IDs, inventory and fishing state. On a disposable database, apply the migration before running `yarn db:seed`. F2.3 introduced stable-key stock updates and in-place binding for Murkfin and Glassscale. See the current catalog refresh procedure above for the expanded F2.4 behavior. [F2.3 setup and catalog contracts](../planning/fishing-v2-implementation-roadmap.md#f23-equipment-bait-and-economy)

#### Proposed reconciliation for legacy tackle stacks

The Emporium treats any positive rod or hook stack as owned. The current change keeps old quantities and selected tackle intact while preventing new duplicate purchases, sales, and consumption. No migration or catalog refresh is required.

If a later cleanup is approved, first audit stacks with more than one rod or hook and record their character, item ID, and quantity in a backed-up report. In a controlled transaction, reduce only those stacks to one while preserving their item IDs and fishing keys. Selections use those keys, so the equipped piece will remain available. Verify the affected stack count, retained ownership, and active setups on a copy of the database before applying the cleanup. Any compensation decision belongs to that separate change.

### Fishing V2 core persistence

[Migration 0023](../../drizzle/0023_fishing_v2_core.sql) creates empty per-character fishing setup and per-character, per-habitat abundance tables. It preserves existing characters, inventory and item identities, legacy fishing counters, and expedition data. It adds no Journal history or catalog rows. A missing abundance row represents full abundance. The session database needed no migration for [F2.2](../planning/fishing-v2-implementation-roadmap.md#f22-persistence-and-core-casting).

### V2 aptitude migration

[Migration 0022](../../drizzle/0022_aptitude_allocations.sql) adds three bounded integer ranks and a form revision to the existing user table. Old and new characters start with zero invested ranks. Total points are derived from level, and migration leaves current HP, gold, gear, inventory, and expedition data in place. Legacy attributes and their historical balance remain readable. The session database needs no migration.

Back up the game and session databases together with game writes stopped. Apply the migration before starting the new release. Check an existing signed-in session, previously equipped gear, and an expedition in progress. For rollback, use the matching earlier release and pre-upgrade game backup. Follow the recovery procedure to choose between a fresh session store and a specifically approved paired session restore. This restores the save as of the backup. [Update and rollback procedure](deployment-updates.md)

### V2 equipment migration

[Migration 0021](../../drizzle/0021_equipment_foundation.sql) adds the accessory slot and nullable class and rarity fields. It retains existing equipped IDs and inventory references, marks existing weapons and armor Common, and assigns the existing material rarity groups. A null class requirement allows any class. A null rarity leaves the item unclassified.

After taking a consistent backup, apply the migration before refreshing the catalog. Seeding inserts the new accessories, updates matching names in place, and clears any slot that no longer matches the player's level or class. It caps current HP to the new effective maximum in the same transaction. For rollback, use the matching pre-upgrade release and backup so equipped accessories and saved HP agree. [Update and rollback procedure](deployment-updates.md)

### V2 progression migration

[Migration 0020](../../drizzle/0020_natural_progression.sql) keeps the old base and allocation columns as a read-only record and adds `legacy_unspent_points`. A null value identifies a character created after the upgrade. The recorded balance is calculated once from lifetime XP and spent points. Level-derived stats ignore the old columns. Current HP is capped at the new maximum without healing or reviving the character. The migration keeps player and item IDs, equipment and inventory, class, XP, gold, expedition state, and historical summaries.

With the service stopped, take consistent SQLite backups of both the game database and the session database. Apply the game migration, then run the catalog seed to recheck item eligibility. Start the V2 release with the same session store and signing secret for session continuity. Check an existing session, an active expedition, a previous summary, and equipped and spare copies before resuming play. To roll back the V2 upgrade, stop the service and restore the matching pre-upgrade release and game backup. Follow the recovery procedure for the session store. This restores the saved state at backup time. [Update procedure](deployment-updates.md#3-stop-writes-and-make-a-consistent-backup)

The migration rejects negative, non-integer, or unsafe numeric values in the legacy stat and balance fields, and invalid Attack Power or Defense catalog modifiers. If `v2_progression_requires_safe_integers` fails, start with these read-only queries on the intended backup and review any repairs before retrying.

```sql
SELECT id AS player_id FROM users
WHERE EXISTS (
  SELECT 1 FROM json_each(json_array(
    exp, hp, gold, strength, agility, intellect, fortitude, speed, defense,
    strength_points, agility_points, intellect_points, fortitude_points, speed_points
  )) WHERE type <> 'integer' OR value < 0 OR value > 9007199254740991
);

SELECT id AS item_id, name FROM items
WHERE effect IN ('attack_power', 'defense')
  AND (typeof(effect_value) <> 'integer' OR effect_value < 0 OR effect_value > 9007199254740991);
```

### Ruins multi-floor migration

[Migration 0027](../../drizzle/0027_ruins_multi_floor.sql) stores a versioned visit for each active Floor 1 trip and adds permanent unlocks keyed by character ID and floor key. It keeps the current tile, revision, balances, inventory, daily claim dates, and historical summaries. It transfers a saved clear bonus into the Floor 1 visit and keeps its credited rewards in the trip totals.

A missing visited-tile list uses the saved position and the historically implicit entrance. A known list keeps its original IDs and includes that entrance if needed. Missing enemy or cache lists become empty so legacy expeditions resume without surprise encounters or caches. The obsolete pending flag already had no effect under the legacy fallback. A saved stair tile in the explored list or the current position earns the permanent unlock. Historical summary totals alone never grant it.

The migration aborts in one transaction for malformed active JSON, invalid coordinates, unknown or overlapping saved placements, or invalid active statistics. Each recorded item, including an optional clear bonus potion, requires a positive safe-integer ID and quantity, a text name, and a text or null image. An optional rarity must be a recognized item rarity. A saved clear bonus requires nonnegative safe-integer gold and XP values. The migration preserves explicit null images and missing optional fields. An invalid record leaves the original schema and data intact. Review and resolve the failing row on a disposable copy with maintainer approval before attempting the migration again. Keep the original backup intact. The migration leaves inactive summaries as written and does not try to reconstruct their maps.

This is a controlled persistence transition. Stop writes and back up the game and session databases before applying the migration with the matching new app. To roll back, stop the app and restore the **matching pre-migration game backup** and its app release together, then follow the session recovery procedure. The old app requires the removed Floor 1 columns. Restoring the backup returns all game data to backup time, including progress outside The Ruins. No catalog or session schema change is required by R2.2. The integration milestone uses disposable saves. [Update and recovery procedure](deployment-updates.md)

### Ruins topology save compatibility

The [expedition reader](../../src/services/ruins/state.ts) accepts Floor 1 versions 1–2 and Floor 2 versions 1–5. Each visit needs its explicit floor key and integer definition version. Only first visits use current definitions. The player can stand on tile zero. The current floor must be present once and the position must be walkable on that version. Every visit must have readable exploration, enemies, discoveries and completion status. Placement checks allow historical ordinary enemy populations without regenerating them. Claims, clear bonuses, special victories and item rarity can be absent. A stored clear bonus requires a completed visit whose saved floor version awards a bonus. This applies to every visit, including floors the player has left. Migration 0027 also permits absent trip counters. An empty trip has SQL NULL for tile, state and counters. A historical receipt is independent of the active trip.

The reader and offline checker assess stored values. Following migration 0027, revisions range from 0 through 9,007,199,254,740,990. Trip counters range from 0 through JavaScript’s largest safe integer (9,007,199,254,740,991). Recorded item quantities start at 1 and have the same upper bound as counters. A readable trip can still have an action refused. At the last readable revision, an exit or entry cannot advance the revision. A potion can still be used if its quantity can increase safely because it leaves the revision alone.

The action transaction checks the next revision before resolving the action. It checks accumulated totals after all awards and before writing an active trip or final receipt. An unsafe total rolls back the entire action, including any inventory grants, floor unlocks and boss victories. Item use checks the new totals before consuming a unit. The original save remains readable. No counter is truncated or reset.

ENG.3 changes how the application handles unreadable rows. It adds no migration or backfill. Run the [offline check](deployment-recovery.md#check-saved-expeditions) before considering a controlled update.

R2.3 introduced Floor 2 definition version 2 and stored optional fixed interaction claims with the rest of the floor state. It required no SQL migration, catalog refresh, or session schema change. Existing version 1 visits keep their original definition. Historical summary rows remain as written.

R2.4 introduced Floor 2 definition version 3 and six stable enemy IDs. See [mining compatibility](#ruins-mining-compatibility) for the current floor versions. Saved versions 1 and 2 keep the enemies and terrain recorded for the visit. New battle logs can include ability actions. Existing summary and session reports render with their stored entries. The rewards referenced items already in the catalog, so R2.4 needed no SQL migration, catalog refresh, or report backfill. Use the controlled update procedure and keep the matching pre-update game backup for rollback to pre-R2.4 code.

An earlier release cannot read active visits that reference the new definition. Treat this as a controlled persistence transition. Stop writes and take a matching game and session backup for any later rollout. Restore the earlier app and its matching game backup together if reverting, then follow the session recovery procedure. [Update and recovery procedure](deployment-updates.md)

### Ruins special encounters migration

[Migration 0028](../../drizzle/0028_ruins_boss_victories.sql) creates the character and boss victory table with a unique pair and a cascading character foreign key. It leaves active visits and previous summaries in place. Use the controlled update procedure, take consistent game and session backups with writes stopped, then run `yarn db:migrate` and `yarn db:seed` against the intended game database before startup. The catalog refresh adds four exclusive rewards under stable item names. The session schema stays compatible.

R2.5 introduced Floor 2 version 4. R2.4 cannot interpret those visits. To roll back, stop writes and restore the matching pre-update release and game backup. Follow the session recovery procedure for a fresh or paired session store. Restoring the backup also reverts subsequent character progress, loot, and boss victories. [Update and recovery procedure](deployment-updates.md)

### Ruins mining compatibility

New visits use Floor 1 definition version 2 and Floor 2 definition version 5, introduced in R2.6. The existing discovery entries store mineral IDs and depletion. The current release can resume prior definitions, and existing summaries remain readable. The persistence change requires a controlled update. Stop writes, take matching game and session backups, and run `yarn db:seed` against the intended game database before startup. Seeding adds the Shovel and four material rows by stable names, retaining existing item IDs. R2.6 needs no new SQL migration, backfill, or session reset when upgrading from R2.5.

Production startup lists missing or invalid mining items and directs operators to run `yarn db:seed` against `DATABASE_URL`.

R2.5 cannot interpret the new floor versions. To roll back, stop writes and restore the matching pre-update game backup and release. The restore discards progress since that backup, including mining and Shovel purchases. Follow the session recovery procedure for a fresh or paired session store. [Update and recovery procedure](deployment-updates.md)

R2.6a refreshes the Shovel and four mineral image paths through the same seed. Existing databases need `yarn db:seed` to display the new artwork in inventory, trade, and future item receipts. Use the existing [controlled update procedure](deployment-updates.md) for a release containing this refresh. The seed updates the existing rows in place, preserving item IDs and inventory. The artwork refresh adds no SQL migration or session change. Previously finalized summaries retain their saved image paths, and the prior release can still read summaries written by R2.6a.

[PR #86](https://github.com/damenend/drevan/pull/86) reserved six images for future milestones. The [mining catalog](../../src/db/ruins-mining-catalog.ts) uses dedicated mineral images and leaves `mineral-deposit.webp`, `rare-ore.webp`, `epic-ore.webp`, `legendary-ore.webp`, `unidentified-relic.webp` and `ruins-trap.webp` unused.

### Crafting goals and reviews

Migration [0032](../../drizzle/0032_crafting_goals.sql) keeps one tracked recipe key per player. Migration [0033](../../drizzle/0033_crafting_reviews.sql) gives each review a separate ID. Both tables start empty. Apply both migrations and run the seed before startup. It adds five equipment definitions and keeps the existing Rot Shrimp stack. Seeding and startup [validate the six recipes](../../src/db/crafting-catalog.ts) against inventory items, including stable fishing keys. Reseeding preserves item IDs and stack protection.

The [review service](../../src/services/crafting/reviews.ts) verifies a signed form for one player, sign-in and recipe. A fresh form can start a review for 30 minutes. Each pending review gets 30 minutes from creation. A repeated submission finds the same row. Cancelled and rejected reviews keep their deadline. Each signed submission for a known recipe cleans up at most 16 expired rows.

The [version 1 snapshot](../../src/services/crafting/snapshot.ts) records the fee, gold balance, ingredient sale value, exact item IDs, names, counts, starting stacks and output requirements and modifiers. [Confirmation](../../src/services/crafting/finish.ts) checks a fresh preview under the SQLite write lock. A changed balance requires another review even when the craft is still affordable, because the promised remainder has changed. A failed write rolls back the fee, inputs, grant and status together.

The [Artificer routes](../../src/routes/game/crafting.tsx) redirect review, confirm and cancel submissions to read-only pages. The completed row is the receipt for seven days after confirmation. Read the saved snapshot to calculate the original remainders. Retrying a completed confirmation returns that receipt without consulting current inventory. Run `yarn node --import tsx --test tests/crafting-reviews.test.ts tests/crafting-journey.test.ts` to exercise the services and forms on disposable saves.

**Controlled update required.** Keep writes stopped while taking paired game and session backups, migrating and seeding. Verify schema, catalog and session recovery before reopening. The prior release cannot serve crafting reviews or receipts. Restoring a paired backup discards all progress since that backup. See the [update procedure](deployment-updates.md).

### Emporium orders

Migration [0031](../../drizzle/0031_commerce_orders.sql) adds `commerce_orders` and indexes for owner history and cleanup. Existing characters start with no historical orders. Production startup checks the new columns. Authentication stays in the separate session store. Orders hold a digest of the sign-in and a versioned snapshot of up to 256 distinct lines and 65,536 bytes. The [reader](../../src/services/commerce/orders.ts) checks identities, quantities, prices, totals and deadlines before use. It runs only for commerce.

Pending reviews expire after 30 minutes. Cancelled and rejected orders retain the original deadline. Receipts expire seven days after completion. Reads enforce expiry immediately. Each signed review submission examines up to 16 expired rows, preserving unreadable records outside the cleanup queue. Do not replay transactions to repair receipts.

ENG.6b.3c and ENG.6b.3d reuse 0031 without a schema change. Version 1 `buy` records keep their format. Version 1 `bulk-sale` records also require the authorized category and a unique inventory row ID on each item. Version 1 `manual-sale` records bind each selected catalog ID to a unique inventory row, quantity, name and positive unit sell price. They store total proceeds and omit category. The operation selects the reader. All three operations enforce the size limit in UTF-8 bytes and reject the whole selection if it does not fit.

**Controlled application update required.** The [compatibility marker](../../deployment-compatibility.txt) advances because the integrated bulk build cannot recover manual orders or receipts. Follow the [update procedure](deployment-updates.md) and [persistence transition rules](deployment-automation.md#mark-a-persistence-transition). Verify 0031 is installed, stop writes and retain matching game and session backups with the previous build. No catalog refresh or session reset is required for reviewed manual sales.

Rehearse the actual release pair on disposable copies. Compare purchase and bulk forms, pending orders and receipts, protected equipment, active expeditions and sessions. Test integrity, foreign keys, both form directions, restart recovery and paired restoration. The candidate retires immediate `/game/store/sell` and keeps `/game/store/sell-all` retired. The fallback lacks all four manual action routes and can still sell immediately on an old manual POST. Keep writes stopped during fallback assessment. Restoring the paired backup discards all later progress, including sales and purchases. Activation needs separate approval.

### Inventory protection migration

[Migration 0029](../../drizzle/0029_inventory_protection.sql) adds a required boolean to each inventory stack with a default of false. The migration adds a column in place and preserves stack IDs, quantities, ownership, equipped gear, fishing state and active expeditions. Inventory grants update quantities on existing rows and preserve protection. A catalog refresh updates item rows by stable name and leaves stack protection in place.

Use the [controlled update procedure](deployment-updates.md). Stop writes, take matching game and session backups, and run `yarn db:migrate` against the intended game database before activating the release. R2.7a requires no catalog refresh or session reset of its own. An update from before R2.6a still needs any preceding catalog and migration steps.

The previous build can read migrated rows but ignores their protection, so a code-only rollback can sell protected stacks. Stop writes and restore the matching pre-update game backup and release together, then follow the session recovery procedure. Restoring the backup returns game progress to backup time and discards protection choices made after the update. Review these consequences before rollback.

### Multi-stat equipment migration

[Migration 0030](../../drizzle/0030_equipment_modifiers.sql) adds a nullable JSON list in `items.equipment_modifiers` without rebuilding the table. A SQL NULL falls back to the equipment's `effect` and `effect_value`. A list describes the entire equipment profile, including an empty list. Consumables still use their single effect. Modifier values are nonnegative safe integers. Each type may appear once per piece. Direct stats and aptitude ranks use whole units, and probability or capacity bonuses use basis points (100 basis points equal one percentage point).

Storing the list on the catalog item keeps the existing IDs and equipment queries and avoids a join per modifier. The application validates the list shape and supported types. A catalog refresh updates managed rows by their existing keys and leaves inventory stack IDs, quantities, protection, and equipped references in place when requirements still apply.

For a later rollout, follow the [controlled update procedure](deployment-updates.md). Stop writes, back up the game and session databases, and apply the migration before starting the candidate. This milestone requires no catalog refresh or session reset of its own. Earlier builds can still use the legacy fields, so code rollback preserves the shipped profiles. Once catalog rows use explicit lists, older code will omit those bonuses. Review the actual catalog before choosing a rollback target and keep a compatible build or the matching backup available.

R2.7b.2 recognizes three additional types in explicit lists, `iron_resolve_mitigation_bonus`, `piercing_shot_penetration_bonus`, and `arcane_surge_chance_bonus`. Each uses basis points. This change needs no migration or catalog refresh. With the shipped catalog, PR #88 can read saves and battle reports written by R2.7b.2. It renders the stored damage and skips unknown Piercing Shot labels. It can show an ineffective surge as +0 damage. Before introducing these modifier types into a live catalog, review rollback against the actual inventory. PR #88 rejects unfamiliar types in explicit lists, so a code-only rollback with those rows present can cause loadout and item rendering errors. Keep a compatible rollback build or coordinate catalog restoration with the rollback.

### Persistent Ruins population migration

[Migration 0015](../../drizzle/0015_eager_peter_quill.sql) adds JSON columns for an expedition's enemy instances and explored tile IDs. New expeditions fill both columns on entry. An active expedition from an older version retains its position, rewards, discoveries, and revision. It resumes with its current square treated as explored and an empty legacy population; the next successful in-expedition action saves that compatibility state, while leaving clears it with the rest of the expedition. Its next expedition receives the normal randomized population. Apply the migration before starting the updated app.

### Ruins expedition summary migration

[Migration 0016](../../drizzle/0016_ruins_expedition_summary.sql) adds JSON columns for active expedition counters and the latest finalized summary. Existing active expeditions keep their map and character state. They start recording newly completed events after migration; existing explored tile IDs remain the source for their final unique-tile count. No earlier rewards or resource use are inferred. Starting a new expedition initializes a complete counter record, and completing it replaces the player's previous summary. New defeat and draw summaries include the final battle in the same JSON column. Older summaries continue to render their saved totals. Apply the migration before starting the updated app.

The [summary reader](../../src/services/ruins/summary.ts) checks the signed-in player’s raw `ruins_summary` only when the summary page opens. SQL NULL redirects to The Ruins. Unversioned and version 2 records use their saved totals and item details. In version 2, only a completed Floor 1 can record a bonus, and its details must match the summary’s copy. Both copies may be absent. Malformed JSON, JSON null and unsupported records return a local HTTP 409 without rewriting the column. The active expedition guard runs first. This read change requires no migration, backfill or session reset.

### Randomized Ruins discovery migration

[Migration 0014](../../drizzle/0014_randomized_ruins_discoveries.sql) adds nullable columns for the expedition's discovery records and the last Central gold claim date. Active expeditions retain their position, pending enemy, and earned rewards. The former repeatable caches had no claim history to backfill, so these expeditions receive no caches until their next entry. The first expedition started under the new rules generates fresh caches and starts tracking claims. Apply the migration before starting the updated app.

## Ruins named equipment refresh

R2.7b.3b uses the existing equipment modifier column from migration 0030. For a later controlled rollout, stop writes and take matching game and session backups. Run `yarn db:seed` before starting the new application. The refresh adds items by stable name and updates Dormant Microchip and Overseer's Ferrite in place. Production startup checks the named equipment profiles. Refreshing again preserves the catalog and owned IDs.

An undefeated enemy in an active visit uses the loot table loaded by the application when the enemy is defeated. Defeated enemies, claimed discoveries, finalized summaries, and earlier battle reports keep their saved results.

PR #89 can read the retained equipment modifiers and player saves. Rolling code back leaves the added rows and changed buyback prices in the database. Running the older seed resets older material prices to its own catalog and leaves new equipment in place. PR #88 and earlier cannot read the new class-passive modifier types. For an older fallback use a matching pre-activation backup and the corresponding build. Restoring the backup discards subsequent progress. [Controlled restore procedure](deployment-updates.md) · [Rehearsal evidence](../audits/r27b3b-equipment-catalog.md)

## Session storage

Production keeps sessions in a distinct `SESSION_DB_PATH`. Drevan creates the table and expiry index in that file at startup. Apply the tracked Drizzle migrations only to the game database. Keep the session directory private and writable by the service account. The [deployment recovery procedure](deployment-recovery.md#decide-whether-to-switch-code-or-restore-data) restores the game with a fresh session store and players sign in again.

## Troubleshooting

Start with the command that failed and its first error message. Run the checks below from the project root. The inspection examples use the `sqlite3` command-line tool. They use `-readonly` so a typo in the database path cannot create a new file.

### SQLite cannot open the database, or a command uses the wrong file

- For `unable to open database file`, check that `data/` exists and is writable. On a fresh checkout, run `mkdir -p data` before migrating.
- If migration succeeds but the app or seed reports `no such table` or `no such column`, check the path first. Runtime, Drizzle Kit, and seed all use `DATABASE_URL`. An exported value overrides `.env`. To target Drevan's local file explicitly, run `DATABASE_URL=./data/game.sqlite yarn db:migrate`.

### The SQLite driver fails to load

If the error mentions a missing or incompatible `better-sqlite3` native module, check your Node version. The SQLite driver includes compiled code that must match the Node version it runs under. If installation needs to compile it, follow the build tool requirements in the installer error for your platform. Run `nvm use` and `yarn install` from the project root, then retry the failed command.

### SQLite says the database is locked

For `SQLITE_BUSY` or `database is locked`, stop the dev server and close any database tools or other terminals that are still writing to the file. Retry the command once those writes have finished. Restart the server after the migration or seed completes.

### You see a `db:push` warning

Use `db:generate` and `db:migrate` for schema changes you want to keep in project history. `db:push` applies changes directly to the database without recording them as migrations. Mixing the two workflows on the same database can cause `db:migrate` to try adding a column that already exists.

If `db:push` reports potential data loss, cancel the prompt. Review the generated SQL and apply it through `db:migrate` when your database's migration history matches its schema.

### A new column is missing

1. Check that your schema change is saved in `src/db/schema.ts`. If `yarn db:generate` reports no changes, look in `drizzle/` for a migration that already adds the column. The generator compares the schema with the last snapshot, so a migration can exist even when the database still needs it.
2. Check that `DATABASE_URL` points to `./data/game.sqlite`, then run `yarn db:migrate`. To see the columns SQLite actually has, run the following command. Replace `users` with your table name if needed.

   ```sh
   sqlite3 -readonly data/game.sqlite "PRAGMA table_info(users);"
   ```

3. If the migration reports a duplicate column, compare the failing migration with the columns SQLite lists. A previous `db:push` may have applied the change without recording it. Back up the database before repairing its migration history. If the local data is disposable, you can instead rebuild it using the fresh database steps above after stopping the dev server and moving the old database to a backup location. The fresh database starts without the old users or their progress.

### A migration fails with a constraint error

A constraint is a rule the database enforces on stored data. A migration can fail if the existing rows would break a new rule.

- For `NOT NULL`, check what value existing rows should get. When adding a required column, use a database default if one value makes sense for all existing rows. If values need to vary, plan a migration that fills in the existing rows before enforcing the constraint.
- For `UNIQUE constraint failed`, check for duplicate values in the existing rows before adding a unique constraint. For `FOREIGN KEY constraint failed`, check that each ID points to an existing row in the related table. For example, an inventory row needs an existing user and item. Fix the underlying data or adjust the migration based on the intended rule.

### A migration file is missing after switching branches

Check that the SQL file, snapshot, and journal came from the same change. Restore the missing files from Git or switch back to the branch that contains them. Test schema changes on a separate local database if you switch frequently between branches with different schemas.

### A new item is missing or has the wrong values

1. Check the owning catalog. Ordinary fish come from [the fishing content catalog](../../src/db/fishing-content.ts). Most stock starts in `src/db/seed.ts`. Confirm the exact item name and the fields you edited. Most entries match by name. Fishing V2 entries match by key after initial legacy binding.
2. Run `yarn db:seed` and check for `Database seeded!`. If the error mentions a missing table or column, run the pending migrations first, then rerun the seed. For other errors, read the first error message and check the field it names against a working item.
3. Check what was saved. Replace `Sword +1` with the item you added or edited.

   ```sh
   sqlite3 -readonly data/game.sqlite "SELECT name, price, type FROM items WHERE name = 'Sword +1';"
   ```

   If no row is returned, check the spelling and confirm the seed ran from the project root. If the row is correct, check its intended source. A null purchase price keeps an item out of the Emporium purchase list. Reload the relevant game page after seeding. If the page still looks wrong after a local database rebuild, restart the dev server so it opens the current database file.
