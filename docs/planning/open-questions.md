# Open design questions

Use this reference for unresolved gameplay decisions and candidate values. The [gameplay philosophy](gameplay-philosophy.md) owns durable direction, the [roadmap](roadmap.md) tracks milestone scope, and the [gameplay references](../gameplay/README.md) describe implemented rules.

Use playtest findings and creative review to decide which questions are worth pursuing. Questions about unimplemented systems are exploratory.

## Basic progression

- How should future encounter modes award XP, and does the current per-level cost still fit now that Floor 1 expeditions award XP?
- Should Defense be directly allocatable? How should future class attributes interact with free Conclave resets and possible equipment requirements?

## Combat and PvP

- How should offensive and defensive stats compare at similar investment? Which builds trade enough for their strengths?
- How much of Speed's value should come from initiative versus attack frequency? Does fighter position affect later turns, and what should change after classes and gear modifiers are tested?
- Which fights should qualify for drops or potential contracts, records, and titles?
- When practice PvP is available, which competitive interactions warrant separate rules, how should differences be shown, and when should a capped fight count as a draw? Would opt-in stakes add value in a later competitive mode?

## Class passives

The [class passive reference](../gameplay/character.md#class-passives) lists the implemented effects and provisional values.

- Do the provisional values make each class recognizable across encounters?
- How should future equipment and temporary effects interact with class passives?
- Should Strength, Agility, and Intellect later gain secondary universal benefits?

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

Base equipment has fixed, deliberately designed attributes. Progression tiers and rarity are separate concepts. Attribute preferences can vary by class or build, and universal equipment should remain viable. Future specialized gear may favor particular builds while remaining available across classes. Enchantments may eventually let players choose how to customize attributes. The current design leaves randomized modifiers and mandatory per-class gear variants out of scope.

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

- How quickly should materials accumulate, and what makes a recipe worth its gathering time and gold cost?
- Would Curious Emporium benefit from a dedicated material-selling view? What keeps gold useful at higher levels?

## Fishing and processing

- Which first environments create meaningfully different catch tables without multiplying content too early?
- How should rods change capability, and how should bait influence targeted catches without making ordinary line casting useless?
- How should net casting preserve quick broad income while prepared line casting offers targeted opportunities?
- Which fish-processing outputs have immediate uses? What common yield and exceptional yield make processing a real alternative to guaranteed sale?

## Records, achievements, and collections

- Which statistics are valuable enough to store first, and what exact event qualifies for each? How should existing characters be handled when no reliable history exists?
- Which records belong on profiles, activity pages, or private character views?
- When do stable records justify achievements, earned titles, public rankings, or collection logs? Which discoveries remain recorded after an item is sold or consumed?

## Provisional values and examples

- **Combat and progression.** A candidate Speed curve uses the current minimum and applies diminishing returns above 5 with `5 * sqrt(Speed / 5)`. Speed controls initiative and attack frequency but does not contribute to Attack Power. Each class gains three Attack Power per point of its preferred attribute instead of one. Revisit the starter attribute spread after the current progression and expedition playtests.
- **Material expansion.** Worn Components are salvaged device parts for mechanical or Speed effects. Beast Essence could support Strength or HP, Arcane Fragments Intellect, Ether Dust Speed or magic, and Reinforced Alloy Defense. Metal Scraps suit physical bonuses, Enchantment Powder binds recipes, and Power Cells could power physical or magical effects. Ancient Mechanisms, Void Crystals, Primal Essence, and Resonance Cores could come from dangerous expeditions or powerful enemies. Match salvage to the gear, such as alloy from heavy armor, Beast Essence from leather, Arcane Fragments from magical weapons, and Power Cells from technological items.
- **First enchantment candidates.** Mighty increases Strength, Arcane increases Intellect, Agile increases Agility, Swift increases Speed, Fortified increases Defense, and Vital increases max HP. Minor Might, Mighty, and Greater Might illustrate possible tiers.
- **Contract and title examples.** Supply the Settlement originally asked for three fish. A title could recognize 1,000 training wins or 1,000 qualifying PvP wins, with a possible earlier milestone at 100. Revisit thresholds once repeated matchups and actual play frequency can be measured.
