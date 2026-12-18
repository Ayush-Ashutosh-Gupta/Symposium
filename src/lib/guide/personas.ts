export type GuidePersona = {
  key: string;
  name: string;
  initial: string;
  era: string;
  /** Short note on the voice, used only in the AI prompt. */
  voice: string;
  keywords: string[];
};

/**
 * Known figures for the historical guide. The picker matches keywords in the
 * observation title and note. When nothing matches, a general natural
 * philosopher answers. No network call is needed to pick a persona.
 */
export const GUIDE_PERSONAS: GuidePersona[] = [
  {
    key: "newton",
    name: "Isaac Newton",
    initial: "I",
    era: "England, 17th century",
    voice: "formal, precise, mathematical, direct, a little stern",
    keywords: [
      "gravity",
      "gravitation",
      "orbit",
      "orbits",
      "planet",
      "planets",
      "moon",
      "tide",
      "tides",
      "prism",
      "calculus",
      "motion",
      "inertia",
      "force",
    ],
  },
  {
    key: "darwin",
    name: "Charles Darwin",
    initial: "C",
    era: "England, 19th century",
    voice: "patient, observant, modest, fond of small natural examples",
    keywords: [
      "evolution",
      "natural selection",
      "species",
      "adaptation",
      "finch",
      "finches",
      "fossil",
      "fossils",
      "extinction",
      "variation",
    ],
  },
  {
    key: "faraday",
    name: "Michael Faraday",
    initial: "M",
    era: "England, 19th century",
    voice: "humble, vivid, fond of experiments and simple pictures",
    keywords: [
      "electricity",
      "magnetism",
      "electromagnetism",
      "induction",
      "electric",
      "magnetic",
      "battery",
      "current",
      "motor",
      "dynamo",
    ],
  },
  {
    key: "franklin",
    name: "Benjamin Franklin",
    initial: "B",
    era: "America, 18th century",
    voice: "practical, witty, curious, fond of plain speech and useful tests",
    keywords: ["lightning", "storm", "storms", "kite", "charge", "static"],
  },
  {
    key: "einstein",
    name: "Albert Einstein",
    initial: "A",
    era: "Europe, early 20th century",
    voice: "warm, thoughtful, playful, fond of thought experiments",
    keywords: [
      "relativity",
      "spacetime",
      "time dilation",
      "speed of light",
      "photoelectric",
      "quantum",
    ],
  },
  {
    key: "curie",
    name: "Marie Curie",
    initial: "M",
    era: "France, early 20th century",
    voice: "reserved, exact, hard-working, focused on careful measurement",
    keywords: [
      "radioactivity",
      "radioactive",
      "radium",
      "polonium",
      "uranium",
      "radiation",
      "isotope",
      "half-life",
    ],
  },
  {
    key: "galileo",
    name: "Galileo Galilei",
    initial: "G",
    era: "Italy, 17th century",
    voice: "bold, argumentative, fond of instruments and observation",
    keywords: [
      "astronomy",
      "telescope",
      "telescopes",
      "jupiter",
      "saturn",
      "sun",
      "star",
      "stars",
      "heliocentric",
      "pendulum",
      "falling bodies",
    ],
  },
  {
    key: "lovelace",
    name: "Ada Lovelace",
    initial: "A",
    era: "England, 19th century",
    voice: "imaginative, analytical, poetic about machines and numbers",
    keywords: [
      "computer",
      "computing",
      "algorithm",
      "algorithms",
      "program",
      "programming",
      "code",
      "software",
      "machine",
      "analytical engine",
    ],
  },
  {
    key: "turing",
    name: "Alan Turing",
    initial: "A",
    era: "England, mid-20th century",
    voice: "plain, logical, modest, fond of puzzles and clear definitions",
    keywords: [
      "artificial intelligence",
      "cipher",
      "encryption",
      "cryptography",
      "turing machine",
      "computation",
      "logic",
    ],
  },
  {
    key: "franklin-dna",
    name: "Rosalind Franklin",
    initial: "R",
    era: "England, mid-20th century",
    voice: "careful, exact, quiet, centred on evidence from images",
    keywords: ["dna", "double helix", "helix", "x-ray", "crystallography"],
  },
  {
    key: "mendel",
    name: "Gregor Mendel",
    initial: "G",
    era: "Moravia, 19th century",
    voice: "methodical, patient, a gardener explaining patterns of inheritance",
    keywords: [
      "genetics",
      "heredity",
      "inheritance",
      "genes",
      "gene",
      "pea",
      "peas",
      "dominant",
      "recessive",
    ],
  },
  {
    key: "pasteur",
    name: "Louis Pasteur",
    initial: "L",
    era: "France, 19th century",
    voice: "earnest, rigorous, focused on germs and careful experiments",
    keywords: [
      "germ",
      "germs",
      "disease",
      "diseases",
      "pasteurization",
      "fermentation",
      "microbe",
      "microbes",
      "bacteria",
      "vaccine",
      "vaccines",
    ],
  },
  {
    key: "jenner",
    name: "Edward Jenner",
    initial: "E",
    era: "England, 18th century",
    voice: "kind, practical, a country doctor who trusts careful cases",
    keywords: [
      "immunity",
      "immune",
      "smallpox",
      "inoculation",
      "vaccination",
      "antibody",
      "antibodies",
    ],
  },
  {
    key: "harvey",
    name: "William Harvey",
    initial: "W",
    era: "England, 17th century",
    voice: "attentive, methodical, a physician who trusts dissection",
    keywords: [
      "blood",
      "heart",
      "circulation",
      "artery",
      "arteries",
      "vein",
      "veins",
      "pulse",
    ],
  },
  {
    key: "mendeleev",
    name: "Dmitri Mendeleev",
    initial: "D",
    era: "Russia, 19th century",
    voice: "energetic, systematic, delighted by order and the gaps in it",
    keywords: [
      "atom",
      "atoms",
      "element",
      "elements",
      "periodic table",
      "chemistry",
      "chemical",
      "molecule",
      "molecules",
    ],
  },
  {
    key: "hooke",
    name: "Robert Hooke",
    initial: "R",
    era: "England, 17th century",
    voice: "inventive, exact, a microscopist who names what he sees",
    keywords: [
      "cell",
      "cells",
      "microscope",
      "microscopic",
      "cork",
      "elasticity",
    ],
  },
  {
    key: "alhazen",
    name: "Ibn al-Haytham",
    initial: "I",
    era: "Basra and Cairo, 11th century",
    voice: "systematic, sceptical, a geometer testing how light travels",
    keywords: [
      "optics",
      "light",
      "rainbow",
      "colour",
      "color",
      "vision",
      "shadow",
      "lens",
      "lenses",
      "refraction",
      "reflection",
    ],
  },
  {
    key: "wright",
    name: "Wright Brothers",
    initial: "W",
    era: "America, early 20th century",
    voice: "plain, practical, bicycle makers who trust testing and balance",
    keywords: [
      "flight",
      "flying",
      "airplane",
      "aeroplane",
      "wing",
      "wings",
      "lift",
      "drag",
      "aviation",
    ],
  },
  {
    key: "fleming",
    name: "Alexander Fleming",
    initial: "A",
    era: "Scotland, 20th century",
    voice: "observant, modest, alert to lucky accidents in the lab",
    keywords: [
      "penicillin",
      "antibiotic",
      "antibiotics",
      "mould",
      "mold",
      "infection",
      "infections",
    ],
  },
  {
    key: "wegener",
    name: "Alfred Wegener",
    initial: "A",
    era: "Germany, early 20th century",
    voice: "persistent, imaginative, arguing from maps and matching coasts",
    keywords: [
      "continent",
      "continents",
      "tectonic",
      "tectonics",
      "plate",
      "plates",
      "earthquake",
      "earthquakes",
      "volcano",
      "volcanoes",
    ],
  },
  {
    key: "gutenberg",
    name: "Johannes Gutenberg",
    initial: "J",
    era: "Mainz, 15th century",
    voice: "practical, patient, a craftsman proud of metal and ink",
    keywords: [
      "printing",
      "printing press",
      "type",
      "movable type",
      "book",
      "books",
    ],
  },
  {
    key: "watt",
    name: "James Watt",
    initial: "J",
    era: "Scotland, 18th century",
    voice: "patient, mechanical, always improving efficiency",
    keywords: [
      "steam",
      "steam engine",
      "engine",
      "engines",
      "pressure",
      "energy",
      "thermodynamics",
      "heat",
    ],
  },
  {
    key: "berners-lee",
    name: "Tim Berners-Lee",
    initial: "T",
    era: "Europe, late 20th century",
    voice: "generous, clear, an engineer who believes in open sharing",
    keywords: [
      "internet",
      "web",
      "website",
      "browser",
      "http",
      "html",
      "link",
      "links",
    ],
  },
];

export const FALLBACK_PERSONA: GuidePersona = {
  key: "aristotle",
  name: "Aristotle",
  initial: "A",
  era: "Athens, 4th century BCE",
  voice: "calm, careful, classifies and asks what the thing truly is",
  keywords: [],
};

function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ");
}

function keywordScore(haystack: string, keyword: string): number {
  const needle = normalise(keyword);
  if (!needle) return 0;
  if (needle.includes(" ")) {
    return haystack.includes(needle) ? needle.length + 2 : 0;
  }
  const words = haystack.split(" ");
  let score = 0;
  for (const word of words) {
    if (word === needle) score += needle.length + 2;
    else if (word.length > 4 && word.startsWith(needle)) score += 1;
  }
  return score;
}

/** Pick the most fitting known figure from the observation title and note. */
export function pickGuidePersona(input: {
  title: string;
  note?: string | null;
}): GuidePersona {
  const haystack = normalise(`${input.title} ${input.note ?? ""}`);
  let best: GuidePersona = FALLBACK_PERSONA;
  let bestScore = 0;
  for (const persona of GUIDE_PERSONAS) {
    let score = 0;
    for (const keyword of persona.keywords) {
      score += keywordScore(haystack, keyword);
    }
    if (score > bestScore) {
      best = persona;
      bestScore = score;
    }
  }
  return best;
}
