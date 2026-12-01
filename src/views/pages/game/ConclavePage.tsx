import type { CharacterClass } from "../../../db/schema";
import { formatCharacterClass } from "../../../presentation/characters";
import type { getAttributeReset } from "../../../services/attribute-reset";
import type { ClassPassive } from "../../../services/class-passives";
import { CLASS_SELECTION_LEVEL } from "../../../services/progression";
import { formatNumber } from "../../../utils/format-number";
import { LocationImage } from "../../components/LocationImage";

type ClassOption = {
  id: string;
  characterClass: Exclude<CharacterClass, "unaligned">;
  name: string;
  description: string;
  preferredAttribute: string;
  passive: Pick<ClassPassive, "name" | "flavor" | "description">;
};

type AttributeReset = ReturnType<typeof getAttributeReset> & {
  currentHp: number;
  currentMaxHp: number;
  message?: string;
};

function AttributeResetSection({
  spentPoints,
  maxHp,
  hp,
  preview,
  currentHp,
  currentMaxHp,
  message,
}: AttributeReset) {
  return (
    <section aria-labelledby="attribute-reset-heading">
      <h2 id="attribute-reset-heading">Reset attributes</h2>
      {message && (
        <p id="attribute-reset-result" tabIndex={-1} data-result-focus="">
          {message}
        </p>
      )}
      <p>Spent Attribute Points: {formatNumber(spentPoints)}</p>
      {spentPoints === 0 ? (
        !message && <p>You have no Spent Attribute Points to reset.</p>
      ) : (
        <>
          <p>
            Resetting is free and keeps your class and level. Allocate the
            recovered points in <a href="/game">The Quarters</a>.
          </p>
          {maxHp < currentMaxHp && (
            <p>
              Maximum HP will drop from {formatNumber(currentMaxHp)} to{" "}
              {formatNumber(maxHp)}.{" "}
              {hp < currentHp
                ? `Your current HP will drop from ${formatNumber(currentHp)} to ${formatNumber(hp)}.`
                : `Your current HP will stay at ${formatNumber(hp)}.`}
            </p>
          )}
          <form
            action="/game/conclave/reset-attributes"
            method="POST"
            data-attribute-reset=""
          >
            <input type="hidden" name="preview" value={preview} />
            <p>
              <label>
                <input name="confirm" type="checkbox" value="yes" required />{" "}
                Confirm reset of all allocated Attribute Points
              </label>
            </p>
            <button type="submit">Reset attributes</button>
          </form>
        </>
      )}
    </section>
  );
}

function ClassChoice({
  option,
  current,
}: {
  option: ClassOption;
  current: boolean;
}) {
  const { id } = option;
  return (
    <label className="choice-card conclave-class-option" htmlFor={id}>
      <span className="conclave-class-option__heading">
        <input
          type="radio"
          name="characterClass"
          id={id}
          value={id}
          required
          aria-labelledby={`${id}-name${current ? ` ${id}-current` : ""}`}
          aria-describedby={`${id}-description ${id}-attribute ${id}-passive class-selection-note`}
          defaultChecked={current}
          disabled={current}
        />
        <span id={`${id}-name`}>{option.name}</span>
        {current && (
          <span id={`${id}-current`} className="conclave-class-option__current">
            Current class
          </span>
        )}
      </span>
      <span
        id={`${id}-description`}
        className="conclave-class-option__description"
      >
        {option.description}
      </span>
      <span id={`${id}-attribute`} className="conclave-class-option__attribute">
        Preferred attribute: <strong>{option.preferredAttribute}</strong>
      </span>
      <span id={`${id}-passive`} className="conclave-class-option__description">
        <strong>{option.passive.name}.</strong> {option.passive.flavor}{" "}
        {option.passive.description}
      </span>
    </label>
  );
}

export function ConclavePage({
  level,
  characterClass,
  classOptions,
  message,
  attributeReset,
}: {
  level: number;
  characterClass: CharacterClass;
  classOptions: ClassOption[];
  message?: string;
  attributeReset: AttributeReset;
}) {
  return (
    <section aria-labelledby="conclave-heading">
      <h1 id="conclave-heading">The Conclave</h1>
      <LocationImage
        src="/images/conclave.webp"
        width={1672}
        height={941}
        alt=""
        caption="Three stone figures stand beneath a suspended blue crystal."
      />
      <p>
        The Conclave keeps three combat disciplines beneath its vaulted hall.
      </p>
      <p>Current level: {formatNumber(level)}</p>
      {message && (
        <p tabIndex={-1} data-result-focus="">
          {message}
        </p>
      )}
      {level < CLASS_SELECTION_LEVEL ? (
        <p>
          Class selection opens at level {formatNumber(CLASS_SELECTION_LEVEL)}.
          Return after earning more XP.
        </p>
      ) : (
        <>
          {characterClass === "unaligned" ? (
            <p>You are currently Unaligned.</p>
          ) : (
            <p>Current class: {formatCharacterClass(characterClass)}</p>
          )}
          <form
            className="conclave-class-form"
            action="/game/conclave"
            method="POST"
          >
            <fieldset className="choice-group choice-group--prominent">
              <legend>Choose your class</legend>
              <p id="class-selection-note" className="text-muted">
                The Conclave preserves three ancient disciplines. Choose the
                path that best reflects your approach to combat. Your preferred
                attribute grants 3 Attack Power per point instead of 1. You may
                return and change your class later while keeping your allocated
                Attribute Points.
              </p>
              <div className="choice-grid choice-grid--three">
                {classOptions.map((option) => (
                  <ClassChoice
                    key={option.id}
                    option={option}
                    current={characterClass === option.characterClass}
                  />
                ))}
              </div>
            </fieldset>
            <button type="submit">
              {characterClass === "unaligned" ? "Choose class" : "Change class"}
            </button>
          </form>
        </>
      )}
      <AttributeResetSection {...attributeReset} />
    </section>
  );
}
