import { Notification } from "../../components/Notification";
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
import {
  ItemRarityLabel,
  itemGroupBlockClass,
  itemIconBlockClass,
} from "../../components/ItemFigure";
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

const journalBlockClass = "fishing-journal";

function HabitatCollection({
  habitat,
  open,
  filtered,
}: {
  habitat: Journal["habitats"][number];
  open: boolean;
  filtered: boolean;
}) {
  const { name, progress, entries } = habitat;
  const discoveries = entries.filter((entry) => entry.discovered);
  const unknown = entries.filter((entry) => !entry.discovered);
  return (
    <section className="panel panel--bordered" aria-label={name}>
      <details className="disclosure" open={open}>
        <summary className={`${journalBlockClass}__habitat-summary`}>
          <strong>{name}</strong>{" "}
          <span>
            {formatNumber(progress.discovered)} of{" "}
            {formatNumber(progress.total)} discovered
            {filtered && ` · ${formatNumber(entries.length)} matching`}
          </span>
        </summary>
        {discoveries.length > 0 && (
          <ul className={`${journalBlockClass}__entries`} role="list">
            {discoveries.map((entry) => (
              <li className={itemGroupBlockClass} key={entry.id}>
                <img
                  src={entry.image}
                  alt=""
                  className={`${itemIconBlockClass} ${itemIconBlockClass}--compact`}
                  width={36}
                  height={36}
                />
                <div className={`${itemGroupBlockClass}__details`}>
                  <a href={`${fishingJournalPath}/${entry.id}`}>{entry.name}</a>
                  <ItemRarityLabel rarity={entry.rarity} />
                </div>
              </li>
            ))}
          </ul>
        )}
        {unknown.length > 0 && (
          <details
            className={`disclosure disclosure--compact ${journalBlockClass}__hints`}
          >
            <summary>
              {formatNumber(unknown.length)} undiscovered species · Show rarity
              hints
            </summary>
            <ul className={`${journalBlockClass}__hints-list`}>
              {unknown.map((entry, index) => (
                <li key={index}>
                  Undiscovered species ·{" "}
                  <ItemRarityLabel rarity={entry.rarity} />
                </li>
              ))}
            </ul>
          </details>
        )}
        {entries.length === 0 && <p>No entries match these filters.</p>}
      </details>
    </section>
  );
}

export function FishingJournalPage({
  journal,
  filters,
}: {
  journal: Journal;
  filters: JournalFilters;
}) {
  const activeFilters = [
    filters.rarity && itemRarityLabels[filters.rarity],
    filters.classification && journalClassifications[filters.classification],
    filters.discovery === "discovered" && "Discovered",
    filters.discovery === "undiscovered" && "Undiscovered",
  ]
    .filter(Boolean)
    .join(" · ");
  const hasResults = journal.habitats.some(({ entries }) => entries.length > 0);
  const firstDiscovered = journal.habitats.findIndex(
    ({ progress }) => progress.discovered > 0,
  );
  return (
    <section className={journalBlockClass}>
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
      <details className="disclosure">
        <summary>
          Filter species{activeFilters && ` · ${activeFilters}`}
        </summary>
        <form method="get" action={`${fishingJournalPath}#journal-habitats`}>
          <fieldset className={`${journalBlockClass}__filters`}>
            <legend className="visually-hidden">Filter species</legend>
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
                {Object.entries(journalClassifications).map(
                  ([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ),
                )}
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
      </details>
      {journal.rumors.length > 0 && (
        <details className="disclosure">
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
      {activeFilters && (
        <p>
          {hasResults
            ? `Filters: ${activeFilters}.`
            : `No species match ${activeFilters}.`}{" "}
          <a href={`${fishingJournalPath}#journal-habitats`}>Clear filters</a>
        </p>
      )}
      {!activeFilters && journal.overall.discovered === 0 && (
        <p>
          Catch fish and observe aquatic creatures to record discoveries here.
        </p>
      )}
      <div className={`${journalBlockClass}__habitats`}>
        {journal.habitats.map((habitat, index) => (
          <HabitatCollection
            key={habitat.name}
            habitat={habitat}
            open={
              activeFilters
                ? habitat.entries.length > 0
                : index === firstDiscovered
            }
            filtered={Boolean(activeFilters)}
          />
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
    <section className={`${journalBlockClass} ${journalBlockClass}--entry`}>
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
          <Notification variant="warning" id="journal-setup-result" focus>
            {message}
          </Notification>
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
        <ul className={`${journalBlockClass}__entries`} role="list">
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
