# Combat

Dominion training, The Ruins, and Driftwater share a turn-based simulator. The server resolves the fight after one action and records the attacker, target, damage, remaining target HP, critical-hit flag, and any [class passive](character.md#class-passives) effects. The combat ledger shows attacks and ability activations in order, with final damage and modifiers. Each implemented encounter mode defines the rewards and saves the relevant player state. [Planned asynchronous PvP](../planning/gameplay-philosophy.md#dominion-and-asynchronous-pvp)

## Resolve attacks

1. Use raw Speed with a minimum of 1. Above raw Speed 5, use `sqrt(5 × raw Speed)` as effective Speed. Pick the first attacker once. Each side's chance is its share of combined effective Speed.
2. Schedule attacks at intervals of `100 / effective Speed`. Later attacks due together use an even roll for order. The second fighter attacks if they survive.
3. Roll base damage uniformly from half Attack Power rounded up to full Attack Power, with a minimum of 1. Roll once for a critical hit against the baseline 5% chance plus Dexterity and eligible critical-chance equipment bonuses. A critical hit multiplies damage by 1.5, rounded up.
4. Roll Arcane Surge once for an attacker with that passive. On success, increase the same attack's damage after any critical bonus. The extra damage is part of the original hit.
5. Apply Defense. Piercing Shot scales the target’s Defense for this attack only. For example, at 25% penetration, 10 Defense becomes 7.5. Carry any fraction into the reduction formula. For nonnegative Defense, the damage reduction is `0.6 * defense / (defense + 10)`. Round the result to the nearest integer with a minimum of 1. In the current implementation, a 4-damage roll still deals 4 at 1 or 2 Defense and deals 3 at 3 Defense. Apply the defender's Iron Resolve to this rounded amount, then round again with the same minimum. Floating-point operation order can affect exact half-damage rounding thresholds. [Combat mathematics audit](../audits/2026-12-05-character-and-combat-mathematics.md#address-now)
6. End the fight at zero HP or after 1,000 attacks. If both fighters survive the cap, record a draw.

The battle log reports Piercing Shot and Iron Resolve when they change rounded damage. It reports a successful Arcane Surge roll with its added damage or states that rounding left damage unchanged. Historical reports still describe Precision when it made a hit critical.

The final player critical chance is capped at 25%. See the Aptitudes panel in The Quarters for the chance with your current build. [Aptitudes](character.md#aptitudes)

## Enemy abilities

- **Frenzy.** A living enemy activates Frenzy immediately after a hit leaves it at or below half of its starting HP. Its Attack Power increases by 25% for the remaining encounter, rounded to the nearest whole point with halves rounded up. For example, 10 Attack Power becomes 13. Later hits use that value in the ordinary damage roll. Frenzy activates once.
- **Regeneration.** Before each scheduled attack, a living enemy with missing HP restores 10% of its starting HP, rounded up and capped at the amount missing. It can heal successfully up to three times. At full HP the enemy keeps all remaining uses. The ledger gives the actual HP restored and the new HP total. The heal uses the same turn as the scheduled attack.
- **Elevated critical chance.** An enemy can add a bonus to the standard critical roll. Containment Wraith adds 10 percentage points to the base 5%. The usual 25% limit and 1.5× damage multiplier apply.

## Dominion training

Open Dominion at `/game/arena` with positive HP to train. The page defaults to level 1 when its level query is missing or invalid. A submitted training level must be a whole number from 1 through `MAX_TRAINING_LEVEL` (currently 100). An invalid submission returns to Dominion without fighting. At level `L`, a dummy has `10 + 5 * (L - 1)` HP, `L + 1` Attack Power, `L + 1` Speed, and `floor(L / 4)` Defense.

Training keeps remaining HP on every outcome. A level gain raises the maximum HP shown after the fight and leaves the remaining HP intact. A win grants `10 * L` gold and XP, each limited to what fits in its balance up to JavaScript's maximum safe integer. Losses and draws grant zero. The result appears once after redirect. For threats with their own rewards or exit rules, see [The Ruins](ruins.md).

Dominion shows current HP, level progress, and effective equipment-aware combat stats before training. After a fight, it reloads those values before showing the one-time result. At 0 HP, the training action is unavailable and Dominion directs the player to revival at Sanctum.

[Simulator and dummy definition](../../src/services/combat/battle.ts) · [Training persistence](../../src/services/combat/training.ts) · [Battle tests](../../tests/battle.test.ts) · [Playtesting](../planning/playtesting.md)
