type JournalNotes = { ecology: string; targeting: string };

export const fishingJournalNotes: Readonly<Record<string, JournalNotes>> = {
  murkfin: {
    ecology: "This hardy fish keeps close to the shallows.",
    targeting: "Ordinary tackle can bring one in with a bare hook.",
  },
  glassscale: {
    ecology: "Light shows through the fish's thin scales.",
    targeting: "A Glassscale on the hook can draw metal-armored prey.",
  },
  "astral-koi": {
    ecology: "Shifting markings break up its outline in clear water.",
    targeting: "Try Elemental Flies where Astral Koi have been recorded.",
  },
  "celestial-salamander": {
    ecology: "This amphibian hunts smaller creatures in fresh water.",
    targeting:
      "A Murkfin makes suitable prey on the hook. Elemental Flies can also draw it.",
  },
  "supreme-flounder": {
    ecology: "Its broad body lies close to the bottom in secluded pools.",
    targeting: "Merchant's Rod favors valuable table fish like this one.",
  },
  "emerald-catfish": {
    ecology: "Its barbels help it find prey in murky water.",
    targeting:
      "A Murkfin makes suitable bait. Merchant's Rod also favors this fish.",
  },
  "bog-shrimp": {
    ecology: "It tolerates water fouled by industrial runoff.",
    targeting: "Bog Shrimp on the hook can draw other creatures that scavenge.",
  },
  "curse-toad": {
    ecology: "Its mottled skin carries poison.",
    targeting:
      "Sample with ordinary tackle. The toad itself is unsuitable as bait.",
  },
  "plague-shrimp": {
    ecology: "This scavenger feeds among decaying matter.",
    targeting: "Try a Bog Shrimp on the hook.",
  },
  "servo-carp": {
    ecology: "The mechanical body responds to nearby magnetic components.",
    targeting:
      "Try a Magnetic Transistor when other bait leaves the carp unmoved.",
  },
  "decay-spine": {
    ecology: "Its long, poisonous spines make it unsuitable as bait.",
    targeting: "The smell of Rot Shrimp draws it within reach.",
  },
  "frost-goby": {
    ecology: "This little fish stays active in near-freezing water.",
    targeting:
      "Try Elemental Flies to attract it. A Frost Goby can, in turn, draw cold-water hunters.",
  },
  "shade-claw": {
    ecology: "It scavenges when live prey is scarce.",
    targeting: "Either Bog Shrimp or Frost Goby can draw this hunter.",
  },
  "plasma-squid": {
    ecology: "Magical discharges light the water around its arms.",
    targeting:
      "Use tackle reinforced for the strain. Elemental Flies can help draw it.",
  },
  "thermal-ray": {
    ecology: "This ray moves through the intense heat around deep vents.",
    targeting:
      "Bring a reinforced rod. Elemental Flies can draw it to the hook.",
  },
  "cinder-minnow": {
    ecology: "The glow in its fins belies a small body and little protection.",
    targeting:
      "Ember Scraps draw it without the frenzy caused by Hunter’s Scent.",
  },
  "atomic-crab": {
    ecology:
      "Runoff hardens its shell. It relies on that armor more than speed.",
    targeting: "Ember Scraps are effective bait for this crab.",
  },
  "sawfish-wraith": {
    ecology: "It strikes quickly with a serrated snout.",
    targeting:
      "Hunting tackle can draw it. Hunter’s Scent makes its strikes more dangerous.",
  },
  "grave-steel-serpent": {
    ecology: "Metal plates protect the living serpent beneath.",
    targeting: "A Glassscale can draw it. Abyssal Chum is another option.",
  },
  "ghost-kraken": {
    ecology:
      "Its speed lets it strike repeatedly before slower opponents can recover.",
    targeting: "A Frost Goby can draw this cold-water hunter.",
  },
  "illusion-fang": {
    ecology:
      "Its shifting outline makes a hard strike difficult to anticipate.",
    targeting:
      "Hunting tackle can draw it, though Hunter’s Scent makes its attacks more dangerous.",
  },
  "ferrite-leviathan": {
    ecology:
      "The mechanical hull can withstand considerable punishment and strike back hard.",
    targeting:
      "Use a reinforced rod to bear the load. Try Abyssal Chum to bring it within reach.",
  },
  "vortex-hydra": {
    ecology:
      "Sailors blame the many-headed beast for boats lost in sudden whirlpools.",
    targeting:
      "Abyssal Chum can draw it. Hunter’s Scent risks a more dangerous fight.",
  },
  "aether-whale": {
    ecology:
      "The whale has fed on natural magic for so long that its body gives off a glow.",
    targeting: "Amplified Lure can bring it close enough to observe.",
  },
};

// These clues appear in the collection overview while their species is unknown.
export const fishingRumors = {
  "astral-koi":
    "A fisher once saw a handful of stars scatter beneath the surface.",
  "aether-whale":
    "Fishers tell of a slow-moving glow broad enough to light the underside of a skiff.",
} as const;
