export const shovel = {
  name: "Shovel",
  type: "gathering-tool",
  rarity: "common",
  price: 30,
  description:
    "A sturdy excavation tool suitable for recovering loose minerals and exposed deposits.",
  image: "/images/shovel.webp",
} as const;

export const mineralDeposits = {
  "copper-deposit": {
    material: {
      name: "Copper Ore",
      image: "/images/copper-ore.webp",
      rarity: "common",
      sellPrice: 3,
      description:
        "An oxidized mineral valued for its conductive properties and use in conventional machinery.",
    },
    quantity: 2,
    description: "Copper-bearing rock lies exposed beneath a fractured slab.",
  },
  "ferrite-deposit": {
    material: {
      name: "Ferrite Ore",
      image: "/images/ferrite-ore.webp",
      rarity: "common",
      sellPrice: 4,
      description:
        "A dense, iron-rich mineral suitable for structural reinforcement and mechanical components.",
    },
    quantity: 2,
    description: "Dark iron-rich ore juts from a broken section of the wall.",
  },
  "cobalt-deposit": {
    material: {
      name: "Primal Cobalt",
      image: "/images/primal-cobalt.webp",
      rarity: "uncommon",
      sellPrice: 8,
      description:
        "A deep-blue metallic mineral exhibiting unusual properties when exposed to concentrated magical energy.",
    },
    quantity: 2,
    description: "Veins of deep-blue metal run through a fractured rock face.",
  },
  "quartz-deposit": {
    material: {
      name: "Resonant Quartz",
      image: "/images/resonant-quartz.webp",
      rarity: "uncommon",
      sellPrice: 12,
      description:
        "A crystalline mineral that hums faintly in the presence of ambient magic.",
    },
    quantity: 1,
    description: "A faint hum rises from crystals lodged between the stones.",
  },
} as const;
