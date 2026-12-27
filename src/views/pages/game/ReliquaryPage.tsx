import { LocationImage } from "../../components/LocationImage";

export function ReliquaryPage() {
  return (
    <section className="reliquary" aria-labelledby="reliquary-heading">
      <h1 id="reliquary-heading" tabIndex={-1}>
        The Reliquary
      </h1>

      <p>
        The Reliquary keeps what survives of Drevan’s histories. Read the
        accounts side by side and the gaps begin to show.
      </p>

      <nav
        className="link-nav link-nav--activities"
        aria-label="Reliquary sections"
      >
        <a href="#drevan-heading">The world of Drevan</a>
        <a href="#absolute-heading">The Absolute</a>
        <a href="#locations-heading">Locations</a>
      </nav>

      <LocationImage
        src="/images/the-reliquary-v2.webp"
        width={1672}
        height={941}
        alt=""
        caption="A place for what survives of the written record."
      />

      <article aria-labelledby="drevan-heading">
        <h2 id="drevan-heading" tabIndex={-1}>
          The world of Drevan
        </h2>
        <p>
          Before the fall, Drevan’s civilizations learned to work magic and
          machinery together. Great engines drew on energies their descendants
          scarcely understand, and whole cities lived beneath artificial stars.
          Today, scattered settlements make what they can of the structures and
          machines those civilizations left behind. Few agree on what ended the
          old world.
        </p>

        <h3 className="section-heading">Nexaris</h3>
        <p>
          Nexaris grew among the remains of the old world. Old machinery stands
          beside modest homes. There is room here for wanderers, merchants,
          fighters, and anyone looking to begin again.
        </p>
        <p>
          Some earn their gold in <a href="/game/arena">Dominion</a> and spend
          it patching themselves up at <a href="/game/hospital">Sanctum</a>.
          Others fish at <a href="/game/fishing">The Driftwater</a> or trade at{" "}
          <a href="/game/store">Curious Emporium</a>. How you make a living here
          is up to you.
        </p>
        <p>
          <em>The old world is gone. The unknown awaits.</em>
        </p>
      </article>

      <article aria-labelledby="absolute-heading">
        <h2 id="absolute-heading" tabIndex={-1}>
          The Absolute
        </h2>
        <p>
          <em>The Last Truth</em>
        </p>
        <p>
          This surviving account traces the fall to a question the scholars of
          the old world could never leave alone.
        </p>

        <h3 className="section-heading">The Age Before</h3>
        <p>
          In the age of artificial stars, machines bent the laws of nature and
          scholars drew energy from distant dimensions. Their work eventually
          led them to ask what had existed before creation.
        </p>

        <h3 className="section-heading">The Axiom Engine</h3>
        <p>
          Deep beneath Drevan, the scholars built the Axiom Engine to search
          beyond the known universe for the principles on which reality rested.
          Generations tended the machine through centuries of silence. Then it
          answered.
        </p>

        <h3 className="section-heading">The Last Truth</h3>
        <p>
          According to the account, the Engine reached an intelligence beyond
          reality, without beginning or end. The scholars could neither measure
          nor contain it. They called it The Absolute.
        </p>
        <p>
          The account gives the intelligence no malice. It understood existence
          as an error.
        </p>

        <h3 className="section-heading">The Great Unmaking</h3>
        <p>
          The scholars tried to sever the connection, but cities were already
          vanishing without a trace of destruction. Monuments still stood for
          people no one could remember. Roads led to cities that had never been
          built. Records contradicted the memories of the people who wrote them.
        </p>
        <p>
          Machines went on working after the names of their makers vanished. As
          the collapse spread, neither weapons nor sorcery could restore what
          had been unmade.
        </p>

        <h3 className="section-heading">The Final Seal</h3>
        <p>
          The surviving scholars built magical barriers and mechanical seals
          around the Engine. They laid stone, metal, and machinery in layers
          between it and the surface. The unmaking stopped. The record ends
          without saying what became of the scholars.
        </p>

        <h3 className="section-heading">The Ruins</h3>
        <p>
          Thousands of years passed. Settlements rose among the remnants, and
          the structures around the buried Engine came to be called{" "}
          <a href="/game/ruins">The Ruins</a>. Explorers still search the upper
          chambers for valuables and working relics.
        </p>
        <p>
          Few return from the deeper levels. Those who do speak of impossible
          architecture, machines with no apparent source of power, and voices in
          languages no living scholar can identify. Some describe the deeper
          chambers as a prison.
        </p>

        <h3 className="section-heading">What Remains</h3>
        <p>
          The account holds that the Engine still runs beneath the deepest
          chambers and that its connection endures. Whatever the scholars
          reached may still be pursuing the same purpose.
        </p>
        <p>
          Some scholars blame The Absolute for the fall. Others believe it was
          trying to correct something the builders misunderstood. A few
          surviving fragments suggest the builders may have mistaken what they
          reached for the greatest danger beyond creation.
        </p>
      </article>

      <article aria-labelledby="locations-heading">
        <h2 id="locations-heading" tabIndex={-1}>
          Locations
        </h2>

        <h3 className="section-heading">The Ruins</h3>
        <p>
          From the steps of <a href="/game/ruins">The Ruins</a>, you can hear
          the falls. A few arches in, all you hear is water dripping onto stone.
        </p>
        <LocationImage
          src="/images/drevan-ruins-banner.webp"
          width={1774}
          height={887}
          alt="Blue runes trace a stone arch between two purple banners. A brass cylinder lies in the grass beside the steps."
          caption="The entrance to The Ruins."
          loading="lazy"
          banner
        />
        <LocationImage
          src="/images/drevan-ruins-interior.webp"
          width={959}
          height={540}
          alt="A row of arches recedes into violet light. A metal ring rises through the flagstones beside a pillar."
          caption="The runes continue down the pillars. Where the stone has worn smooth, only the blue light remains."
          loading="lazy"
          banner
        />

        <h3 className="section-heading">Sanctum</h3>
        <p>
          Back in Nexaris, a blue cross marks the door to{" "}
          <a href="/game/hospital">Sanctum</a>. When the attendants open the
          doors, the hum of the healing apparatus carries down the steps.
        </p>
        <LocationImage
          src="/images/sanctum.webp"
          width={1672}
          height={941}
          alt="A low stone dome banded in gold, with blue lamps on either side of the stairs."
          caption="Sanctum, Nexaris."
          loading="lazy"
          banner
        />
        <a href="#reliquary-heading">Back to The Reliquary</a>
      </article>
    </section>
  );
}
