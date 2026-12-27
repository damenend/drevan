import {
  Notification,
  type NotificationVariant,
} from "../../components/Notification";
import {
  describeEquipmentModifier,
  equipmentModifierDisplay,
} from "../../../presentation/equipment-modifiers";
import { ItemEffect } from "../../components/ItemEffect";
import { formatHealingCapacity } from "../../../presentation/items";
import {
  APTITUDE_RANK_CAP,
  APTITUDE_UNLOCK_LEVEL,
  aptitudeNames,
  getAptitudeEffects,
  getPotionCapacity,
  type Aptitude,
  type AptitudeGear,
  type AptitudeRanks,
} from "../../../services/character/aptitude-effects";
import type { AptitudeChange } from "../../../services/character/aptitudes";
import { getCriticalThresholds } from "../../../services/combat/battle";
import { getWardenAetherChance } from "../../../services/ruins/loot";
import { formatNumber } from "../../../utils/format-number";

const modifiers = {
  luck: { rank: "luck_rank", bonus: "rare_reward_bonus" },
  dexterity: { rank: "dexterity_rank", bonus: "critical_chance_bonus" },
  endurance: { rank: "endurance_rank", bonus: "potion_healing_bonus" },
} as const satisfies Record<Aptitude, { rank: string; bonus: string }>;

const descriptions = {
  luck: "Rare Find gives eligible rare fish more weight when choosing a catch and boosts eligible Ruins material drop chances by a share of their base chance.",
  dexterity:
    "Dexterity and gear add percentage points to your base critical-hit chance, up to the combat limit.",
  endurance:
    "Potion Healing adds a share of a healing potion’s base capacity. The bonus rounds up to whole HP, and a potion can only restore missing HP.",
} satisfies Record<Aptitude, string>;

const percent = new Intl.NumberFormat("en-US", {
  style: "percent",
  maximumFractionDigits: 2,
});

function describeEffects(
  ranks: AptitudeRanks,
  gear: AptitudeGear,
  potions: AptitudePanelProps["potions"],
) {
  const effects = getAptitudeEffects(ranks, gear);
  const potionCapacities = potions.flatMap(({ name, capacity }) =>
    capacity === null
      ? []
      : [
          formatHealingCapacity(
            capacity,
            getPotionCapacity(capacity, effects),
            `HP per ${name}`,
          ),
        ],
  );
  return {
    luck: `${percent.format(effects.rareRewardBonus)} ${equipmentModifierDisplay.rare_reward_bonus.label} · ${percent.format(getWardenAetherChance(effects.rareRewardBonus))} chance of Crystallized Aether per Warden win`,
    dexterity: `${percent.format(getCriticalThresholds(effects.criticalBonus, 0).ordinary)} ${equipmentModifierDisplay.critical_chance_bonus.label}`,
    endurance: [
      `${percent.format(effects.healingNumerator / effects.healingDenominator)} ${equipmentModifierDisplay.potion_healing_bonus.label}`,
      ...potionCapacities,
    ].join(" · "),
  };
}

export type AptitudePanelProps = {
  level: number;
  available: number;
  ranks: AptitudeRanks;
  gear: AptitudeGear;
  revision: number;
  potions: { name: string; capacity: number | null }[];
  variant?: NotificationVariant;
  message?: string;
  draft?: AptitudeRanks;
  review?: { change: AptitudeChange; ranks: AptitudeRanks; count: number };
};

export function AptitudePanel({
  level,
  available,
  ranks,
  gear,
  revision,
  potions,
  message,
  variant,
  draft,
  review,
}: AptitudePanelProps) {
  const locked = level < APTITUDE_UNLOCK_LEVEL;
  const current = describeEffects(ranks, gear, potions);
  const pending = review && describeEffects(review.ranks, gear, potions);
  const hasInvestments = aptitudeNames.some((key) => ranks[key] > 0);

  return (
    <section aria-labelledby="aptitudes">
      <h2 id="aptitudes" tabIndex={-1}>
        Aptitudes
      </h2>
      {message && (
        <Notification variant={variant} id="aptitude-result" focus>
          {message}
        </Notification>
      )}
      {locked ? (
        <p>
          Aptitudes unlock at level 2. Invest points to specialize in
          collecting, combat, or recovery.
        </p>
      ) : (
        <>
          <p>
            <strong>{formatNumber(available)}</strong> Aptitude{" "}
            {available === 1 ? "Point" : "Points"} available.
          </p>
          {review ? (
            <h3 data-result-focus="" tabIndex={-1}>
              {review.change.kind === "reset"
                ? "Review aptitude reset"
                : "Review aptitude allocation"}
            </h3>
          ) : (
            <p>
              Earn one point each level. You can allocate and reset points here
              between expeditions. Gear can add ranks up to the same{" "}
              {formatNumber(APTITUDE_RANK_CAP)}-rank limit.
            </p>
          )}
          <form
            action={review ? "/game/aptitudes/apply" : "/game/aptitudes/review"}
            method="POST"
          >
            <input type="hidden" name="revision" value={revision} />
            <input
              type="hidden"
              name="kind"
              value={review?.change.kind ?? "allocate"}
            />
            <div className="quarters-equipment">
              {aptitudeNames.map((key) => {
                const maxToAdd = Math.min(
                  available,
                  APTITUDE_RANK_CAP - ranks[key],
                );
                const nextRank = review?.ranks[key];
                const changed =
                  nextRank !== undefined && nextRank !== ranks[key];
                const fieldId = `aptitude-${key}-points`;
                const change = review?.change;
                const { rank, bonus } = modifiers[key];
                const label = equipmentModifierDisplay[rank].label;
                const effectId = `aptitude-${key}-effect`;
                const totalId = `aptitude-${key}-total`;
                return (
                  <section
                    key={key}
                    className="panel panel--outlined equipment-slot"
                    aria-labelledby={`aptitude-${key}`}
                  >
                    <h3 className="section-heading" id={`aptitude-${key}`}>
                      {label}
                    </h3>
                    <p id={effectId}>{descriptions[key]}</p>
                    <p>
                      Invested rank {formatNumber(ranks[key])} of{" "}
                      {APTITUDE_RANK_CAP}
                      {gear.ranks[key] > 0 && (
                        <>
                          {" · "}
                          <ItemEffect
                            effect={describeEquipmentModifier({
                              effect: rank,
                              value: gear.ranks[key],
                            })}
                          />{" "}
                          from gear
                        </>
                      )}
                      {gear.direct[key] > 0 && (
                        <>
                          {" · "}
                          <ItemEffect
                            effect={describeEquipmentModifier({
                              effect: bonus,
                              value: gear.direct[key],
                            })}
                          />{" "}
                          from gear
                        </>
                      )}
                    </p>
                    <p id={totalId}>
                      <strong>Current total</strong> · {current[key]}
                    </p>
                    {changed && pending && (
                      <p>
                        <strong>New total after confirmation</strong> · Invested
                        rank {formatNumber(nextRank)} · {pending[key]}
                      </p>
                    )}
                    {change?.kind === "allocate" ? (
                      <input
                        type="hidden"
                        name={key}
                        value={change.points[key]}
                      />
                    ) : !review && maxToAdd > 0 ? (
                      <div>
                        <label htmlFor={fieldId}>
                          Points to add to {label}
                        </label>{" "}
                        <input
                          type="number"
                          size={3}
                          id={fieldId}
                          name={key}
                          aria-describedby={`${effectId} ${totalId}`}
                          defaultValue={draft?.[key] ?? 0}
                          min={0}
                          max={maxToAdd}
                          required
                        />
                      </div>
                    ) : (
                      !review && (
                        <>
                          <input type="hidden" name={key} value={0} />
                          {ranks[key] === APTITUDE_RANK_CAP && (
                            <p>Rank cap reached.</p>
                          )}
                        </>
                      )
                    )}
                  </section>
                );
              })}
            </div>
            {review ? (
              <>
                <p>
                  {review.change.kind === "reset"
                    ? `A free reset returns ${formatNumber(review.count)} points. You will have ${formatNumber(available + review.count)} available.`
                    : `Spend ${formatNumber(review.count)} points. You will have ${formatNumber(available - review.count)} available.`}
                </p>
                <button type="submit">
                  {review.change.kind === "reset"
                    ? "Confirm reset"
                    : "Confirm allocation"}
                </button>{" "}
                <a href="/game?view=aptitudes#aptitudes">Cancel</a>
              </>
            ) : (
              available > 0 &&
              aptitudeNames.some((key) => ranks[key] < APTITUDE_RANK_CAP) && (
                <p>
                  <button type="submit">Review allocation</button>
                </p>
              )
            )}
          </form>
          {!review && hasInvestments && (
            <form action="/game/aptitudes/review" method="POST">
              <input type="hidden" name="revision" value={revision} />
              <input type="hidden" name="kind" value="reset" />
              <button type="submit">Review free reset</button>
            </form>
          )}
        </>
      )}
    </section>
  );
}
