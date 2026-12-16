import { FishingFormFields } from "./FishingFormFields";
import type { getFishingSetupOptions } from "../../../services/fishing-v2-setup";
import { itemRarityLabels } from "../../../presentation/items";
import {
  journalClassifications,
  type getFishingJournal,
  type getFishingJournalEntry,
  type JournalFilters,
} from "../../../services/fishing-journal";
import { formatNumber } from "../../../utils/format-number";
import { ItemRarityLabel } from "../../components/ItemFigure";
import { ResourceMeter } from "../../components/ResourceMeter";

import { FishingCreatureFigure } from "./FishingCreatureFigure";

export const fishingJournalPath = "/game/fishing-journal";

type Journal = ReturnType<typeof getFishingJournal>;

function DiscoveryMeter({
  id,
  label,
  progress,
}: {
  id: string;
  label: string;
  progress: Journal["overall"];
}) {
  const percentage = Math.round((progress.discovered * 100) / progress.total);
  return (
    <ResourceMeter
      id={id}
      label={label}
      value={progress.discovered}
      max={progress.total}
      valueText={`${formatNumber(progress.discovered)} of ${formatNumber(progress.total)} (${percentage}%)`}
    />
  );
}

export function FishingJournalPage({
  journal,
  filters,
}: {
  journal: Journal;
  filters: JournalFilters;
}) {
  return (
    <section className="fishing-journal">
      <h1>Fishing Journal</h1>
      <p>
        <a href="/game/fishing">Back to The Driftwater</a>
      </p>
      <section className="panel" aria-label="Collection progress">
        <DiscoveryMeter
          id="journal-overall"
          label="Species discovered"
          progress={journal.overall}
        />
        <dl className="data-list">
          {Object.entries(journal.classifications).map(([kind, count]) => (
            <JournalStat
              key={kind}
              label={
                journalClassifications[
                  kind as keyof typeof journalClassifications
                ]
              }
              value={count}
            />
          ))}
          <JournalStat
            label="Hostile species defeated"
            value={journal.defeated}
          />
        </dl>
      </section>
      <form
        method="get"
        action={`${fishingJournalPath}#journal-habitats`}
        className="panel"
      >
        <fieldset className="fishing-journal__filters">
          <legend>Filter species</legend>
          <div>
            <label htmlFor="journal-filter-rarity">Rarity</label>
            <select
              id="journal-filter-rarity"
              name="rarity"
              defaultValue={filters.rarity ?? ""}
            >
              <option value="">All rarities</option>
              {Object.entries(itemRarityLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="journal-filter-classification">
              Classification
            </label>
            <select
              id="journal-filter-classification"
              name="classification"
              defaultValue={filters.classification ?? ""}
            >
              <option value="">All classifications</option>
              {Object.entries(journalClassifications).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="journal-filter-discovery">Discovery status</label>
            <select
              id="journal-filter-discovery"
              name="discovery"
              defaultValue={filters.discovery ?? ""}
            >
              <option value="">All entries</option>
              <option value="discovered">Discovered</option>
              <option value="undiscovered">Undiscovered</option>
            </select>
          </div>
          <button type="submit">Apply filters</button>
        </fieldset>
      </form>
      {journal.rumors.length > 0 && (
        <details className="panel">
          <summary>Waterside rumors</summary>
          <ul>
            {journal.rumors.map((rumor) => (
              <li key={rumor}>{rumor}</li>
            ))}
          </ul>
        </details>
      )}
      <h2 id="journal-habitats" tabIndex={-1}>
        Habitats
      </h2>
      <div className="fishing-journal__habitats">
        {journal.habitats.map(({ name, progress, entries }, index) => (
          <section
            key={name}
            className="panel panel--bordered"
            aria-labelledby={`journal-habitat-${index}`}
          >
            <h3 id={`journal-habitat-${index}`}>{name}</h3>
            <DiscoveryMeter
              id={`journal-progress-${index}`}
              label="Species discovered"
              progress={progress}
            />
            {entries.length === 0 ? (
              <p>No entries match these filters.</p>
            ) : (
              <ul className="fishing-journal__entries" role="list">
                {entries.map((entry, entryIndex) => (
                  <li
                    className="item-group"
                    key={entry.discovered ? entry.id : entryIndex}
                  >
                    {entry.discovered ? (
                      <img
                        src={entry.image}
                        alt=""
                        className="item-icon item-icon--compact"
                        width={36}
                        height={36}
                      />
                    ) : (
                      <span
                        className="fishing-journal__unknown"
                        aria-hidden="true"
                      >
                        ?
                      </span>
                    )}
                    <div className="item-group__details">
                      {entry.discovered ? (
                        <a href={`${fishingJournalPath}/${entry.id}`}>
                          {entry.name}
                        </a>
                      ) : (
                        <strong>Undiscovered species</strong>
                      )}
                      <ItemRarityLabel rarity={entry.rarity} />
                      {entry.discovered && <span>Discovered</span>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </section>
  );
}

function JournalStat({ label, value }: { label: string; value: number }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{formatNumber(value)}</dd>
    </>
  );
}

const observationLabels = {
  ordinary: "Catches",
  hostile: "Encounters",
  peaceful: "Sightings",
} as const;

export function FishingJournalEntryPage({
  entry,
  setup,
  formScope,
  message,
}: {
  entry: NonNullable<ReturnType<typeof getFishingJournalEntry>>;
  setup: ReturnType<typeof getFishingSetupOptions>;
  formScope: string;
  message?: string;
}) {
  const countLabel = observationLabels[entry.kind];
  return (
    <section className="fishing-journal">
      <p>
        <a href={fishingJournalPath}>Back to Fishing Journal</a>
      </p>
      <h1>{entry.name}</h1>
      <div className="panel">
        <FishingCreatureFigure item={entry} />
        <p>{journalClassifications[entry.kind]}</p>
        <dl className="data-list">
          <JournalStat
            label={`Lifetime ${countLabel.toLowerCase()}`}
            value={entry.observations}
          />
          {entry.kind === "hostile" && (
            <>
              <JournalStat label="Victories" value={entry.outcomes.victories} />
              <JournalStat label="Defeats" value={entry.outcomes.defeats} />
              <JournalStat label="Draws" value={entry.outcomes.draws} />
              <JournalStat label="Releases" value={entry.outcomes.releases} />
            </>
          )}
          <dt>
            {entry.kind === "peaceful" ? "First sighting" : "First discovery"}
          </dt>
          <dd>
            {entry.firstDay ? (
              <time dateTime={entry.firstDay}>{entry.firstDay}</time>
            ) : (
              "Date unknown"
            )}
          </dd>
          <dt>Observed habitats</dt>
          <dd>{entry.habitats.join(", ")}</dd>
        </dl>
      </div>
      {entry.ecology && (
        <section>
          <h2>Ecological notes</h2>
          <p>{entry.ecology}</p>
        </section>
      )}
      {entry.targeting && (
        <section>
          <h2>Targeting clues</h2>
          <p>{entry.targeting}</p>
        </section>
      )}
      <section>
        <h2>Known successful configurations</h2>
        {message && (
          <p id="journal-setup-result" data-result-focus="" tabIndex={-1}>
            {message}
          </p>
        )}
        {entry.knowledgePending && (
          <p>Further observations may reveal more ecological knowledge.</p>
        )}
        <p>
          These configurations worked on past casts. Other setups may work
          better.
        </p>
        {entry.kind === "hostile" && (
          <p>
            These records describe the fishing tackle used to attract the
            creature. Combat equipment may have varied between victories.
          </p>
        )}
        <ul className="fishing-journal__entries" role="list">
          {entry.configurations.map(
            ({ habitat, rod, hook, bait, count, victories, keys }, index) => {
              const owned = (
                options: NonNullable<typeof setup>["rods"] | undefined,
                key: string,
              ) =>
                options?.some(
                  (option) => option.key === key && option.quantity > 0,
                );
              const unavailable = setup?.locked
                ? "Resolve your pending encounter before applying this setup."
                : !owned(setup?.rods, keys.rod) ||
                    !owned(setup?.hooks, keys.hook)
                  ? "You need the recorded rod and hook to use this setup."
                  : keys.bait !== null && !owned(setup?.baits, keys.bait)
                    ? "The recorded bait is unavailable or exhausted."
                    : null;
              return (
                <li className="panel panel--bordered" key={index}>
                  <h3>{habitat}</h3>
                  <dl className="data-list">
                    <dt>Rod</dt>
                    <dd>{rod}</dd>
                    <dt>Hook</dt>
                    <dd>{hook}</dd>
                    <dt>Bait</dt>
                    <dd>{bait}</dd>
                    <JournalStat label={countLabel} value={count} />
                    {entry.kind === "hostile" && (
                      <JournalStat label="Victories" value={victories} />
                    )}
                  </dl>
                  {unavailable ? (
                    <p>{unavailable}</p>
                  ) : (
                    <form
                      action={`${fishingJournalPath}/${entry.id}/setup`}
                      method="post"
                    >
                      <FishingFormFields
                        scope={formScope}
                        revision={setup?.revision ?? 0}
                      />
                      <input
                        type="hidden"
                        name="configuration"
                        value={JSON.stringify(keys)}
                      />
                      <button>Use this setup</button>
                    </form>
                  )}
                </li>
              );
            },
          )}
        </ul>
      </section>
    </section>
  );
}
