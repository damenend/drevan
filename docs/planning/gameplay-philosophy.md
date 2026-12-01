# Drevan gameplay philosophy

Drevan is a persistent, text-driven science-fantasy RPG about building a character worth caring about. Players progress through combat, exploration, equipment acquisition, wealth, and discovery. The game should create lasting accomplishment, aspiration, and personal investment while retaining the accessibility and technical simplicity of an early-2000s browser RPG.

Diablo II, World of Warcraft, and Alien Adoption Agency are useful references for character investment and progression, not production scope. Drevan should pursue the satisfaction of becoming stronger, acquiring desirable possessions, accumulating wealth, overcoming challenges, optimizing builds, and earning recognition without recreating the mechanics or scale of an AAA game.

> **Combat tests your character. The rest of the game is about building that character.**

This document owns durable design direction. The [roadmap](roadmap.md) owns commitments and sequence, [open questions](open-questions.md) owns unresolved mechanics, and the [gameplay references](../gameplay/README.md) describe implemented rules.

## Design principles

- **Meaningful progression.** Improvements should be noticeable, consequential, and reflected in the challenges a character can overcome.
- **Aspiration.** Players need goals beyond the next level: rare equipment, formidable opponents, wealth, deeper exploration, and prestigious accomplishments.
- **Reliable and exceptional progression.** Productive play should consistently advance an objective while preserving the possibility of an exceptional discovery.
- **Character identity.** Classes, attributes, and equipment should support distinct, viable builds, including unconventional ones.
- **Meaningful decisions.** Preparation, resource allocation, equipment, and progression paths should involve understandable tradeoffs.
- **Economic purpose.** Gold, equipment, fish, and materials should have useful roles beyond immediate sale value.
- **Accomplishment and prestige.** Players should be able to recognize, measure, and demonstrate what they have achieved.
- **Respect for player time.** Players should return from desire, not obligation. Avoid unnecessary chores, punitive absence mechanics, and artificial restrictions.
- **Depth over breadth.** Deepen and connect existing systems before adding unrelated activities.
- **Incremental complexity.** Add a mechanic when it creates demonstrated gameplay value, not merely because another RPG has it.
- **Optimization as opportunity.** General-purpose builds should remain viable for ordinary content. Specialization and preparation may provide an advantage without requiring constant gear changes or attribute resets.

Automated combat is a defining constraint, not a missing feature. Combat depth should come primarily from preparation, character construction, attributes, equipment, passives, enemy characteristics, and clearly explained automatic effects. Drevan should not require active ability selection or real-time input to make builds meaningful.

## Progression pillars

1. **Character power** grows through levels, attributes, and combat effectiveness.
2. **Equipment** grows through acquisition and gives players ways to specialize their builds.
3. **Wealth** provides gold, resources, and long-term economic objectives.
4. **Discovery** rewards exploration, rare encounters, artifacts, and collections.
5. **Prestige** records personal bests, achievements, titles, and competition.

The pillars should reinforce one another without making every activity mandatory. Combat and exploration can produce equipment and resources; better equipment and deliberate builds open harder challenges; useful resources create economic choices; harder challenges produce discoveries and accomplishments; prestige makes that history visible. Alternative paths should let a player pursue the same broad objective through different parts of the game.

At any point, a player should ideally see objectives at several horizons: an immediate decision or reward, a short-term purchase or encounter, a medium-term build or exploration goal, and a long-term possession or accomplishment. New work should strengthen at least one horizon and, where practical, connect more than one progression pillar.

## Character and itemization direction

Equipment should support both vertical progression toward greater power and horizontal progression through stat distributions, specialized roles, and tradeoffs. A higher-level item need not invalidate every lower-level one. Merchant equipment provides a reliable baseline. PvE equipment can offer distinctive tradeoffs or desirable rewards associated with an encounter or discovery.

When adding equipment, favor handcrafted items with deliberate, fixed modifiers. Progression tier, rarity, mechanical identity, and the quality of an individual copy are separate concepts. Keep per-copy quality exploratory. Introduce individual equipment tracking only if a selected feature needs it.

Equipment may favor an attribute or class without rigid class restrictions. Useful tradeoffs include offense for Speed, offense for Defense and Fortitude, frequent attacks versus strong individual attacks, and unusual attribute requirements that invite alternative allocations. Players should have reasons to retain more than one useful piece, but ordinary play should not demand constant swapping.

The approved class identities are **Vanguard** (Strength; endurance and sustained combat), **Ranger** (Agility; precision and opening burst), and **Arcanist** (Intellect; escalating or sustained magical offense). Every class should continue to benefit from all offensive attributes, with stronger scaling from its preferred attribute. These names and identities are direction; the [roadmap](roadmap.md) must track any implementation migration and the gameplay references must continue to report the names actually shipped.

## Solo PvE, worldbuilding, and the economy

The Ruins should bring the progression pillars together. A good expedition gives players reasons to prepare, discover something worth pursuing, and decide how far to push. Returning to familiar challenges should make character growth visible. The [roadmap](roadmap.md#primary-gameplay-direction--the-ruins-and-solo-pve) covers the broad expansion priorities.

Worldbuilding can inspire gameplay. Environments, creatures, civilizations, mysteries, and historical events can suggest encounters, expedition locations, equipment, resources, and activities. Some ideas serve the setting through atmosphere or storytelling alone. Let a proposed mechanic take shape as its purpose in the game becomes clear.

Give resources uses that create choices. Introduce new ways to acquire and spend them together where practical. Fishing can support expedition preparation through income or supplies while remaining optional. If future systems give items uses beyond sale, protect valuable items from accidental bulk actions.

## Accomplishment and competition

If achievements or public records prove worthwhile, start with trusted records of recognizable accomplishments. Achievements, titles, collections, and relic records are possible ways to make personal history and discovery visible.

Build compelling solo PvE before introducing practice PvP. PvE gives the shared combat and progression systems room to develop. Competitive interactions need their own evaluation, and any later rankings, competitive rewards, or player trading would require stronger integrity controls.

## Evaluating additions

Before expanding scope, ask:

- What desirable objective does this create or strengthen?
- How does productive play advance that objective?
- What decision, tradeoff, or character identity does it support?
- Which progression pillar does it deepen, and how does it connect to another?
- Does it respect optional play and the player's time?
- Can it be delivered as a small, understandable loop with reliable persistence?

Provisional values are useful for making a feature playable. Comprehensive numerical balance should follow enough equipment, class, enemy, and resource systems to make the comparison meaningful. Simulation can expose dominant strategies and edge cases, but it complements rather than replaces real sessions and player experience.
