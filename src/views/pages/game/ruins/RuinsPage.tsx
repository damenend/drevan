import { GoldAmount } from "../../../components/GoldAmount";
import { Notification } from "../../../components/Notification";
import type { AuthenticatedPlayer } from "../../../../middleware/auth";
import type {
  RuinsFloor,
  RuinsTravel,
} from "../../../../services/ruins-floors";
import { RuinsEntryFloor } from "./RuinsEntryFloor";
import type { getRuinsMap } from "../../../../presentation/ruins-map";
import type { getProgression } from "../../../../services/progression";
import type { RuinsEncounterClass } from "../../../../services/ruins-encounters";
import { getRuinsEnemyPortrait } from "../../../../services/ruins-map";
import type { getRuinsSupplies, RuinsBattle } from "../../../../services/ruins";
import type { RuinsClearBonus as ClearBonus } from "../../../../services/ruins-summary";
import { formatNumber } from "../../../../utils/format-number";
import { BattleLog } from "../../../components/BattleLog";
import { HealthMeter } from "../../../components/HealthMeter";
import { ItemFigure, itemIconBlockClass } from "../../../components/ItemFigure";
import { LocationImage } from "../../../components/LocationImage";
import { RuinsClearBonus } from "./RuinsClearBonus";
import { RuinsMap, RuinsMapMarkers } from "./RuinsMap";

type Expedition = {
  map: ReturnType<typeof getRuinsMap>;
  atEntrance: boolean;
  floorName: string;
  exploredSquares: number;
  totalSquares: number;
  staircase?: { action: RuinsTravel; name: string };
  interaction?: { image: string; description: string; actionLabel?: string };
  cacheImage?: string;
  deposit?: {
    name: string;
    image: string;
    description: string;
    depleted: boolean;
    requirement?: string;
  };
  encounter?: {
    name: string;
    classification: RuinsEncounterClass;
    description: string;
  };
  focusEncounter: boolean;
  completed: boolean;
  hasCompletionReward: boolean;
  emptySquare: boolean;
  restoreMapFocus: boolean;
  supplies: {
    hasBeacon: boolean;
    potions: (ReturnType<typeof getRuinsSupplies>["potions"][number] & {
      healingCapacity: number | undefined;
    })[];
  };
  recalledToday: boolean;
  progression: ReturnType<typeof getProgression>;
  battle?: RuinsBattle;
  clearBonus?: ClearBonus;
};

const iconTextClass = "ruins-icon-text";

const encounterIcons: Record<RuinsEncounterClass, string> = {
  Rare: "/images/ruins-rare-encounter.webp",
  Elite: "/images/ruins-elite-encounter.webp",
  Boss: "/images/ruins-boss-encounter.webp",
};

function RuinsIcon({ src }: { src: string }) {
  return (
    <img
      className={itemIconBlockClass}
      src={src}
      alt=""
      width={48}
      height={48}
    />
  );
}

type Explorer = Pick<
  AuthenticatedPlayer,
  "name" | "hp" | "maxHp" | "exp" | "gold" | "ruinsRevision"
>;

function RuinsControls({
  player,
  expedition,
}: {
  player: Explorer;
  expedition: Expedition;
}) {
  const consumablesBlockClass = "ruins-consumables";
  const { progression, supplies, recalledToday } = expedition;
  const { potions, hasBeacon } = supplies;
  const recallAvailable = hasBeacon && !recalledToday;
  const recallNotice = recallAvailable
    ? "Recall Beacon available."
    : hasBeacon
      ? "Recall Beacon on cooldown until midnight Central time."
      : "You do not have a Recall Beacon.";
  return (
    <div className="ruins-controls">
      <section aria-labelledby="ruins-items">
        <h2 id="ruins-items" tabIndex={-1}>
          Consumables
        </h2>
        {potions.length === 0 ? (
          <p>You have no healing potions.</p>
        ) : (
          <form
            action="/game/inventory/use"
            method="post"
            aria-label="Use a healing potion"
          >
            {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- Preserve list semantics in Safari with hidden markers. */}
            <ul className={consumablesBlockClass} role="list">
              {potions.map((potion) => (
                <li key={potion.id}>
                  <ItemFigure
                    item={potion}
                    compact
                    effectId={`potion-effect-${potion.id}`}
                  />
                  <div className={`${consumablesBlockClass}__action`}>
                    <span className="text-muted">
                      Quantity: {formatNumber(potion.quantity)}
                    </span>
                    <button
                      type="submit"
                      name="itemId"
                      value={potion.id}
                      aria-label={`Use ${potion.name}`}
                      aria-describedby={
                        potion.effectValue === null
                          ? undefined
                          : `potion-effect-${potion.id}`
                      }
                    >
                      Use
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </form>
        )}
      </section>

      <section aria-labelledby="ruins-beacon">
        <h2 id="ruins-beacon" tabIndex={-1}>
          Recall Beacon
        </h2>
        <p>{recallNotice}</p>
        <form action="/game/ruins/action" method="post">
          <input type="hidden" name="revision" value={player.ruinsRevision} />
          <button
            className="button--secondary"
            type="submit"
            name="action"
            value="recall"
            disabled={!recallAvailable}
          >
            Activate Recall Beacon
          </button>
        </form>
      </section>
      <section aria-labelledby="ruins-character">
        <h2 id="ruins-character">Character</h2>
        <dl className="data-list">
          <dt>Level</dt>
          <dd>{formatNumber(progression.level)}</dd>
          <dt>Lifetime XP</dt>
          <dd>{formatNumber(player.exp)}</dd>
          {progression.nextLevelXp !== null && (
            <>
              <dt>XP toward next level</dt>
              <dd>
                {formatNumber(progression.currentLevelXp)} /{" "}
                {formatNumber(progression.nextLevelXp)}
              </dd>
            </>
          )}
          <dt>Gold</dt>
          <GoldAmount as="dd" amount={player.gold} />
        </dl>
      </section>

      <LocationImage
        src="/images/drevan-ruins-interior.webp"
        width={959}
        height={540}
        flush
        alt="Blue crystals light a stone passage."
      />
    </div>
  );
}

function RuinsNotice({
  message,
  discovery,
  focus = false,
}: {
  message: string;
  discovery: boolean;
  focus?: boolean;
}) {
  return (
    <Notification variant={discovery ? "success" : "info"} focus={focus}>
      {discovery && (
        <>
          <strong>Discovery.</strong>{" "}
        </>
      )}
      {message}
    </Notification>
  );
}

function RuinsEntrance({
  player,
  entryFloors,
  message,
  discovery,
}: {
  player: Explorer;
  entryFloors: readonly RuinsFloor[];
  message?: string;
  discovery: boolean;
}) {
  return (
    <>
      {message && <RuinsNotice message={message} discovery={discovery} focus />}
      <p className={iconTextClass}>
        <RuinsIcon src="/images/ruins-entrance-icon.webp" />
        <span>
          The depths of the Ruins conceal dangers unseen. Tread carefully, tend
          to your wounds, and know when to turn back.
        </span>
      </p>
      <div className="ruins-entry-health">
        <HealthMeter id="ruins-entry-hp" hp={player.hp} maxHp={player.maxHp} />
      </div>
      {player.hp > 0 ? (
        <form action="/game/ruins/action" method="post">
          <input type="hidden" name="revision" value={player.ruinsRevision} />
          <RuinsEntryFloor floors={entryFloors} />
          <div className="cluster">
            <button type="submit" name="action" value="enter">
              Enter The Ruins
            </button>
            {player.hp < player.maxHp && (
              <a href="/game/hospital">Heal at Sanctum</a>
            )}
          </div>
        </form>
      ) : (
        <p>
          <a href="/game/hospital">Heal at Sanctum</a> before entering.
        </p>
      )}
      <LocationImage
        src="/images/drevan-ruins-banner.webp"
        caption="The entrance to Floor 1 of The Ruins."
        alt="Blue runes line a stone archway opening into darkness."
        width={1774}
        height={887}
        banner
      />
    </>
  );
}

function RuinsExploration({
  player,
  expedition,
  message,
  discovery,
}: {
  player: Explorer;
  expedition: Expedition;
  message?: string;
  discovery: boolean;
}) {
  const {
    map,
    restoreMapFocus,
    clearBonus,
    atEntrance,
    staircase,
    interaction,
    deposit,
    cacheImage,
    encounter,
    focusEncounter,
    floorName,
    exploredSquares,
    totalSquares,
    supplies,
    completed,
    hasCompletionReward,
    emptySquare,
    battle,
  } = expedition;
  const floorBlockClass = "ruins-floor";
  const focusFeedback = !restoreMapFocus && Boolean(message) && !battle;

  return (
    <div className="activity-layout activity-layout--ruins">
      <div className="ruins-overview">
        <div className={floorBlockClass}>
          <h2 id="ruins-floor">{floorName}</h2>
          <p>Position {map.current.coordinates}</p>
          <p className={`${floorBlockClass}__progress`}>
            {formatNumber(exploredSquares)} / {formatNumber(totalSquares)}{" "}
            squares explored
          </p>
          {clearBonus ? (
            <div id="ruins-clear-bonus">
              <RuinsClearBonus bonus={clearBonus} />
            </div>
          ) : completed ? (
            <p>{floorName} cleared.</p>
          ) : (
            hasCompletionReward && (
              <p>
                Explore every square and defeat every enemy to earn a completion
                bonus.
              </p>
            )
          )}
        </div>
        <div>
          <HealthMeter id="ruins-hp" hp={player.hp} maxHp={player.maxHp} />
          {(supplies.potions.length > 0 || supplies.hasBeacon) && (
            <nav
              className="cluster ruins-supply-links"
              aria-label="Expedition supplies"
            >
              {supplies.potions.length > 0 && (
                <a href="#ruins-items">Healing potions</a>
              )}
              {supplies.hasBeacon && <a href="#ruins-beacon">Recall Beacon</a>}
            </nav>
          )}
        </div>
      </div>
      <RuinsMap
        map={map}
        revision={player.ruinsRevision}
        restoreFocus={restoreMapFocus}
        hasClearBonus={Boolean(clearBonus)}
      />
      <div className="ruins-sidebar">
        <section
          className="ruins-surroundings"
          aria-labelledby="ruins-surroundings"
        >
          <h2 id="ruins-surroundings">Surroundings</h2>
          <div
            id="ruins-tile-feedback"
            tabIndex={focusFeedback ? -1 : undefined}
            data-result-focus={focusFeedback ? "" : undefined}
          >
            {message && (
              <div className={iconTextClass}>
                {cacheImage && <RuinsIcon src={cacheImage} />}
                <RuinsNotice message={message} discovery={discovery} />
              </div>
            )}
            {interaction && (
              <p className={iconTextClass}>
                <RuinsIcon src={interaction.image} />
                <span>{interaction.description}</span>
              </p>
            )}
            {deposit && (
              <>
                <h3 className={iconTextClass}>
                  <RuinsIcon src={deposit.image} />
                  <span>{deposit.name}</span>
                </h3>
                <p>{deposit.description}</p>
                {deposit.requirement && <p>{deposit.requirement}</p>}
              </>
            )}
            {encounter && (
              <>
                <h3
                  className={iconTextClass}
                  tabIndex={focusEncounter ? -1 : undefined}
                  data-result-focus={focusEncounter ? "" : undefined}
                >
                  <RuinsIcon src={encounterIcons[encounter.classification]} />
                  <span>
                    {encounter.classification} · {encounter.name}
                  </span>
                </h3>
                <p>{encounter.description}</p>
                {player.hp <= 0 && <p>Recover HP before engaging.</p>}
              </>
            )}
            {emptySquare && !message && (
              <p className="ruins-empty">There’s nothing to do here.</p>
            )}
          </div>
          {(atEntrance ||
            staircase ||
            interaction?.actionLabel ||
            (deposit && !deposit.depleted) ||
            encounter) && (
            <form
              className="ruins-actions"
              action="/game/ruins/action"
              method="post"
            >
              <input
                type="hidden"
                name="revision"
                value={player.ruinsRevision}
              />
              {atEntrance && (
                <button type="submit" name="action" value="exit">
                  Return to Nexaris
                </button>
              )}
              {interaction?.actionLabel && (
                <button type="submit" name="action" value="interact">
                  {interaction.actionLabel}
                </button>
              )}
              {encounter && (
                <button
                  type="submit"
                  name="action"
                  value="engage"
                  disabled={player.hp <= 0}
                >
                  Engage
                </button>
              )}
              {deposit && !deposit.depleted && (
                <button
                  type="submit"
                  name="action"
                  value="mine"
                  disabled={Boolean(deposit.requirement)}
                >
                  Mine deposit
                </button>
              )}
              {staircase && (
                <button type="submit" name="action" value={staircase.action}>
                  {staircase.action === "ascend" ? "Ascend" : "Descend"} to{" "}
                  {staircase.name}
                </button>
              )}
            </form>
          )}
          {battle && (
            <BattleLog
              report={battle}
              playerName={player.name}
              enemyName={battle.enemyName}
              enemyPortrait={getRuinsEnemyPortrait(battle.enemyName)}
              loot={battle.loot}
              focusSummary
            />
          )}
        </section>
        <RuinsMapMarkers map={map} />
        <RuinsControls player={player} expedition={expedition} />
      </div>
    </div>
  );
}

export function RuinsPage({
  player,
  expedition,
  entryFloors,
  message,
  discovery,
}: {
  player: Explorer;
  expedition?: Expedition;
  entryFloors: readonly RuinsFloor[];
  message?: string;
  discovery: boolean;
}) {
  return (
    <section aria-labelledby="ruins-heading">
      <h1 id="ruins-heading">The Ruins</h1>
      {expedition ? (
        <RuinsExploration
          player={player}
          expedition={expedition}
          message={message}
          discovery={discovery}
        />
      ) : (
        <RuinsEntrance
          player={player}
          entryFloors={entryFloors}
          message={message}
          discovery={discovery}
        />
      )}
    </section>
  );
}
