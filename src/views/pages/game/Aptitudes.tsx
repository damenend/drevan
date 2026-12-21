import {
  Notification,
  type NotificationVariant,
} from "../../components/Notification";
import type { CharacterClass } from "../../../db/schema";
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
} from "../../../services/aptitude-effects";
import type { AptitudeChange } from "../../../services/aptitudes";
import { getCriticalThresholds } from "../../../services/battle";
import { classPassives } from "../../../services/class-passives";
import { getWardenAetherChance } from "../../../services/ruins-loot";
import { formatNumber } from "../../../utils/format-number";

const labels = {
  luck: "Luck",
  dexterity: "Dexterity",
  endurance: "Endurance",
} satisfies Record<Aptitude, string>;

const descriptions = {
  luck: "Favors certain rare ordinary creatures when they are eligible to bite. Also improves the odds of rare materials from Ruins victories.",
  dexterity:
    "Raises your critical-hit chance in combat. Your total includes the base chance and any bonuses from your class, Dexterity rank, and gear.",
  endurance: "Restores more HP with healing potions, up to your missing HP.",
} satisfies Record<Aptitude, string>;

const directLabels = {
  luck: "% relative rare reward odds",
  dexterity: " pp critical chance",
  endurance: "% potion capacity",
} satisfies Record<Aptitude, string>;

const percent = new Intl.NumberFormat("en-US", {
  style: "percent",
  maximumFractionDigits: 2,
});

function describeEffects(
  ranks: AptitudeRanks,
  gear: AptitudeGear,
  characterClass: CharacterClass,
  potions: AptitudePanelProps["potions"],
) {
  const effects = getAptitudeEffects(ranks, gear);
  const passive = classPassives[characterClass];
  const precision =
    passive?.id === "precision" ? passive.criticalChanceBonus : 0;
  return {
    luck: `${percent.format(effects.rareRewardBonus)} more selection weight for eligible Luck-sensitive fish · ${percent.format(getWardenAetherChance(effects.rareRewardBonus))} chance of Crystallized Aether per Warden win`,
    dexterity: `${percent.format(getCriticalThresholds(effects.criticalBonus, precision).withPrecision)} critical-hit chance`,
    endurance: potions
      .flatMap(({ name, capacity }) =>
        capacity === null
          ? []
          : [
              formatHealingCapacity(
                capacity,
                getPotionCapacity(capacity, effects),
                `HP per ${name}`,
              ),
            ],
      )
      .join(" · "),
  };
}

export type AptitudePanelProps = {
  level: number;
  available: number;
  ranks: AptitudeRanks;
  gear: AptitudeGear;
  revision: number;
  characterClass: CharacterClass;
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
  characterClass,
  potions,
  message,
  variant,
  draft,
  review,
}: AptitudePanelProps) {
  const locked = level < APTITUDE_UNLOCK_LEVEL;
  const current = describeEffects(ranks, gear, characterClass, potions);
  const pending =
    review && describeEffects(review.ranks, gear, characterClass, potions);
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
              between expeditions.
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
                const hasDirect = gear.direct[key] !== 0;
                return (
                  <section
                    key={key}
                    className="panel panel--outlined equipment-slot"
                    aria-labelledby={`aptitude-${key}`}
                  >
                    <h3 className="section-heading" id={`aptitude-${key}`}>
                      {labels[key]}
                    </h3>
                    <p>{descriptions[key]}</p>
                    <p>
                      Invested rank {formatNumber(ranks[key])} of{" "}
                      {APTITUDE_RANK_CAP}
                      {gear.ranks[key] > 0 && (
                        <span className="stat-change stat-change--positive">
                          {" "}
                          +{formatNumber(gear.ranks[key])} from gear
                        </span>
                      )}
                      {hasDirect && (
                        <span className="stat-change stat-change--positive">
                          {" "}
                          · +{formatNumber(gear.direct[key] / 100)}
                          {directLabels[key]} from gear
                        </span>
                      )}
                    </p>
                    {current[key] && (
                      <p>
                        <strong>Current total</strong> · {current[key]}
                      </p>
                    )}
                    {changed && pending && (
                      <p>
                        <strong>New total after confirmation</strong> · Rank{" "}
                        {formatNumber(nextRank)} · {pending[key]}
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
                          Points to add to {labels[key]}
                        </label>{" "}
                        <input
                          type="number"
                          size={3}
                          id={fieldId}
                          name={key}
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
