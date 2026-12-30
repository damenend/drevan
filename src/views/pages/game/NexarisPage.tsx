import { Notification } from "../../components/Notification";
import { CLASS_SELECTION_LEVEL } from "../../../services/character/progression";
import { formatNumber } from "../../../utils/format-number";
import { LocationImage } from "../../components/LocationImage";

const destinationGroups = [
  {
    label: "Adventure & training",
    destinations: [
      ["/game/arena", "Dominion", "Train against practice dummies."],
      ["/game/fishing", "The Driftwater", "Fish the waters beyond Nexaris."],
      [
        "/game/ruins",
        "The Ruins",
        "Search buried chambers for supplies and gold.",
      ],
    ],
  },
  {
    label: "Character & supplies",
    destinations: [
      ["/game", "The Quarters", "Review your character and manage your gear."],
      [
        "/game/store",
        "Curious Emporium",
        "Buy supplies and sell gear, fish, or materials.",
      ],
      [
        "/game/crafting",
        "The Artificer",
        "Track recipes and craft gear or bait.",
      ],
      ["/game/hospital", "Sanctum", "Pay gold to heal or revive."],
      [
        "/game/conclave",
        "The Conclave",
        `Choose or change your class starting at level ${formatNumber(CLASS_SELECTION_LEVEL)}.`,
      ],
    ],
  },
  {
    label: "World & community",
    destinations: [
      ["/game/users", "The Registry", "Find players and view their profiles."],
      [
        "/game/reliquary",
        "The Reliquary",
        "Read surviving accounts of the old world.",
      ],
    ],
  },
];

export function NexarisPage({ message }: { message?: string }) {
  return (
    <section aria-labelledby="nexaris-heading">
      <h1 id="nexaris-heading">Nexaris</h1>
      <p className="nexaris-introduction">
        Nexaris grew around the remains of the old world. Machinery of uncertain
        purpose stands beside homes and market stalls, and there is room here
        for anyone trying to make a living.
      </p>

      {message && <Notification focus>{message}</Notification>}

      <div className="nexaris-directory">
        <nav className="nexaris-destinations" aria-label="Nexaris destinations">
          {destinationGroups.map(({ label, destinations }) => (
            <div key={label}>
              <h2>{label}</h2>
              <ul>
                {destinations.map(([href, name, description]) => (
                  <li key={href}>
                    <a href={href}>{name}</a>
                    <p>{description}</p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <LocationImage
          src="/images/nexaris-v2.webp"
          width={1672}
          height={941}
          alt=""
          caption="Nexaris, a refuge among the remnants of the old world."
          flush
        />
      </div>
    </section>
  );
}
