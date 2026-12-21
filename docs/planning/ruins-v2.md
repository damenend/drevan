# Ruins V2 design specification

**Status.** R2.1 specification submitted for maintainer review. The scope decisions below come from the expansion brief. Working proposals need playtesting or design approval before they become rules. [Implemented Floor 1 rules](../gameplay/ruins.md) · [Implementation roadmap](ruins-v2-implementation-roadmap.md)

## Established scope and rules

The Ruins remains Drevan's primary PvE exploration activity. Players prepare in Nexaris, move one tile at a time in cardinal directions, and weigh further discoveries against HP, supplies, and the route home. Movement has no stamina, energy, fee, or expedition allowance. Ordinary enemies stay concealed and fight automatically on entry. Earlier floors should remain worth revisiting through exclusive materials, equipment, and encounters.

- **Character progression.** Discovering the Floor 1 staircase permanently unlocks Floor 2 for that character. Earned direct entry is available for previously unlocked floors. Later floors may require a boss victory, key, or other prerequisite. Floor access has no strict character-level requirement. Floor 2 should be manageable for a reasonably equipped level 10 character. A steeper challenge can begin beyond it.
- **Expedition progress.** Players can travel between accessible floors during one expedition. Each floor retains its own exploration, surviving encounters, and claimed discoveries for the duration of the trip. HP, consumables and rewards carry between floors without automatic healing. Unlocks and boss prerequisites survive the trip. Preserve the Recall Beacon, rewards earned before defeat or draw, and optional completion bonuses. Summaries should show floors visited, exploration and completions by floor, and what ended the trip.
- **Maps.** Handcraft the topology and fixed points of interest. Randomize encounters and discoveries across eligible tiles. Support walls, water, branching paths, and optional chambers. Retain fog of war and keep concealed enemies out of markup and movement labels. Completion considers reachable, traversable tiles. Keep movement comfortable on touch and operable by keyboard and screen reader. Procedural maps and larger-map navigation are deferred.
- **Encounters.** Give enemies distinct combat profiles and add rare and elite encounters. Floor 2 has one fixed-location, optional boss with exclusive named equipment and materials. Its first victory records a permanent prerequisite for deeper progression. Later expeditions may offer the boss again without a daily limit. Floor 3 is outside this epic.
- **Discoveries.** Add rewards beyond gold and potion caches, with explicit interaction for selected discoveries. Basic mining uses a shovel and a small set of mineral deposits that deplete within a trip. Distribute materials across floors. Establish inventory protection before materials gain meaningful crafting uses. Advanced tools, professions, extraction efficiency and comprehensive crafting integration are separate work.
- **Equipment.** Handcraft profiles with build tradeoffs for Vanguard, Ranger, and Arcanist. Rare drops reward exploration and remain optional for ordinary progression. Preserve Floor 1 economy and combat values unless a later test establishes a specific reason to change them.

## Working proposals

- Start Floor 2 at 7×7. Reserve arrival tiles, stairs and fixed interaction points before distributing ordinary encounters. Validate connectivity from every allowed entry. The optional boss must leave a viable path for exploration and safe retreat without engagement.
- Use merchant stock for reliable progression and dungeon rewards for specialized builds. Test accessibility of the merchant loadout separately from class-specific or rare dungeon drops.
- Pilot a small number of explainable abilities such as regeneration, frenzy, or retaliation. Start with distinct attack, defense, HP and timing profiles, then test each ability's activation, counterplay and reporting before adding another.
- Report floor visits, reached versus reachable squares, encounters and completion alongside trip-wide rewards and supplies. Keep historical totals readable.
- Build on a former research facility. Magic grows stronger nearer the planet's magically attuned core. Reveal that history through environments, enemies, relics, gear descriptions and discoveries. Working names are **The Outer Complex** for Floor 1, **The Resonance Labs** for Floor 2, and **The Containment Architect** for its boss. Candidate inhabitants include Resonance Drones, Ferrite Sentinels, Ruptured Specimens, Containment Wraiths, Hemovores and Corrupted Researchers. Names, exact lore, stats, reward tables and content quantities are provisional.

## Decisions awaiting review

- **R2.2.** Choose the direct-entry checkpoint, staircase action and visibility after unlock, paired arrival squares, normal exit and shortcut rules. Decide how to treat staircase exploration saved before the expansion. Approve the migration, rollback and summary contracts in the [architecture audit](../audits/2026-12-21-r21-ruins-baseline.md#r22-recommendations).
- **R2.3–R2.5.** Decide how terrain becomes visible, which interactions count toward completion, how rare enemies and elites are signaled, and whether a boss rematch is always available per trip. Keep ordinary completion achievable while skipping the boss.
- **R2.6–R2.7.** Decide how shovels are obtained, what happens when a mining grant cannot fit, which stacks can be protected from bulk sale, and which rewards make each floor worth returning to.
- **R2.8–R2.9.** Approve creative names and canonical details, select reference builds and trip goals for Floor 2, and validate the experience with first-time players and assistive technology.
