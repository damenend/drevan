import type { FishingReport } from "../../../services/fishing-cast";
import { formatNumber } from "../../../utils/format-number";
import { getCatalogImage } from "../../components/ItemFigure";
import { LocationImage } from "../../components/LocationImage";
import { ResourceMeter } from "../../components/ResourceMeter";

function CastResult({ report }: { report?: FishingReport }) {
  switch (report?.kind) {
    case "net":
      return (
        <>
          <p>
            Used {formatNumber(report.casts)}{" "}
            {report.casts === 1 ? "cast" : "casts"}.
          </p>
          <ul>
            {Object.entries(report.caught).map(([name, count]) => (
              <li key={`caught-${name}`}>
                {name} x {formatNumber(count)}
              </li>
            ))}
            {Object.entries(report.released).map(([name, count]) => (
              <li key={`released-${name}`}>
                Released {formatNumber(count)} × {name} (stack full)
              </li>
            ))}
            {report.empty > 0 && (
              <li>
                {formatNumber(report.empty)} empty{" "}
                {report.empty === 1 ? "cast" : "casts"}
              </li>
            )}
          </ul>
        </>
      );
    case "caught": {
      const image = getCatalogImage(report.image);
      return (
        <div className="item-group">
          {image && (
            <img
              src={image}
              alt=""
              width={88}
              height={88}
              className="item-icon item-icon--feature"
            />
          )}
          <div>
            <strong>{report.name}</strong>
            <p>You reel in a {report.name}.</p>
          </div>
        </div>
      );
    }
    case "released":
      return (
        <>
          <strong>Fish released</strong>
          <p>
            You released the <strong>{report.name}</strong> because you can’t
            carry any more of that fish.
          </p>
        </>
      );
    case "empty":
      return (
        <>
          <strong>No catch</strong>
          <p>Your line comes back empty.</p>
        </>
      );
    default:
      return (
        <p className="text-muted">
          Cast your line into the shallows to see what bites.
        </p>
      );
  }
}

export function DriftwaterResult({
  report,
  castsRemaining,
}: {
  report?: FishingReport;
  castsRemaining: number;
}) {
  return (
    <section
      className="panel panel--compact driftwater-result"
      id="driftwater-result"
      data-casts-remaining={castsRemaining}
      aria-labelledby="driftwater-last-cast"
    >
      <h3
        className="section-heading"
        id="driftwater-last-cast"
        tabIndex={-1}
        data-result-focus={report ? "" : undefined}
        aria-describedby={report ? "driftwater-cast-result" : undefined}
      >
        {report?.kind === "net" ? "Net result" : "Last cast"}
      </h3>
      <div id="driftwater-cast-result">
        <CastResult report={report} />
      </div>
    </section>
  );
}

export function FishingPage({
  report,
  castsRemaining,
  dailyCastLimit,
}: {
  report?: FishingReport;
  castsRemaining: number;
  dailyCastLimit: number;
}) {
  const exhausted = castsRemaining === 0;
  return (
    <section>
      <h1>The Driftwater</h1>
      <div className="activity-layout activity-layout--driftwater">
        <section
          className="driftwater-fishing"
          aria-labelledby="driftwater-fishing-heading"
        >
          <h2 id="driftwater-fishing-heading">Fishing</h2>
          <form id="driftwater-cast-form" action="/game/fishing" method="POST">
            <div className="driftwater-availability">
              <ResourceMeter
                id="driftwater-cast-meter"
                label="Daily casts remaining"
                value={castsRemaining}
                max={dailyCastLimit}
                descriptionId="driftwater-reset"
              />
              <p id="driftwater-reset" className="text-muted form-note">
                Resets daily at midnight Central Time.
              </p>
            </div>
            <div className="form-group">
              <button
                className="button--full"
                id="driftwater-cast-line"
                type="submit"
                disabled={exhausted}
              >
                Cast line
              </button>
            </div>
            <button
              className="button--full button--secondary"
              type="submit"
              formAction="/game/fishing/net"
              aria-describedby="driftwater-net-note"
              disabled={exhausted}
            >
              Cast net
            </button>
            <p id="driftwater-net-note" className="text-muted form-note">
              Uses all remaining casts.
            </p>
            <p
              id="driftwater-exhausted"
              className="driftwater-exhausted text-muted"
              hidden={!exhausted}
            >
              You've used all your casts for today.
            </p>
            <p id="driftwater-recovery" className="text-error form-note" hidden>
              <span id="driftwater-recovery-message">
                The cast could not be confirmed.
              </span>{" "}
              <a
                href="/game/fishing"
                aria-describedby="driftwater-recovery-message"
              >
                Refresh The Driftwater
              </a>{" "}
              before casting again.
            </p>
          </form>

          <p id="driftwater-status" className="visually-hidden" role="status" />
          <DriftwaterResult report={report} castsRemaining={castsRemaining} />
        </section>

        <div className="driftwater-location">
          <LocationImage
            src="/images/the-driftwater.webp"
            width={1672}
            height={941}
            flush
            alt="Glowing water laps against old stonework beneath a sky filled with distant worlds."
            caption="The shallows at The Driftwater."
          />
          <p>
            Beyond Nexaris, water glows where it meets the old stonework.
            Anglers keep to the shallows and let the deeper water keep its
            secrets.
          </p>
        </div>
      </div>
    </section>
  );
}
