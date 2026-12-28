# Open design questions

Use this reference for unresolved gameplay decisions and candidate values. The [gameplay philosophy](gameplay-philosophy.md) owns durable direction, the [roadmap](roadmap.md) tracks milestone scope, and the [gameplay references](../gameplay/README.md) describe implemented rules.

Use playtest findings and creative review to decide which questions warrant investigation. V2 owns foundational choices about growth, specialization, and existing saves, plus mathematical questions about Speed, damage, and equipment. The sections below cover related alpha decisions and future content. [V2 questions](character-progression-and-itemization-v2.md#questions-for-analysis-and-playtesting) · [Historical alternatives](character-progression-and-itemization-v2.md#alternatives-considered)

## Basic progression

- Does the level 3 class milestone give players enough time to learn combat? Which later milestones, including level 10, would give players useful new goals? In timed sessions, how much of the faster early pace reported in V2 comes from encounter difficulty and activity choice? [Manual progression findings](../audits/2026-12-08-v27-integrated-gameplay.md#early-progression)

## Aptitudes

- Do free alpha resets support experimentation, or do players routinely reset for each activity? Compare fishing days, potion-heavy trips, and time spent managing builds before choosing a longer-term policy.
- Do stronger potions and longer expeditions give Endurance enough visible rank breakpoints? At higher levels, where can additional aptitudes give players a reason to move points once early bonuses approach their ceilings?
- Do reagent uses, new fishing goals, and more demanding expeditions give players reasons to choose Luck or Endurance alongside Dexterity? The manual Vanguard saw immediate value from critical hits and little need for more reagent drops or healing in the available content. [Manual aptitude findings](../audits/2026-12-08-v27-integrated-gameplay.md#aptitude-specialization)

[Phase A balance assessment](../audits/2026-12-08-v25-aptitude-balance.md) · [Approved direction](character-progression-and-itemization-v2.md#aptitudes)

## Combat and PvP

- Does Dummy 3's efficiency per simulated attack lead players to repeat it in actual sessions, and do higher-payout encounters feel worthwhile after recovery? The maintainer accepted retaining the measured curve for V2.8. Keep this as an observation in solo play. [Dominion training audit](../audits/2026-12-08-v27-dominion-training.md#recommendation-and-maintainer-decision)
- Which fights should qualify for drops or potential contracts, records, and titles?
- **Initiating attacker.** Can a player start a Dominion challenge while on an expedition or at zero persistent HP? The current expedition guard blocks access to Dominion.
- **Defender.** Earlier philosophy allowed exploring defenders because snapshot combat can leave their ongoing expedition untouched. Previous discussion also considered expedition-based exclusions. Confirm defender eligibility separately from access to the battle action. Can a persistently defeated character defend, and does either role require explicit registration?
- How wide should the default Registry search be? Which profile stats and equipment details help players select opponents?
- Which battles merit modest XP or gold, which history should be visible, and how should capped fights be reported? Review repeat-opponent rewards using actual play.

Exact lower eligibility bounds remain open. The following brackets are illustrative. Similar brackets could extend through the remaining levels.

| Attacker level | Minimum opponent level |
| -------------- | ---------------------: |
| 1–5            |                      1 |
| 6–10           |                      5 |
| 11–20          |                     10 |
| 21–30          |                     20 |
| 31–40          |                     30 |

## Class passives

The [class passive reference](../gameplay/character.md#class-passives) lists the implemented effects and provisional values.

- Do the provisional values make each class recognizable across encounters?
- How should future equipment and temporary effects interact with class passives?

## Named NPCs

- How should boss difficulty compare with a training dummy? Should recommended levels be advisory, and should direct challenges require a bounty?
- What rewards justify the challenge, and how would repeat victories affect the economy? When would the NPC catalog benefit from database-backed definitions?

## Triggered equipment effects

Resolve triggers, critical interactions, and stacking against concrete item designs. [V2 exceptional effects](character-progression-and-itemization-v2.md#exceptional-effects)

## Temporary combat effects

- What counts toward duration, and should Poison tick before or after the affected fighter acts? How should the log and result handle a lethal tick?
- Which effects should stack, what limits make sense, and how should effects resolve when a fight hits the attack cap?

## Exploration

- How many floors would sustain meaningful exploration? Which environments, enemies, bosses, encounter mechanics, and story discoveries would give each floor a distinct identity?
- How should deeper floors change difficulty and reward different preparations? For a defensive build that can sustain repeated Floor 1 trips, when do supplies and retreat become consequential on a deeper floor? [Manual expedition findings](../audits/2026-12-08-v27-integrated-gameplay.md#floor-1-sustainability)
- The [Ruins guide](../gameplay/ruins.md#unlocking-and-travelling-between-floors) covers the current Floor 2 unlock and direct entry rules. What prerequisites or optional sealed areas would suit later floors?
- What rewards make expeditions worth choosing over another training fight? The [current discovery rules](../gameplay/ruins.md#exploration-discoveries) implement the split limits tested in the [historical cache trial](../audits/balance-playtests.md#floor-1-live-cache-trial). Will players restart trips solely to stock potions, and would that change the value of Scavenger drops?

- How do players orient themselves and recognize discoveries with the [current map markers](../gameplay/ruins.md#map-visibility-and-persistence)? Compare narrow-screen and keyboard flows.
- At an enemy tile, how should current HP, enemy details, choices, and map compete for space? Can players find the result, remaining HP, and full log before resuming?
- How visible should normal exit and Recall be beside healing controls? Can players distinguish both from automatic return after defeat or a draw?

## Equipment and rarity

Base equipment has fixed, deliberately designed modifiers. Progression tiers and rarity are separate concepts. Universal equipment should remain viable, and specialized gear can favor a build while remaining available across classes. Enchantments may eventually let players choose how to customize modifiers. Randomized modifiers and mandatory per-class gear variants remain outside the current design. [V2 equipment eligibility](character-progression-and-itemization-v2.md#equipment-slots-and-eligibility) · [V2 rarity presentation](character-progression-and-itemization-v2.md#rarity-presentation)

- How should future named gear communicate its acquisition source and identity alongside the approved rarity tiers?
- Should category, quality, source, or enhancement level affect salvage yields?
- Should every salvage grant materials? Should higher-quality pieces guarantee uncommon rewards? Should previews show exact yields and odds?
- If salvaging is introduced, would it benefit from a dedicated Forge? How should inventory present stacked gear alongside several modified copies of the same item?

## Crafting and equipment experiments

[Crafting V1](crafting-v1.md#decisions-before-implementation) owns the immediate scope decisions. These experiments can wait for play with the first recipes.

- Would two named transformations for the same axe make a second copy worth keeping? How long would the upgraded weapon remain useful? Can both variants stay ordinary inventory stacks?
- Does trading Speed for Attack Power invite several viable pairings, or does every player reach for the Architect's Signet? Would a robe that rewards Endurance open a new build? Define which ranks count and test caps before combining bonuses.
- Can mechanical and arcane recipes support different approaches across classes without new aptitude trees? Would a Mana Nexus have competing uses worth saving for?
- Could the Stillwater Bell let an angler approach a normally hostile creature peacefully? What reward would make that choice worthwhile alongside fighting or releasing it?

## Enchantments

- Should removal be free or carry a small fee? Should the enchantment name appear as an item prefix?
- Which slots accept each enchantment? Should recipes have class, level, or equipment requirements? Should any ingredients come only from The Ruins?
- How should bonuses scale with gear quality and player level?

## Economy

- Which initial investments give players a reason to save or choose between upgrades? How much of the recurring early surplus can those purchases absorb at current income and prices? [Manual and historical gold findings](../audits/2026-12-08-v27-integrated-gameplay.md#gold-and-spending)
- How quickly should materials accumulate, and what makes a recipe worth its gathering time and gold cost? Would Curious Emporium benefit from a dedicated material-selling view?
- Can players tell which ingredients are [protected from crafting](crafting-v1.md#first-playable-version) and what becomes sellable when they unprotect a stack?

## Fishing and processing

[Fishing V2](fishing-v2.md) retired **Cast net**. See [current fishing rules](../gameplay/activities.md#the-driftwater) and the [post-deployment playtest plan](playtesting.md#fishing-v2-post-deployment-playtesting).

- **Deferred fish processing.** Which outputs would have immediate uses? What common yield and exceptional yield would make processing a real alternative to guaranteed sale?
- What do alpha sessions reveal about reward generation and automation under unlimited fishing? Which safeguards, if any, are warranted before public release?

## Records, achievements, and collections

- Which statistics are valuable enough to store first, and what exact event qualifies for each? How should existing characters be handled when no reliable history exists?
- Which records belong on profiles, activity pages, or private character views?
- When do stable records justify achievements, earned titles, public rankings, or collection logs? Which discoveries remain recorded after an item is sold or consumed?

## Historical examples and deferred investigation

Competitive rankings and more elaborate safeguards remain deferred until participation and repeat challenges give a reason to evaluate them. Enchantment and material concepts below illustrate earlier ideas. Attribute-based effects reflect the alpha model used when those ideas were recorded.

- **Material expansion.** Worn Components are salvaged device parts for mechanical or Speed effects. Beast Essence could support Strength or HP, Arcane Fragments Intellect, Ether Dust Speed or magic, and Reinforced Alloy Defense. Metal Scraps suit physical bonuses, Enchantment Powder binds recipes, and Power Cells could power physical or magical effects. Ancient Mechanisms, Void Crystals, Primal Essence, and Resonance Cores could come from dangerous expeditions or powerful enemies. Match salvage to the gear, such as alloy from heavy armor, Beast Essence from leather, Arcane Fragments from magical weapons, and Power Cells from technological items.
- **First enchantment candidates.** Mighty increases Strength, Arcane increases Intellect, Agile increases Agility, Swift increases Speed, Fortified increases Defense, and Vital increases max HP. Minor Might, Mighty, and Greater Might illustrate possible tiers.
- **Contract and title examples.** Supply the Settlement originally asked for three fish. A title could recognize 1,000 training wins or 1,000 qualifying PvP wins, with a possible earlier milestone at 100. Revisit thresholds once repeated matchups and actual play frequency can be measured.
