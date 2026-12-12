export const builderCredit = "AAG Studios - AAG AI Maniac Builder";

export const siteConfig = {
  name: "Symposium",
  tagline: "Learning across dimensions",
  description:
    "A personal knowledge ecosystem to capture, investigate and develop knowledge across different dimensions.",
  author: builderCredit,
} as const;

export type EntityKey =
  "observation" | "self-observation" | "connection" | "self-string";

export type EntityDescriptor = {
  key: EntityKey;
  index: string;
  name: string;
  summary: string;
  /** Static Tailwind classes so the token is kept in the build. */
  dotClassName: string;
  textClassName: string;
};

/**
 * Describes the four core entities of the product. These descriptors are
 * presentation only. Domain types live with the milestones that implement them.
 * Identity is tone in a monochrome palette, never hue.
 */
export const entities: EntityDescriptor[] = [
  {
    key: "observation",
    index: "01",
    name: "Observation",
    summary:
      "Formal knowledge you want to understand, investigate and develop. It has a heuristic stage and a deep stage.",
    dotClassName: "bg-entity-observation",
    textClassName: "text-entity-observation",
  },
  {
    key: "self-observation",
    index: "02",
    name: "Self-Observation",
    summary:
      "Your own thinking: an idea, a question, a theory, an intuition. It works without AI and stays private by default.",
    dotClassName: "bg-entity-self-observation",
    textClassName: "text-entity-self-observation",
  },
  {
    key: "connection",
    index: "03",
    name: "Connection",
    summary:
      "An analytical relationship between Observations. It has its own workspace, explanation, sources and reveal state.",
    dotClassName: "bg-entity-connection",
    textClassName: "text-entity-connection",
  },
  {
    key: "self-string",
    index: "04",
    name: "Self-String",
    summary:
      "A personal relationship between your ideas and other entities, as you interpret it.",
    dotClassName: "bg-entity-self-string",
    textClassName: "text-entity-self-string",
  },
];

export const navLinks = [
  { href: "/", label: "Home" },
  { href: "/workspace", label: "Workspace" },
  { href: "/graph", label: "Graph" },
  { href: "/profile", label: "Profile" },
  { href: "/playground", label: "Playground", hideOnMobile: true },
  { href: "/setup", label: "Setup" },
] as const;
