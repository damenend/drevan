import type { getFishingSetupOptions } from "../../../services/fishing-v2-setup";
import { formatNumber } from "../../../utils/format-number";

type Setup = NonNullable<ReturnType<typeof getFishingSetupOptions>>;

export function FishingSetup({
  setup,
  message,
}: {
  setup: Setup;
  message?: string;
}) {
  const groups = [
    { slot: "rod", label: "Rod", choices: setup.rods },
    { slot: "hook", label: "Hook", choices: setup.hooks },
    { slot: "bait", label: "Bait", choices: setup.baits },
  ];
  return (
    <section aria-labelledby="fishing-setup">
      <h2 id="fishing-setup">Fishing setup</h2>
      {message && (
        <p id="fishing-setup-result" tabIndex={-1} data-result-focus="">
          {message}
        </p>
      )}
      {setup.locked ? (
        <p>Resolve the pending encounter to change your setup.</p>
      ) : (
        <>
          {groups.map(({ slot, label, choices }) => {
            const selected = choices.find((choice) => choice.selected);
            if (!choices.length && slot !== "bait")
              return <p key={slot}>No {slot} owned.</p>;
            return (
              <form key={slot} action="/game/fishing-setup" method="POST">
                <input type="hidden" name="slot" value={slot} />
                <input type="hidden" name="revision" value={setup.revision} />
                <label htmlFor={`fishing-setup-${slot}`}>{label}</label>{" "}
                <select
                  id={`fishing-setup-${slot}`}
                  name="itemId"
                  defaultValue={selected?.id ?? (slot === "bait" ? "0" : "")}
                  required
                >
                  {slot === "bait" ? (
                    <option value="0">Unbaited</option>
                  ) : (
                    <option value="" disabled>
                      Select a {slot}
                    </option>
                  )}
                  {choices.map(({ id, name, quantity, description }) => (
                    <option key={id} value={id}>
                      {name}
                      {description ? ` — ${description}` : ""}
                      {slot === "bait"
                        ? ` (${formatNumber(quantity)} available)`
                        : ""}
                    </option>
                  ))}
                </select>{" "}
                <button type="submit" className="button--secondary">
                  Set {slot}
                </button>
              </form>
            );
          })}
          {setup.recoveryAvailable && (
            <form action="/game/fishing-setup/recover" method="POST">
              <button type="submit" className="button--secondary">
                Recover starter gear
              </button>
            </form>
          )}
        </>
      )}
      <p>
        <a href="/game/store?category=fishing-gear">
          Shop for fishing gear at Curious Emporium
        </a>
      </p>
    </section>
  );
}
