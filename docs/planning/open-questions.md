# Open design questions

Use this reference for unresolved gameplay decisions and candidate values. The [gameplay philosophy](gameplay-philosophy.md) owns durable direction, the [roadmap](roadmap.md) tracks milestone scope, and the [gameplay references](../gameplay/README.md) describe implemented rules.

Use playtest findings and creative review to decide which questions are worth pursuing. Questions about unimplemented systems are exploratory.

Questions about the proposed level-based growth, aptitudes, and itemization model are collected in the [V2 design record](character-progression-and-itemization-v2.md#questions-for-analysis-and-playtesting). Questions about retaining attributes below apply to the current model or earlier alternatives.

## Basic progression

- Does the preferred level 3 class unlock give players enough time to learn combat and attributes? Which later milestones, including level 10, would give players useful new goals? After those choices improve, does play still point to a problem with XP pacing?
- If Attribute Points are in use when class selection moves earlier, should selection and switching preserve allocations with a separate free reset, or refund them automatically? The current build preserves them. [Audit finding](../audits/2026-12-05-character-and-combat-mathematics.md#address-now)
- Earlier attribute-model questions include whether Defense should be directly allocatable and how class attributes would interact with Conclave resets and equipment requirements. [V2 alternatives](character-progression-and-itemization-v2.md#alternatives-considered)

## Combat and PvP

- How should offensive and defensive stats compare at similar investment? Which builds trade enough for their strengths?
- How much of Speed's value should come from initiative versus attack frequency? Does fighter position affect later turns, and what should change after classes and gear modifiers are tested?
- Which fights should qualify for drops or potential contracts, records, and titles?
- For [asynchronous PvP](gameplay-philosophy.md#dominion-and-asynchronous-pvp), can a persistently dead character defend? Should players explicitly register? Can a player initiate a battle during an expedition? The requirement to leave a defender's ongoing play unaffected applies regardless of these decisions.
- How wide should the default Registry search be? Which profile stats and equipment details help players select opponents?
- Which battles merit modest XP or gold, which history should be visible, and how should capped fights be reported? Review repeat-opponent rewards using actual play.

Illustrative lower eligibility bounds for implementation and playtesting. Similar brackets could extend through the remaining levels.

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
- If the attribute model is retained, should Strength, Agility, and Intellect gain secondary universal benefits?

## Named NPCs

- How should boss difficulty compare with a training dummy? Should recommended levels be advisory, and should direct challenges require a bounty?
- What rewards justify the challenge, and how would repeat victories affect the economy? When would the NPC catalog benefit from database-backed definitions?

## Triggered equipment effects

- Which events qualify, including attempted attacks, successful hits, critical hits, incoming damage, or HP thresholds? How should critical hits interact with bonus damage?
- Can multiple effects activate on one action or trigger each other? If faster builds gain too many rolls, which adjustment preserves the item’s role?

## Temporary combat effects

- What counts toward duration, and should Poison tick before or after the affected fighter acts? How should the log and result handle a lethal tick?
- Which effects should stack, what limits make sense, and how should effects resolve when a fight hits the attack cap?

## Exploration

- How many floors would sustain meaningful exploration? Which environments, enemies, bosses, encounter mechanics, and story discoveries would give each floor a distinct identity?
- How should deeper floors change difficulty and reward different preparations? How far will players push before returning to the entrance or using the Recall Beacon?
- Should access to deeper floors persist, be earned within an expedition, or combine both? Would shortcuts, temporary keys, or optional sealed areas improve return trips?
- What rewards make expeditions worth choosing over another training fight? The [current discovery rules](../gameplay/ruins.md#exploration-discoveries) implement the split limits tested in the [historical cache trial](../audits/balance-playtests.md#floor-1-live-cache-trial). Will players restart trips solely to stock potions, and would that change the value of Scavenger drops?

- After enemy and stair markers are reduced, how will players orient themselves and recognize discoveries? Compare narrow-screen and keyboard flows.
- At an enemy tile, how should current HP, enemy details, choices, and map compete for space? Can players find the result, remaining HP, and full log before resuming?
- How visible should normal exit and Recall be beside healing controls? Can players distinguish both from automatic return after defeat or a draw?

## Equipment and rarity

Base equipment has fixed, deliberately designed modifiers. Progression tiers and rarity are separate concepts. Universal equipment should remain viable, and specialized gear can favor a build while remaining available across classes. Enchantments may eventually let players choose how to customize modifiers. Randomized modifiers and mandatory per-class gear variants remain outside the current design. [V2 equipment eligibility](character-progression-and-itemization-v2.md#equipment-slots-and-eligibility) · [V2 rarity presentation](character-progression-and-itemization-v2.md#rarity-presentation)

- Which visible signal best communicates an item's significance: rarity, acquisition source, named identity, or a combination? Progression tier, rarity, identity, and individual quality must remain separate concepts.
- Would bounded per-copy quality add enough value after equipment instances exist? How would it preserve handcrafted identities and avoid procedural affix sprawl?
- Should category, quality, source, or enhancement level affect salvage yields?
- Should every salvage grant materials? Should higher-quality pieces guarantee uncommon rewards? Should previews show exact yields and odds?
- If salvaging is introduced, would it benefit from a dedicated Forge? How should inventory present stacked gear alongside several modified copies of the same item?

## Enchantments

- Should removal be free or carry a small fee? Should the enchantment name appear as an item prefix?
- Which slots accept each enchantment? Should recipes have class, level, or equipment requirements? Should any ingredients come only from The Ruins?
- How should bonuses scale with gear quality and player level?

## Economy

- Which initial investments give players a reason to save or choose between upgrades? How do income and prices feel once those purchases exist?
- How quickly should materials accumulate, and what makes a recipe worth its gathering time and gold cost? Would Curious Emporium benefit from a dedicated material-selling view?

## Fishing and processing

- Which equipment choices and waters make targeting species worthwhile? Which catches belong in a collection, and how much character XP should they grant?
- What should become of Cast net when the remaining-allowance mechanic is removed? If it stays, what defines a bounded net cast and gives it a distinct purpose?
- Which fish-processing outputs have immediate uses? What common yield and exceptional yield make processing a real alternative to guaranteed sale?
- What do alpha sessions reveal about reward generation and automation under unlimited fishing? Which safeguards, if any, are warranted before public release?

## Records, achievements, and collections

- Which statistics are valuable enough to store first, and what exact event qualifies for each? How should existing characters be handled when no reliable history exists?
- Which records belong on profiles, activity pages, or private character views?
- When do stable records justify achievements, earned titles, public rankings, or collection logs? Which discoveries remain recorded after an item is sold or consumed?

## Provisional values and examples

- **Combat and progression.** A candidate Speed curve uses the current minimum and applies diminishing returns above 5 with `5 * sqrt(Speed / 5)`. Speed controls initiative and attack frequency but does not contribute to Attack Power. Each class gains three Attack Power per point of its preferred attribute instead of one. Revisit the starter attribute spread after the current progression and expedition playtests.
- **Material expansion.** Worn Components are salvaged device parts for mechanical or Speed effects. Beast Essence could support Strength or HP, Arcane Fragments Intellect, Ether Dust Speed or magic, and Reinforced Alloy Defense. Metal Scraps suit physical bonuses, Enchantment Powder binds recipes, and Power Cells could power physical or magical effects. Ancient Mechanisms, Void Crystals, Primal Essence, and Resonance Cores could come from dangerous expeditions or powerful enemies. Match salvage to the gear, such as alloy from heavy armor, Beast Essence from leather, Arcane Fragments from magical weapons, and Power Cells from technological items.
- **First enchantment candidates.** Mighty increases Strength, Arcane increases Intellect, Agile increases Agility, Swift increases Speed, Fortified increases Defense, and Vital increases max HP. Minor Might, Mighty, and Greater Might illustrate possible tiers.
- **Contract and title examples.** Supply the Settlement originally asked for three fish. A title could recognize 1,000 training wins or 1,000 qualifying PvP wins, with a possible earlier milestone at 100. Revisit thresholds once repeated matchups and actual play frequency can be measured.
