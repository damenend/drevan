# Drevan gameplay philosophy

Drevan is a persistent, text-driven science-fantasy RPG about building a character worth caring about. Players progress through combat, exploration, equipment acquisition, wealth, and discovery. The game should create lasting accomplishment, aspiration, and personal investment while retaining the accessibility and technical simplicity of an early-2000s browser RPG.

Diablo II, World of Warcraft, and Alien Adoption Agency are useful references for character investment and progression, not production scope. Drevan should pursue the satisfaction of becoming stronger, acquiring desirable possessions, accumulating wealth, overcoming challenges, optimizing builds, and earning recognition without recreating the mechanics or scale of an AAA game.

This document owns durable design direction. The [roadmap](roadmap.md) owns commitments and sequence, [open questions](open-questions.md) owns unresolved mechanics, and the [gameplay references](../gameplay/README.md) describe implemented rules.

## Design principles

- **Meaningful progression.** Improvements should be noticeable, consequential, and reflected in the challenges a character can overcome.
- **Aspiration.** Players need goals beyond the next level: rare equipment, formidable opponents, wealth, deeper exploration, and prestigious accomplishments.
- **Reliable and exceptional progression.** Productive play should consistently advance an objective while preserving the possibility of an exceptional discovery.
- **Character identity.** Class mechanics, specialization, and equipment should support distinct, viable builds, including unconventional ones.
- **Meaningful decisions.** Simple actions can be repeatable. Give players reasons to vary builds, equipment, preparation, resource spending, target selection, risk, and collection goals. Let activities support each other and add interaction complexity only when it improves a decision.
- **Economic purpose.** Gold, equipment, fish, and materials should have useful roles beyond immediate sale value.
- **Accomplishment and prestige.** Players should be able to recognize, measure, and demonstrate what they have achieved.
- **Player time and autonomy.** Support progress in short or extended sessions on the player's schedule. Avoid mandatory dailies, arbitrary daily limits, artificial energy gates, penalties for inactivity, required simultaneous play, and forced participation in particular activities. Difficulty, resource costs, consequences, and justified technical safeguards can give decisions weight.
- **Small communities.** Design for a population as small as about ten active players. Keep server-side validation, security, and data integrity as standard practice. Use observed play to decide when economic or competitive safeguards are warranted and keep them proportionate.
- **Depth over breadth.** Deepen and connect existing systems before adding unrelated activities.
- **Incremental complexity.** Add a mechanic when it creates demonstrated gameplay value, not merely because another RPG has it.
- **Optimization as opportunity.** General-purpose builds should remain viable for ordinary content. Specialization and preparation may provide an advantage without requiring constant gear changes or point resets.

Automated combat is a defining constraint, not a missing feature. Combat depth should come primarily from preparation, character builds, equipment, passives, enemy characteristics, and clearly explained automatic effects. Drevan should not require active ability selection or real-time input to make builds meaningful.

## What players should know

- **Character transparency.** Explain the player’s own stats, equipment, abilities and limits. Show what a change would actually do after bonuses and caps.
- **Discoverable world.** Let exploration, experiments and observation reveal enemies, places, rewards and strategies. A player can see their Rare Find bonus while still discovering what a fishing spot holds.
- **Knowledge as progression.** Where useful, keep a record of firsthand discoveries so players can return to what they learned.
- **Informed consequences.** Explain costs, commitments, restrictions, lasting consequences and meaningful risks before the player acts.
- **Meaningful clues.** Give players ways to investigate secrets while leaving room for surprise.
- **Player autonomy.** Show trade-offs and let players choose, including unconventional builds.
- **Optional optimization.** Ordinary play should remain viable without a guide, constant equipment swaps or a specialist build.

## Progression pillars

1. **Character power** grows through leveling and choices that improve combat effectiveness.
2. **Equipment** grows through acquisition and gives players ways to specialize their builds.
3. **Wealth** provides gold, resources, and long-term economic objectives.
4. **Discovery** rewards exploration, rare encounters, artifacts, and collections.
5. **Prestige** records personal bests, achievements, titles, and competition.

Combat, exploration, fishing, collection, trade and investment, and competition should each support legitimate progression. Players can specialize and still build a character worth progressing. Activities can offer distinct rewards and advantages, such as equipment from a dangerous expedition or a rare species from a particular fishing water.

At any point, a player should ideally see objectives at several horizons: an immediate decision or reward, a short-term purchase or encounter, a medium-term build or exploration goal, and a long-term possession or accomplishment. New work should strengthen at least one horizon and, where practical, connect more than one progression pillar.

## Character and itemization direction

Equipment should support both vertical progression toward greater power and horizontal progression through stat distributions, specialized roles, and tradeoffs. A higher-level item need not invalidate every lower-level one. Merchant equipment provides a reliable baseline. PvE equipment can offer distinctive tradeoffs or desirable rewards associated with an encounter or discovery.

Give each named item a consistent identity. A player can learn what an item does, decide whether to pursue it and rely on its base properties once earned. Let chance shape discoveries and encounters. Let players choose a known crafting result. Keep numerical growth modest enough for an older piece to earn its slot through a useful tradeoff.

Aim for equipment a player can describe in one sentence. A heavy weapon might cost Speed, giving the player a reason to keep a faster accessory. Judge the combination in both a difficult fight and a long expedition. A specialist can have an advantage in one setting while ordinary equipment remains useful elsewhere. [Crafting V1 design](crafting-v1.md)

Class selection should follow an introduction to basic combat and give players an early way to shape their build. Keep ordinary builds viable and allow equipment to reinforce class identity. The [V2 design record](character-progression-and-itemization-v2.md) owns the detailed direction for progression, specialization, and gear.

## Gameplay destinations

Dominion, The Ruins, and The Driftwater should each be enjoyable on their own and give players useful options elsewhere in the game.

### Dominion and asynchronous PvP

Training dummies introduce combat and remain available for repeatable practice. Dominion's long-term identity is build experimentation, player discovery, asynchronous PvP, and eventually competitive accomplishments. The Registry is currently a standalone directory. It should become Dominion's interface for finding opponents, with training separate and a rankings interface deferred until justified. [Current directory](../gameplay/activities.md)

From Dominion, open The Registry, search or filter, review matches, open a profile, choose a battle action, then review the battle summary. Default discovery should surface players near the attacker's level while allowing searches for stronger opponents. Candidate filters include name, minimum and maximum level, and class. Profiles should show enough character and combat information to make opponent selection informed.

Resolve fights automatically from isolated snapshots of both players' builds, including class, passives, equipment, and effective combat stats such as maximum HP. Start both at full HP. Reuse the automated simulator where practical. PvE tests survival, exploration, and resource acquisition. PvP tests builds and opponent choice. PvP must leave both players' persistent HP, life state, equipment, and inventory intact, with no gold lost or transferred and no interruption to expeditions or other activities. Defenders can participate without accepting each challenge or being online. The snapshot must preserve any activity they are already doing. Whether an active expedition affects attacker or defender eligibility is open. [Eligibility questions](open-questions.md#combat-and-pvp)

Reject self-challenges and enforce a minimum opponent level based on the attacker's level bracket on the server. Players may voluntarily challenge stronger opponents at any level. Keep repeat challenges available for build testing in a small community. Review repeat-opponent incentives separately from access. Keep battle access, progression rewards, and any future ranking points independent. If play reveals reward farming, adjust reward eligibility while preserving legitimate challenges. [Eligibility questions and example brackets](open-questions.md#combat-and-pvp)

Battle records and explicitly awarded progression rewards may persist. Consider modest XP and gold rewards and offensive and defensive wins, losses, opponents, and history. Validate any awards on the server. History should reflect the encounter as fought, even after either player changes their build. Defer competitive currency, matchmaking, seasons, ranking algorithms, and sophisticated anti-farming systems.

### The Ruins

The Ruins is Drevan's primary exploration and PvE activity. Expeditions combine anticipation, discovery, combat, equipment and materials, and decisions about preparation, supplies, and how far to push. Favor a few distinct, replayable floors with varied encounters, discoveries, memorable bosses, and escalating challenges. Give harder content equipment and other rewards worth its risk and cost. Familiar floors should make growth visible, with enticing reasons to advance beyond repeatedly clearing the easiest floor. Keep movement simple and avoid new movement gates or energy requirements.

### The Driftwater

Fishing is an ecological puzzle. Players learn which waters, equipment, and bait suit their goals by experimenting and observing catches. Keep the decision to cast simple and let players fish for relaxation, income, discoveries, or optional aquatic encounters.

Fishing should offer a meaningful path to character XP and economic progression without requiring combat or a separate fishing level. Reward knowledge and preparation, keep familiar waters worth revisiting, and let players continue casting at their own pace. The Fishing V2 design record owns the approved rules and scope. [Fishing V2](fishing-v2.md)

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
