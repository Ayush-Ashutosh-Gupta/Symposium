import { emptyContent } from "@/lib/entities/domain";
import type { EntityType } from "@/lib/supabase/database.types";
import type { GuestEntity, GuestState } from "@/lib/guest/store";

/**
 * Demo seed (guest mode only).
 *
 * One believable school project — the history of the bicycle — seeded only
 * into a browser that has never stored guest data (see GuestProvider).
 * Stored user data is parsed as-is and is never merged with or overwritten
 * by this seed. "Start fresh" (profile) persists an empty, demo-free state.
 */

function daysAgo(days: number, hour = 17): string {
  const d = new Date(Date.now() - days * 86400000);
  d.setHours(hour, 12, 0, 0);
  return d.toISOString();
}

const BRITANNICA = {
  label: "Britannica — Bicycle",
  url: "https://www.britannica.com/technology/bicycle",
};
const WIKI_HISTORY = {
  label: "Wikipedia — History of the bicycle",
  url: "https://en.wikipedia.org/wiki/History_of_the_bicycle",
};
const WIKI_CHAIN = {
  label: "Wikipedia — Chain drive",
  url: "https://en.wikipedia.org/wiki/Chain_drive",
};
const SCIENCE_MUSEUM = {
  label: "Science Museum Group — bicycles",
  url: "https://www.sciencemuseumgroup.org.uk/objects-and-stories/bicycle",
};

type Slot =
  | "draisine"
  | "safety"
  | "gearing"
  | "tyres"
  | "ride"
  | "question"
  | "replaced"
  | "balance"
  | "fixable";

const SLOTS: Slot[] = [
  "draisine",
  "safety",
  "gearing",
  "tyres",
  "ride",
  "question",
  "replaced",
  "balance",
  "fixable",
];

export function buildDemoGuestState(): GuestState {
  const entities = new Map<Slot, GuestEntity>();
  const make = (
    slot: Slot,
    entityType: EntityType,
    title: string,
    note: string,
    createdAt: string,
    fill: (c: Record<string, unknown>) => void,
    stage2?: GuestEntity["stage2"],
  ) => {
    const content = emptyContent(entityType) as unknown as Record<
      string,
      unknown
    >;
    fill(content);
    const entity: GuestEntity = {
      id: crypto.randomUUID(),
      entityType,
      origin: entityType === "self_observation" ? "self" : "manual",
      title,
      note,
      content: content as never,
      stage2: stage2 ?? null,
      revealedAt: null,
      createdAt,
      updatedAt: createdAt,
    };
    entities.set(slot, entity);
    return entity;
  };
  const idOf = (slot: Slot) => entities.get(slot)!.id;
  const link = (to: Slot, targetType: EntityType, note: string) => ({
    targetId: idOf(to),
    targetType,
    note,
  });

  make(
    "draisine",
    "observation",
    "The first bicycles: from wooden draisine to the safety bike",
    "Karl Drais built a wooden two-wheeler you pushed with your feet in 1817. The safety bike of 1885 — equal wheels, chain drive — is the shape we still ride.",
    daysAgo(12, 16),
    (c) => {
      c.tags = ["bicycle", "history", "transport"];
      c.sources = [BRITANNICA, WIKI_HISTORY];
      c.researchNotes =
        "Timeline so far: 1817 Draisine (no pedals), 1860s pedal velocipedes, 1870s penny-farthing, 1885 Rover safety bicycle, 1888 pneumatic tyre.";
      c.stage1 = {
        hook: "Why did the bicycle keep the same basic shape for 140 years?",
        centralQuestion:
          "What changed between the penny-farthing and the 1885 safety bicycle?",
        questions: [
          "Who added pedals, and when?",
          "Why did equal-sized wheels win?",
        ],
        initialUnderstanding:
          "Early machines were wooden and pushed along the ground. Pedals and then a chain drive came later.",
        reasonsToInvestigate: [
          "Class presentation needs a clear timeline.",
          "The safety bike is the ancestor of bikes we ride now.",
        ],
      };
      c.notes = [
        {
          id: crypto.randomUUID(),
          text: "Draisine riders pushed with their feet — no pedals, no chain, mostly wood and iron.",
          createdAt: daysAgo(12, 16),
        },
      ];
      c.checklist = [
        {
          id: crypto.randomUUID(),
          text: "Check the Draisine date (1817)",
          done: true,
        },
        {
          id: crypto.randomUUID(),
          text: "Find who built the first safety bike",
          done: true,
        },
        {
          id: crypto.randomUUID(),
          text: "Draw the penny-farthing for the slides",
          done: true,
        },
        {
          id: crypto.randomUUID(),
          text: "Confirm the 1888 tyre date with a second source",
          done: false,
        },
      ];
    },
  );

  make(
    "safety",
    "observation",
    "The safety bicycle and the chain drive, by 1885",
    "John Kemp Starley's Rover put the rider over equal wheels with a chain to the rear wheel. Lower seat, safer stops, and the modern layout was set.",
    daysAgo(10, 18),
    (c) => {
      c.tags = ["bicycle", "chain-drive", "history"];
      c.sources = [WIKI_HISTORY, WIKI_CHAIN];
      c.stage1 = {
        hook: "The penny-farthing was fast but scary to stop.",
        centralQuestion:
          "How did a chain drive let a small-wheeled bike ride like a big one?",
        questions: ["Why is the chain on the rear wheel?"],
        initialUnderstanding:
          "A chain lets the pedals turn a smaller rear wheel faster than the pedalling speed.",
        reasonsToInvestigate: ["Links the timeline to how gears work."],
      };
      c.links = [
        link(
          "draisine",
          "observation",
          "Both entries describe stages of the bicycle timeline: the draisine came first, the safety bike followed.",
        ),
      ];
    },
  );

  make(
    "gearing",
    "observation",
    "How gearing trades speed for climbing force",
    "A bigger front chainring turns the rear wheel more times per pedal turn: faster on the flat, harder uphill. Gear ratio = front teeth ÷ rear teeth.",
    daysAgo(8, 17),
    (c) => {
      c.tags = ["bicycle", "gears", "forces"];
      c.sources = [BRITANNICA];
      c.equations = [
        {
          id: crypto.randomUUID(),
          label: "Gear ratio",
          body: "gear ratio = front chainring teeth ÷ rear cog teeth",
        },
        {
          id: crypto.randomUUID(),
          label: "Wheel turns",
          body: "rear wheel turns per pedal turn = gear ratio",
        },
      ];
      c.stage1 = {
        hook: "Why is the same hill easy in a low gear and hard in a high one?",
        centralQuestion: "What does a gear ratio actually trade?",
        questions: [
          "What happens with 44 teeth at the front and 16 at the back?",
        ],
        initialUnderstanding:
          "Gears trade pedalling distance for force, like a lever trades distance for lifting power.",
        reasonsToInvestigate: ["Needed for the forces part of the project."],
      };
    },
  );

  make(
    "tyres",
    "observation",
    "Pneumatic tyres: Dunlop's air-filled answer, 1888",
    "John Boyd Dunlop wrapped an air tube in canvas and cloth for his son's tricycle. Filled tyres soaked up bumps and cut rolling resistance, and racing proved it within a year.",
    daysAgo(2, 19),
    (c) => {
      c.tags = ["bicycle", "tyres", "history"];
      c.sources = [BRITANNICA, SCIENCE_MUSEUM];
      c.stage1 = {
        hook: "Before air tyres, every bump went straight through you.",
        centralQuestion:
          "Why did the pneumatic tyre spread so fast after 1888?",
        questions: ["What was fitted to tyres before Dunlop's design?"],
        initialUnderstanding:
          "Solid rubber tyres were hard and uncomfortable over rough roads.",
        reasonsToInvestigate: ["Completes the safety-bike story."],
      };
      c.links = [
        link(
          "safety",
          "observation",
          "Both entries cite the history of the bicycle: the safety layout came first, pneumatic tyres were fitted to it next.",
        ),
      ];
    },
    {
      explanation:
        "The pneumatic tyre works because trapped air is a spring. A solid tyre passes road bumps almost unchanged to the rider, while an air-filled casing deforms around a bump, spreading the impact over time and area. The same deformation keeps more rubber in contact with a rough surface at lower pressure, lowering the energy lost to shaking and vibration. That is why racers adopted it almost immediately and why solid tyres disappeared from bicycles within a few years.",
      principles: [
        "Air compresses, rubber does not",
        "Spreading force over time softens impact",
      ],
      mechanisms:
        "The tube holds air at pressure inside a flexible casing. Over a bump the casing flexes, the air volume changes slightly, and the contact patch grows instead of the wheel bouncing.",
      history:
        "Patented by John Boyd Dunlop in 1888 after he tried an air-filled tube on his son's tricycle, then taken up in racing in 1889.",
      mathematics: "",
      applications: ["Modern bicycle and car tyres all use pneumatic casings."],
      examples: [
        "A flat tyre feels harsh and slow because the air spring is gone.",
      ],
      relatedConcepts: ["pressure", "contact patch", "rolling resistance"],
      furtherQuestions: [
        "Why do wider tyres feel softer at the same pressure?",
      ],
      sources: [BRITANNICA, SCIENCE_MUSEUM],
      visuals: [],
    },
  );

  make(
    "ride",
    "self_observation",
    "Riding up our lane feels geared this week",
    "Private note: changing down before the steep part made the climb much easier. Noticing the trade-off in my legs matches the gearing entry.",
    daysAgo(6, 8),
    (c) => {
      c.body =
        "Shifted down before the slope instead of in the middle of it. Slower pedals, steadier speed, no knee ache. The maths entry says the ratio trades distance for force — I felt the force part.";
      c.tags = ["bicycle", "personal"];
      c.links = [
        link(
          "gearing",
          "observation",
          "My own ride matches the gearing entry: both are about trading pedalling distance for climbing force.",
        ),
      ];
    },
  );

  make(
    "question",
    "self_observation",
    "Question for the class presentation",
    "Ask the class: if you could only keep one invention — pedals, chain, or air tyre — which changes the bike most? I think the chain, because it frees the wheel size.",
    daysAgo(3, 15),
    (c) => {
      c.body =
        "Opening question for the audience. Pedals alone still need a huge wheel; the chain separates pedalling speed from wheel size, which is what made the safety bike rideable and scalable. Air tyres are comfort, not layout.";
      c.tags = ["presentation"];
      c.links = [
        link(
          "safety",
          "observation",
          "Both entries argue the chain drive is the key invention: the question entry asks which invention matters most, the safety entry explains the chain.",
        ),
      ];
      c.checklist = [
        {
          id: crypto.randomUUID(),
          text: "Write the opening question",
          done: true,
        },
        {
          id: crypto.randomUUID(),
          text: "Time the talk out loud once",
          done: false,
        },
        {
          id: crypto.randomUUID(),
          text: "Print the timeline handout",
          done: false,
        },
      ];
    },
  );

  make(
    "replaced",
    "connection",
    "Why the safety bike replaced the penny-farthing",
    "The penny-farthing's giant front wheel gave speed but punished every stop. Equal wheels plus a chain kept the speed and lowered the rider — safer, and gears became possible.",
    daysAgo(5, 18),
    (c) => {
      c.kind = "difference";
      c.explanation =
        "Both designs chase speed through wheel size. The penny-farthing gets it directly; the safety bike gets it through the chain drive, which also allows gearing and a lower seat.";
      c.analysis =
        "Members: the early timeline entry and the safety-bike entry. The contrast is the spine of the presentation.";
      c.memberIds = [idOf("draisine"), idOf("safety")];
      c.sources = [WIKI_HISTORY];
    },
  );

  make(
    "balance",
    "connection",
    "Balance and steering: the quiet principles",
    "A bike stays up because steering keeps the front wheel under the rider. Both the draisine and the gearing entry rely on this — balance was solved before pedals arrived.",
    daysAgo(4, 17),
    (c) => {
      c.kind = "shared-principle";
      c.explanation =
        "Steering geometry lets a moving bicycle correct lean by steering into the fall. Every design in the timeline uses the same trick, from the wooden draisine onward.";
      c.analysis = "Shared principle across the timeline entries.";
      c.memberIds = [idOf("draisine"), idOf("gearing")];
      c.sources = [BRITANNICA];
    },
  );

  make(
    "fixable",
    "self_string",
    "I like machines I can fix myself",
    "Personal string: the bicycle wins my interest because almost every part can be opened, understood and repaired with simple tools.",
    daysAgo(1, 20),
    (c) => {
      c.interpretation =
        "The safety bike appeals to me partly because it is repairable: chain, gears and tyres come apart. I notice I trust machines more when I can open them.";
      c.tags = ["bicycle", "personal"];
      c.links = [
        link(
          "safety",
          "observation",
          "Both entries are about the safety bicycle: the string is my take on why its simple chain drive still appeals to me.",
        ),
      ];
    },
  );

  const sessions = (
    [
      [6, 1500, "draisine"],
      [5, 2100, "safety"],
      [4, 900, "gearing"],
      [2, 1800, "tyres"],
      [1, 2400, "replaced"],
      [0, 1200, "question"],
    ] as const
  ).map(([days, seconds, slot]) => ({
    id: crypto.randomUUID(),
    entityId: idOf(slot),
    seconds,
    createdAt: daysAgo(days, 18),
  }));

  const checklistItems: [string, boolean][] = [
    ["Read the Britannica bicycle article", true],
    ["Build the timeline: 1817 to 1888", true],
    ["Work out one gear-ratio example", true],
    ["Check Dunlop's tyre date in a second source", true],
    ["Write the gearing paragraph", true],
    ["Add the penny-farthing picture", true],
    ["Rehearse the talk out loud", false],
    ["Make the one-page handout", false],
    ["Ask Sam to listen and note questions", false],
    ["Pack the printed timeline for class", false],
  ];

  return {
    version: 1,
    demo: true,
    profile: {
      displayName: "Sample Student",
      workspaceName: "History of the bicycle — class project",
      subtitle: "Class 9 · Science, section B",
      aiConsentForPersonal: false,
    },
    entities: SLOTS.map((s) => entities.get(s)!),
    sessions,
    playground: {
      title: "History of the bicycle — class project",
      researchNotes:
        "Playground copy of the class project. Timeline, gearing maths and the questions to ask the class live here while the real entries stay in the workspace.",
      notes: [
        {
          id: crypto.randomUUID(),
          text: "1817: Draisine — wooden, pushed by feet, no pedals.",
          createdAt: daysAgo(9, 16),
        },
        {
          id: crypto.randomUUID(),
          text: "1885: Rover safety bike — equal wheels, rear chain drive.",
          createdAt: daysAgo(9, 16),
        },
        {
          id: crypto.randomUUID(),
          text: "1888: Dunlop patent for the pneumatic tyre.",
          createdAt: daysAgo(8, 16),
        },
      ],
      equations: [
        {
          id: crypto.randomUUID(),
          label: "Gear ratio",
          body: "gear ratio = front teeth ÷ rear teeth = 44 ÷ 16 = 2.75",
        },
        {
          id: crypto.randomUUID(),
          label: "Distance per pedal turn",
          body: "distance ≈ 2.75 × wheel circumference (≈ 2.1 m) ≈ 5.8 m",
        },
      ],
      checklist: checklistItems.map(([text, done]) => ({
        id: crypto.randomUUID(),
        text,
        done,
      })),
      focusSessions: 3,
      focusSeconds: 4500,
    },
  };
}
