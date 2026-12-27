import cx from "classnames";
import {
  Notification,
  notificationLabels,
  type NotificationVariant,
} from "../../components/Notification";
import { FishingFormFields } from "./FishingFormFields";
import { fishingCreatures } from "../../../db/fishing-content";
import type { getDriftwater } from "../../../presentation/driftwater";
import type { FishingDiscovery } from "../../../services/fishing/discovery";
import { getProgression } from "../../../services/character/progression";
import { formatNumber as number } from "../../../utils/format-number";
import { BattleLog } from "../../components/BattleLog";
import { HealthMeter } from "../../components/HealthMeter";
import { ItemFigure } from "../../components/ItemFigure";
import { ResourceMeter } from "../../components/ResourceMeter";
import { FishingCreatureFigure } from "./FishingCreatureFigure";
import { fishingJournalPath } from "./FishingJournalPage";

const path = "/game/fishing";
const castBlockDescription = {
  tackle: "driftwater-cast-requirement",
  revision: "driftwater-cast-requirement",
  bait: "driftwater-exhausted",
} as const;
const castBlockTitle = {
  tackle: "Tackle needed",
  revision: "Casting unavailable",
  bait: "Bait exhausted",
} as const;
type State = ReturnType<typeof getDriftwater>;
type DriftwaterProps = {
  state: State;
  formScope: string;
  result?: string;
  recoveryHref: string;
  message?: string;
  variant?: NotificationVariant;
  focus?: boolean;
};

function Discovery({
  discovery,
  creatureId,
}: {
  discovery?: FishingDiscovery;
  creatureId?: string;
}) {
  return (
    <>
      {discovery?.firstSpecies && (
        <p>
          <strong>New Journal Discovery</strong>
        </p>
      )}
      {discovery?.firstHabitat && !discovery.firstSpecies && (
        <p>First observation in this habitat.</p>
      )}
      {discovery?.unlocked.some((stage) => stage !== "identification") && (
        <p>New ecological knowledge is available.</p>
      )}
      {creatureId && (
        <p>
          <a href={`${fishingJournalPath}/${creatureId}`}>View Journal entry</a>
        </p>
      )}
    </>
  );
}

function resultTitle(
  { pending, receipt, resolution, castBlock }: State,
  name = "Aquatic creature",
) {
  if (pending) return `Hostile encounter: ${pending.name}`;
  const outcome = receipt?.outcome;
  if (!outcome) return castBlock ? castBlockTitle[castBlock] : "Ready to fish";
  if (outcome.kind === "empty") return "Nothing bit this time.";
  if (outcome.kind === "caught") return `Caught ${name}`;
  if (outcome.kind === "peaceful") return `Peaceful sighting: ${name}`;
  if (outcome.kind === "released" || resolution?.status === "released")
    return `Released ${name}`;
  if (resolution?.status === "win") return `Victory over ${name}`;
  if (resolution?.status === "loss") return `Defeat against ${name}`;
  if (resolution?.status === "draw") return `Draw against ${name}`;
  return name;
}

function CastResult({
  state,
  formScope,
  result,
  message,
  variant = "info",
  focus,
}: DriftwaterProps) {
  const { receipt, pending, resolution, drop, player, journalEntry } = state;
  const outcome = receipt?.outcome;
  const creature =
    outcome && "creatureId" in outcome
      ? fishingCreatures.find(({ id }) => id === outcome.creatureId)
      : undefined;
  const discovery =
    outcome && "discovery" in outcome ? outcome.discovery : undefined;
  const { castBlock, exhaustedBait } = state;
  const canChangeBait = castBlock !== "revision";
  const descriptionIds = [
    message && "driftwater-message",
    pending && "driftwater-warning",
    castBlock && castBlock !== "bait" && castBlockDescription[castBlock],
    exhaustedBait && "driftwater-exhausted",
  ]
    .filter(Boolean)
    .join(" ");
  const rewards = resolution?.reward;
  const title = resultTitle(state, creature?.name);
  const extraAnnouncement = [
    discovery?.firstSpecies
      ? "New Journal Discovery."
      : discovery?.firstHabitat
        ? "First observation in this habitat."
        : "",
    outcome?.kind === "caught" && outcome.levelsGained ? "Level gained." : "",
  ]
    .filter(Boolean)
    .join(" ");
  const resultBlockClass = "driftwater-result";
  const actionsClass = "driftwater-actions";
  const neutral = !pending && !outcome;
  return (
    <section
      className={cx(
        "panel panel--bordered",
        { "panel--compact": neutral },
        resultBlockClass,
        {
          [`${resultBlockClass}--neutral`]: neutral,
          [`${resultBlockClass}--hostile`]: Boolean(pending),
        },
      )}
      aria-labelledby="driftwater-feedback"
      data-announcement={
        message
          ? `${notificationLabels[variant]}. ${message}`
          : extraAnnouncement
            ? `${title}. ${extraAnnouncement}`
            : title
      }
    >
      <h2
        id="driftwater-feedback"
        tabIndex={-1}
        data-result-focus={focus ? "" : undefined}
        aria-describedby={descriptionIds || undefined}
      >
        {title}
      </h2>
      {message && (
        <Notification id="driftwater-message" variant={variant}>
          {message}
        </Notification>
      )}
      {exhaustedBait && (
        <>
          <Notification id="driftwater-exhausted" variant="warning">
            You’re out of {exhaustedBait.name}.
            {canChangeBait &&
              " Switch to unbaited fishing, change bait in Fishing setup, or restock."}
          </Notification>
          {canChangeBait && (
            <div className={actionsClass}>
              <form action={`${path}/unbait`} method="post">
                <FishingFormFields
                  scope={formScope}
                  revision={state.revision}
                />
                {result && <input type="hidden" name="result" value={result} />}
                <button className="button--secondary">
                  Switch to unbaited
                </button>
              </form>
              <a href="/game/store?category=fishing-bait">
                Buy bait at Curious Emporium
              </a>
            </div>
          )}
        </>
      )}
      {!pending && player.hp <= 0 && (
        <p>
          <a href="/game/hospital?from=driftwater">Recover at Sanctum</a> before
          engaging hostile creatures.
        </p>
      )}
      {pending && (
        <>
          <ItemFigure item={pending} />
          <p>
            Level {number(pending.level)} · {number(pending.maxHp)} maximum HP
          </p>
          <Notification id="driftwater-warning" variant="warning">
            {pending.message}
          </Notification>
          <HealthMeter id="driftwater-hp" hp={player.hp} maxHp={player.maxHp} />
          {player.hp <= 0 && <p>Recover HP before engaging this creature.</p>}
          <form
            method="post"
            action={`${path}/encounter`}
            data-driftwater-action=""
          >
            <FishingFormFields scope={formScope} revision={pending.revision} />
            <div className={actionsClass}>
              <button name="decision" value="engage" disabled={player.hp <= 0}>
                Engage
              </button>
              <button
                className="button--secondary"
                name="decision"
                value="release"
              >
                Release
              </button>
            </div>
          </form>
          <nav className="cluster" aria-label="Encounter support">
            <a href="/game/hospital?from=driftwater">Sanctum</a>
            <a href="/game?view=inventory">Inventory</a>
            <a href="/game?view=equipment">Combat equipment</a>
            <a href="/game/store">Curious Emporium</a>
          </nav>
          <Discovery discovery={discovery} creatureId={journalEntry} />
        </>
      )}
      {!pending && outcome?.kind === "hostile" && creature && (
        <>
          {resolution?.status === "released" && (
            <p>The creature was released unharmed.</p>
          )}
          {rewards?.battle && (
            <>
              <BattleLog
                report={rewards.battle}
                playerName={player.name}
                enemyName={creature.name}
                enemyPortrait={creature.image}
              >
                {rewards.firstBonusXp > 0 && (
                  <p>
                    First-victory bonus: {number(rewards.firstBonusXp)} XP ·{" "}
                    {number(rewards.xp)} total XP
                  </p>
                )}
                {drop && rewards.drop && (
                  <p>
                    {rewards.drop.granted
                      ? `Signature equipment received: ${drop.name}.`
                      : `${drop.name} could not be added because your inventory stack is full.`}
                  </p>
                )}
                {resolution?.status === "loss" && <p>No XP or gold awarded.</p>}
              </BattleLog>
            </>
          )}
          <Discovery discovery={discovery} creatureId={journalEntry} />
        </>
      )}
      {outcome?.kind === "caught" && creature && (
        <>
          <ItemFigure item={creature} compact />
          <p>
            Quantity {number(outcome.quantity)} ·{" "}
            {number(
              "catchXpEarned" in outcome
                ? outcome.catchXpEarned
                : outcome.xpEarned,
            )}{" "}
            catch XP
          </p>
          {"discoveryBonusXp" in outcome && outcome.discoveryBonusXp > 0 && (
            <p>{number(outcome.discoveryBonusXp)} discovery XP</p>
          )}
          {outcome.levelsGained > 0 && (
            <p>Levels gained: {number(outcome.levelsGained)}</p>
          )}
          <Discovery discovery={discovery} creatureId={journalEntry} />
        </>
      )}
      {outcome?.kind === "released" && (
        <p>Your inventory stack for this creature is full.</p>
      )}
      {outcome?.kind === "peaceful" && creature && (
        <>
          <FishingCreatureFigure
            item={
              "description" in outcome
                ? { ...outcome, image: creature.image }
                : creature
            }
          />
          <p>
            Peaceful encounter
            {"xpEarned" in outcome && (
              <> · {number(outcome.xpEarned)} sighting XP</>
            )}
          </p>
          <Discovery discovery={discovery} creatureId={journalEntry} />
        </>
      )}
      {neutral && state.canCast && (
        <p>Cast your line at {state.habitat.name}.</p>
      )}
      {!pending && outcome && outcome.kind !== "empty" && (
        <form
          method="post"
          action={`${path}/dismiss`}
          data-driftwater-action=""
        >
          <FishingFormFields scope={formScope} />
          <button className="button--secondary" type="submit">
            Dismiss result
          </button>
        </form>
      )}
    </section>
  );
}

const tackleSlots = [
  ["Rod", "rod", "rods", "Unequipped"],
  ["Hook", "hook", "hooks", "Unequipped"],
  ["Bait", "bait", "baits", "Unbaited"],
] as const;

function Tackle({
  state,
  formScope,
  result,
}: Pick<DriftwaterProps, "state" | "formScope" | "result">) {
  const { setup, revision, pending } = state;
  if (!setup || pending) return null;
  // Qualitative descriptions for effects whose catalog text gives exact roll modifiers.
  const effectText: Record<string, string> = {
    "merchants-rod": "Favors commercial fish.",
    "barbed-hook": "Improves the chance of a bite.",
    "retention-hook": "Sometimes preserves your bait.",
    "bread-ball": "Improves the chance of a bite.",
    murkfin: "Favors freshwater predators.",
    glassscale: "Favors mechanical predators.",
    "bog-shrimp": "Favors scavengers.",
    "frost-goby": "Favors cold-water predators.",
    "stalker-rod": "Favors hostile creatures.",
    "grapnel-hook": "Favors hostile creatures.",
    "elemental-flies": "Favors eligible elemental creatures.",
    "ember-scraps": "Favors Cinder Minnow and Atomic Crab.",
    "abyssal-chum": "Favors deep-water predators.",
    "hunters-scent":
      "Increases hostile attraction and raises the creature’s Attack Power.",
  };
  return (
    <details id="fishing-setup" className="disclosure">
      <summary>Fishing setup</summary>
      <form action={`${path}/setup`} method="post">
        <FishingFormFields scope={formScope} revision={revision} />
        {result && <input type="hidden" name="result" value={result} />}
        <fieldset className="driftwater-tackle">
          <legend>Tackle and bait</legend>
          {tackleSlots.map(([label, slot, options, empty]) => {
            const available = setup[options].map((option) => ({
              ...option,
              effect: effectText[option.key] ?? option.description ?? "",
            }));
            const selectedEffect = available.find(
              (option) => option.selected,
            )?.effect;
            return (
              <div key={slot}>
                <label htmlFor={`driftwater-${slot}`}>{label}</label>
                <select
                  id={`driftwater-${slot}`}
                  name={slot}
                  defaultValue={state[slot]?.id ?? 0}
                  aria-describedby={`driftwater-${slot}-effect`}
                  data-tackle-select=""
                >
                  <option value={0} data-effect={empty}>
                    {empty}
                  </option>
                  {available.map((option) => (
                    <option
                      key={option.key}
                      value={option.id}
                      data-effect={option.effect}
                    >
                      {option.name}
                      {option.quantity === 0 ? " (unavailable)" : ""}
                    </option>
                  ))}
                </select>
                <p className="form-note" id={`driftwater-${slot}-effect`}>
                  {selectedEffect
                    ? `Saved ${label.toLowerCase()} effect: ${selectedEffect}`
                    : available.length > 0
                      ? "Compare available options below."
                      : empty}
                </p>
                {available.length > 0 && (
                  <details className="disclosure disclosure--compact">
                    <summary>Compare {label.toLowerCase()} options</summary>
                    <ul
                      className="driftwater-effects"
                      id={`driftwater-${slot}-effects`}
                    >
                      {available.map(
                        ({ key, name, effect, quantity, selected }) => (
                          <li key={key}>
                            <strong>{name}</strong> · {number(quantity)}{" "}
                            available
                            {selected && " · Selected"}
                            {effect && ` · ${effect}`}
                          </li>
                        ),
                      )}
                    </ul>
                  </details>
                )}
              </div>
            );
          })}
          <button className="button--secondary">Save setup</button>
        </fieldset>
      </form>
    </details>
  );
}

export function Driftwater({
  state,
  formScope,
  result,
  recoveryHref,
  message,
  variant,
  focus,
}: DriftwaterProps) {
  const {
    habitat,
    habitats,
    day,
    setup,
    rod,
    hook,
    bait,
    pending,
    player,
    revision,
    progress,
    canCast,
    castBlock,
    missingTackle,
  } = state;
  const resultPanel = (
    <CastResult
      state={state}
      formScope={formScope}
      result={result}
      recoveryHref={recoveryHref}
      message={message}
      variant={variant}
      focus={focus}
    />
  );
  return (
    <div
      className="activity-layout activity-layout--driftwater"
      data-driftwater=""
      data-result-context={result}
      data-recovery-href={recoveryHref}
    >
      <div className="driftwater-overview">
        <p>
          <a href={fishingJournalPath}>Fishing Journal</a> ·{" "}
          {number(progress.discovered)} of {number(progress.total)} species
          discovered
        </p>
        <p>
          Level {number(getProgression(player.exp).level)} ·{" "}
          {number(player.exp)} XP · {number(player.gold)} gold
        </p>
      </div>
      <div className="driftwater-main">
        {pending && resultPanel}
        <div className="panel">
          <h2 id="driftwater-habitat">{habitat.name}</h2>
          <form
            className="driftwater-habitat-form"
            method="post"
            action={`${path}/habitat`}
          >
            <FishingFormFields scope={formScope} revision={revision} />
            {result && <input type="hidden" name="result" value={result} />}
            <label htmlFor="driftwater-location">Habitat</label>
            <select
              id="driftwater-location"
              name="habitat"
              data-active-habitat={habitat.id}
              defaultValue={habitat.id}
              disabled={Boolean(pending)}
            >
              {habitats.map(({ id, name, abundance }) => (
                <option key={id} value={id}>
                  {name}
                  {id === habitat.id ? "" : ` — ${abundance.label}`}
                </option>
              ))}
            </select>
            <button className="button--secondary" disabled={Boolean(pending)}>
              Change habitat
            </button>
          </form>
          <ResourceMeter
            id="driftwater-abundance"
            label="Local abundance"
            value={habitat.abundance.fraction}
            max={1}
            valueText={habitat.abundance.label}
            ariaValueText={habitat.abundance.label}
            descriptionId="driftwater-reset"
          />
          <p id="driftwater-reset">
            Abundance replenishes daily at midnight Central Time. Very scarce
            waters remain fishable.
          </p>
          <p className="driftwater-tackle-summary">
            {rod?.name ?? "No rod"} / {hook?.name ?? "No hook"} /{" "}
            {bait ? `${bait.name} · ${number(bait.quantity)} left` : "Unbaited"}
          </p>
          {!pending && (
            <>
              {castBlock === "tackle" && (
                <p id={castBlockDescription.tackle}>
                  Equip {missingTackle} in Fishing setup.
                  {!setup?.recoveryAvailable && (
                    <>
                      {" "}
                      Find tackle at{" "}
                      <a href="/game/store?category=fishing-gear">
                        Curious Emporium
                      </a>
                      .
                    </>
                  )}
                </p>
              )}
              {castBlock === "revision" && (
                <p id={castBlockDescription.revision}>
                  This fishing setup has reached its limit for saved changes.
                  Casting is unavailable.
                </p>
              )}
              {setup?.recoveryAvailable && (
                <form action={`${path}/recover`} method="post">
                  <FishingFormFields scope={formScope} />
                  {result && (
                    <input type="hidden" name="result" value={result} />
                  )}
                  <button className="button--secondary">
                    Recover starter tackle
                  </button>
                </form>
              )}
              <form method="post" action={path} data-driftwater-action="">
                <input type="hidden" name="habitat" value={habitat.id} />
                <input type="hidden" name="day" value={day} />
                <FishingFormFields scope={formScope} revision={revision} />
                <button
                  id="driftwater-cast"
                  disabled={!canCast}
                  aria-describedby={
                    castBlock && castBlockDescription[castBlock]
                  }
                >
                  Cast line
                </button>
              </form>
            </>
          )}
        </div>
        <Tackle state={state} formScope={formScope} result={result} />
        {!pending && resultPanel}
      </div>
      <figure className="driftwater-location">
        <img {...habitat.artwork} alt="" decoding="async" />
        <figcaption>{habitat.description}</figcaption>
      </figure>
    </div>
  );
}

export function FishingPage(props: DriftwaterProps) {
  return (
    <section id="driftwater-page">
      <h1>The Driftwater</h1>
      <div className="visually-hidden" role="status" id="driftwater-status" />
      <Notification id="driftwater-recovery" variant="error" focusable hidden>
        The response was interrupted. <a href={path}>Refresh The Driftwater</a>{" "}
        to check what happened.
      </Notification>
      <Driftwater {...props} />
    </section>
  );
}
