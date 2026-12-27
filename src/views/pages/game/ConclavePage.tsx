import {
  Notification,
  type NotificationVariant,
} from "../../components/Notification";
import type { CharacterClass } from "../../../db/schema";
import { formatCharacterClass } from "../../../presentation/characters";
import type { ClassPassive } from "../../../services/character/class-passives";
import { CLASS_SELECTION_LEVEL } from "../../../services/character/progression";
import { formatNumber } from "../../../utils/format-number";
import { LocationImage } from "../../components/LocationImage";

type ClassOption = {
  id: string;
  characterClass: Exclude<CharacterClass, "unaligned">;
  name: string;
  description: string;
  passive: Pick<ClassPassive, "name" | "flavor" | "description">;
};

function ClassChoice({
  option,
  current,
}: {
  option: ClassOption;
  current: boolean;
}) {
  const blockClass = "conclave-class-option";
  const { id } = option;
  return (
    <label className={`choice-card ${blockClass}`} htmlFor={id}>
      <span className={`${blockClass}__heading`}>
        <input
          type="radio"
          name="characterClass"
          id={id}
          value={id}
          required
          aria-labelledby={`${id}-name${current ? ` ${id}-current` : ""}`}
          aria-describedby={`${id}-description ${id}-passive class-selection-note`}
          defaultChecked={current}
          disabled={current}
        />
        <span id={`${id}-name`}>{option.name}</span>
        {current && (
          <span id={`${id}-current`} className={`${blockClass}__current`}>
            Current class
          </span>
        )}
      </span>
      <span id={`${id}-description`} className={`${blockClass}__description`}>
        {option.description}
      </span>
      <span id={`${id}-passive`} className={`${blockClass}__description`}>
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
  variant,
}: {
  level: number;
  characterClass: CharacterClass;
  classOptions: ClassOption[];
  variant?: NotificationVariant;
  message?: string;
}) {
  return (
    <section aria-labelledby="conclave-heading">
      <h1 id="conclave-heading">The Conclave</h1>
      <p>Current level: {formatNumber(level)}</p>
      {message && (
        <Notification variant={variant} focus>
          {message}
        </Notification>
      )}
      {level < CLASS_SELECTION_LEVEL ? (
        <p>
          Class selection opens at level {formatNumber(CLASS_SELECTION_LEVEL)}.{" "}
          <a href="/game">Review your progression in The Quarters.</a>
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
              <legend>
                {characterClass === "unaligned"
                  ? "Choose your class"
                  : "Change your class"}
              </legend>
              <p id="class-selection-note" className="text-muted">
                {characterClass === "unaligned"
                  ? "Choose a class to gain its combat passive. You can also stay Unaligned."
                  : "Changing class replaces your combat passive."}{" "}
                Class changes are free.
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
      <LocationImage
        src="/images/conclave.webp"
        width={1672}
        height={941}
        alt=""
        compact
        caption="Three stone figures stand beneath a suspended blue crystal."
      />
      <p>
        The Conclave keeps three combat disciplines beneath its vaulted hall.
      </p>
    </section>
  );
}
