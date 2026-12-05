# Drevan gameplay philosophy

Drevan is a persistent, text-driven science-fantasy RPG about building a character worth caring about. Players progress through combat, exploration, equipment acquisition, wealth, and discovery. The game should create lasting accomplishment, aspiration, and personal investment while retaining the accessibility and technical simplicity of an early-2000s browser RPG.

Diablo II, World of Warcraft, and Alien Adoption Agency are useful references for character investment and progression, not production scope. Drevan should pursue the satisfaction of becoming stronger, acquiring desirable possessions, accumulating wealth, overcoming challenges, optimizing builds, and earning recognition without recreating the mechanics or scale of an AAA game.

This document owns durable design direction. The [roadmap](roadmap.md) owns commitments and sequence, [open questions](open-questions.md) owns unresolved mechanics, and the [gameplay references](../gameplay/README.md) describe implemented rules.

## Design principles

- **Meaningful progression.** Improvements should be noticeable, consequential, and reflected in the challenges a character can overcome.
- **Aspiration.** Players need goals beyond the next level: rare equipment, formidable opponents, wealth, deeper exploration, and prestigious accomplishments.
- **Reliable and exceptional progression.** Productive play should consistently advance an objective while preserving the possibility of an exceptional discovery.
- **Character identity.** Classes, attributes, and equipment should support distinct, viable builds, including unconventional ones.
- **Meaningful decisions.** Simple actions can be repeatable. Give players reasons to vary builds, equipment, preparation, resource spending, target selection, risk, and collection goals. Let activities support each other and add interaction complexity only when it improves a decision.
- **Economic purpose.** Gold, equipment, fish, and materials should have useful roles beyond immediate sale value.
- **Accomplishment and prestige.** Players should be able to recognize, measure, and demonstrate what they have achieved.
- **Player time and autonomy.** Support progress in short or extended sessions on the player's schedule. Avoid mandatory dailies, arbitrary daily limits, artificial energy gates, penalties for inactivity, required simultaneous play, and forced participation in particular activities. Difficulty, resource costs, consequences, and justified technical safeguards can give decisions weight.
- **Small communities.** Design for a population as small as about ten active players. Keep server-side validation, security, and data integrity as standard practice. Use observed play to decide when economic or competitive safeguards are warranted and keep them proportionate.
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

Combat, exploration, fishing, collection, trade and investment, and competition should each support legitimate progression. Players can specialize and still build a character worth progressing. Activities can offer distinct rewards and advantages, such as equipment from a dangerous expedition or a rare species from a particular fishing water.

At any point, a player should ideally see objectives at several horizons: an immediate decision or reward, a short-term purchase or encounter, a medium-term build or exploration goal, and a long-term possession or accomplishment. New work should strengthen at least one horizon and, where practical, connect more than one progression pillar.

## Character and itemization direction

Equipment should support both vertical progression toward greater power and horizontal progression through stat distributions, specialized roles, and tradeoffs. A higher-level item need not invalidate every lower-level one. Merchant equipment provides a reliable baseline. PvE equipment can offer distinctive tradeoffs or desirable rewards associated with an encounter or discovery.

When adding equipment, favor handcrafted items with deliberate, fixed modifiers. Progression tier, rarity, mechanical identity, and the quality of an individual copy are separate concepts. Keep per-copy quality exploratory. Introduce individual equipment tracking only if a selected feature needs it.

Equipment may favor an attribute or class without rigid class restrictions. Useful tradeoffs include offense for Speed, offense for Defense and Fortitude, frequent attacks versus strong individual attacks, and unusual attribute requirements that invite alternative allocations. Players should have reasons to retain more than one useful piece, but ordinary play should not demand constant swapping.

The classes are **Vanguard** (Strength, endurance and sustained combat), **Ranger** (Agility, precision and opening burst), and **Arcanist** (Intellect, escalating or sustained magical offense). Every class should continue to benefit from all offensive attributes, with stronger scaling from its preferred attribute. Class selection should follow an introduction to basic combat and attributes and give players an early way to shape their build. [Class rules](../gameplay/character.md#class-selection)

## Gameplay destinations

Dominion, The Ruins, and The Driftwater should each be enjoyable on their own and give players useful options elsewhere in the game.

### Dominion and asynchronous PvP

Training dummies introduce combat and remain available for repeatable practice. Dominion's long-term identity is build experimentation, player discovery, asynchronous PvP, and eventually competitive accomplishments. The Registry is currently a standalone directory. It should become Dominion's interface for finding opponents, with training separate and a rankings interface deferred until justified. [Current directory](../gameplay/activities.md)

From Dominion, open The Registry, search or filter, review matches, open a profile, choose a battle action, then review the battle summary. Default discovery should surface players near the attacker's level while allowing searches for stronger opponents. Candidate filters include name, minimum and maximum level, and class. Profiles should show enough character and combat information to make opponent selection informed.

Resolve fights automatically from isolated snapshots of both players' attributes, class, passives, equipment, derived combat stats, and maximum HP. Start both at full HP. Reuse the automated simulator where practical. PvE tests survival, exploration, and resource acquisition. PvP tests builds and opponent choice. PvP must leave both players' persistent HP, life state, equipment, and inventory intact, with no gold lost or transferred and no interruption to expeditions or other activities. An eligible defender can be offline, exploring, fishing, or shopping and never needs to accept individual challenges. Defender participation must leave ongoing play unaffected.

Reject self-challenges and enforce a minimum opponent level based on the attacker's level bracket on the server. Players may voluntarily challenge stronger opponents at any level. Allow repeat opponents without daily battle caps or opponent cooldowns so a small community can still test builds and equipment. Keep battle access, progression rewards, and any future ranking points independent. If play reveals reward farming, adjust reward eligibility while preserving legitimate challenges. [Eligibility questions and example brackets](open-questions.md#combat-and-pvp)

Battle records and explicitly awarded progression rewards may persist. Consider modest XP and gold rewards and offensive and defensive wins, losses, opponents, and history. Validate any awards on the server. History should reflect the encounter as fought, even after either player changes their build. Defer competitive currency, matchmaking, seasons, ranking algorithms, and sophisticated anti-farming systems.

### The Ruins

The Ruins is Drevan's primary exploration and PvE activity. Expeditions combine anticipation, discovery, combat, equipment and materials, and decisions about preparation, supplies, and how far to push. Favor a few distinct, replayable floors with varied encounters, discoveries, memorable bosses, and escalating challenges. Give harder content equipment and other rewards worth its risk and cost. Familiar floors should make growth visible, with enticing reasons to advance beyond repeatedly clearing the easiest floor. Keep movement simple and avoid new movement gates or energy requirements.

### The Driftwater

Fishing should offer relaxed, repeatable play with regular character XP from successful catches, income, resources, fishing equipment upgrades, and species discovery and collection. Players should be able to keep casting without a daily allowance and progress their character through fishing without needing combat or a separate fishing level. Keep the cast interaction simple. Revisit a minigame only if play demonstrates a clear need.

Choose equipment and optional bait, fish for desired catches, earn XP, sell or keep catches for use or collection, and reinvest in equipment and new fishing opportunities. Provide baseline fishing without purchased bait per cast. Specialized opportunities can require investment. Rod capability, hook suitability for particular species, bait that changes species odds or rarity, and waters with distinct catches are exploratory. Add categories only when each creates a distinct tradeoff. Before public release, evaluate reward generation, automation, and the economy under unlimited fishing. [Fishing questions](open-questions.md#fishing-and-processing)

## Worldbuilding and economic progression

Worldbuilding can inspire gameplay. Environments, creatures, civilizations, mysteries, and historical events can suggest encounters, expedition locations, equipment, resources, and activities. Some ideas serve the setting through atmosphere or storytelling alone. Let a proposed mechanic take shape as its purpose in the game becomes clear.

### Economic progression

Give gold desirable purchases and resources practical uses. Introduce new sources alongside reasons to spend where practical. Combat and fishing equipment, specialized bait or consumables, enchantments, processing and crafting, and character customization are candidate investments. Establish appealing choices before adjusting gold generation or prices through playtesting. Raising healing or revival costs or reducing payouts across the board offers players little to aspire to. Protect valuable items from accidental bulk actions when those items gain uses beyond sale.

## Accomplishment and competition

If achievements or public records prove worthwhile, start with trusted records of recognizable accomplishments. Achievements, titles, collections, and relic records are possible ways to make personal history and discovery visible.

Review competitive incentives and integrity needs after observing actual matchups and participation. Player trading has its own inventory and economic integrity requirements.

## Evaluating additions

Before expanding scope, ask:

- What desirable objective does this create or strengthen?
- How does productive play advance that objective?
- What decision, tradeoff, or character identity does it support?
- Which progression pillar does it deepen, and how does it connect to another?
- Does it respect optional play and the player's time?
- Can it be delivered as a small, understandable loop with reliable persistence?

Provisional values are useful for making a feature playable. Comprehensive numerical balance should follow enough equipment, class, enemy, and resource systems to make the comparison meaningful. Simulation can expose dominant strategies and edge cases, but it complements rather than replaces real sessions and player experience.
