/*
 * Boot scene geometry: pure data, no React and no DOM.
 *
 * The loading sequence is an orb web that grows from one centre orb
 * over three waves, loses a few orbs, and the orbs that remain slide
 * into the word Symposium drawn as stroke points joined by short
 * strings. One orb per word point, so the word is made only of the
 * surviving orbs and their strings. Everything can be tested without
 * a browser.
 */

/** Word drawn by the orbs. Title case, exactly as announced. */
export const BOOT_WORD = "Symposium";

/*
 * Timeline in milliseconds from navigation start. Timers are set for
 * the remaining time to each target, so a late script shortens the
 * show instead of extending it. doneAtMs ends the story; hardCapMs is
 * the last-resort deadline for any path and stays under 2600ms.
 */
export const BOOT_TIMELINE = {
  seedArriveMs: 0,
  wave1StartMs: 200,
  wave1StaggerMs: 26,
  wave1GrowMs: 170,
  wave2StartMs: 420,
  wave2StaggerMs: 16,
  wave2GrowMs: 150,
  wave3StartMs: 620,
  wave3StaggerMs: 10,
  wave3GrowMs: 140,
  breatheStartMs: 780,
  breatheMs: 380,
  fallStartMs: 1000,
  formStartMs: 1250,
  formTravelMs: 420,
  wordLinksStartMs: 1640,
  wordLinkGrowMs: 140,
  /* The word holds for a beat before the overlay leaves. */
  holdMs: 360,
  leaveAtMs: 2050,
  leaveFadeMs: 230,
  doneAtMs: 2270,
  hardCapMs: 2540,
  reducedLeaveMs: 420,
  reducedDoneMs: 640,
  /** Longest the story waits for the page to become interactive. */
  interactiveWaitMs: 320,
} as const;

/** SVG stage the scene is drawn in. The component scales it to the screen. */
export const BOOT_STAGE = {
  width: 1000,
  height: 460,
  cx: 500,
  cy: 230,
  /** User units per word grid cell. */
  wordCell: 20,
  seedRadius: 26,
  wave1Radius: 19,
  wave2Radius: 16,
  wave3Radius: 14,
} as const;

/** One stroke point of the word, in grid and stage coordinates. */
export interface WordPoint {
  index: number;
  /** Grid column across the whole word. */
  gx: number;
  /** Grid row. */
  gy: number;
  /** Which letter of the word this point belongs to, 0-based. */
  letter: number;
  x: number;
  y: number;
}

/** A short string between two word points of the same letter. */
export interface WordLink {
  a: number;
  b: number;
  length: number;
  midX: number;
}

export type WebWave = 0 | 1 | 2 | 3;

/** One orb of the web, before and after the fall. */
export interface WebNode {
  id: number;
  wave: WebWave;
  /** Position of this orb inside its wave, 0-based. */
  waveIndex: number;
  /** Parent orb id, -1 for the centre orb. */
  parent: number;
  x: number;
  y: number;
  /** True for orbs chosen to fall away in step 4. */
  falls: boolean;
  /** Sideways drift while falling, in stage units. */
  fallDx: number;
  /** Word point this orb ends on, or -1 when it falls. */
  wordIndex: number;
}

/** A string of the web, from a parent orb to a child orb or along a ring. */
export interface WebString {
  a: number;
  b: number;
  wave: WebWave;
  length: number;
  /** True when one end is a falling orb, so the string snaps with it. */
  withFaller: boolean;
  /** Index of the child orb inside its wave, for stagger timing. */
  waveIndex: number;
}

export interface BootScene {
  points: WordPoint[];
  wordLinks: WordLink[];
  nodes: WebNode[];
  strings: WebString[];
  wordCols: number;
  wordRows: number;
  fallIds: number[];
  survivorIds: number[];
}

/*
 * Stroke letters on a 4 by 6 grid, drawn for SYMPOSIUM. Each letter is
 * a list of points plus the pairs joined by strings. Letter points are
 * the joints of the strokes, so a letter reads from its strings and
 * the orbs sit on every joint.
 */
interface Glyph {
  points: [number, number][];
  links: [number, number][];
}

const GLYPHS: Record<string, Glyph> = {
  S: {
    points: [
      [3.3, 0.4],
      [0.7, 0.4],
      [0.7, 2.6],
      [3.3, 3.4],
      [3.3, 5.6],
      [0.7, 5.6],
    ],
    links: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 5],
    ],
  },
  Y: {
    points: [
      [0.6, 0.4],
      [3.4, 0.4],
      [2, 2.4],
      [2, 5.6],
    ],
    links: [
      [0, 2],
      [1, 2],
      [2, 3],
    ],
  },
  M: {
    points: [
      [0.6, 5.6],
      [0.6, 0.4],
      [2, 2.8],
      [3.4, 0.4],
      [3.4, 5.6],
    ],
    links: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
    ],
  },
  P: {
    points: [
      [0.7, 5.6],
      [0.7, 0.4],
      [3.3, 0.4],
      [3.3, 2.8],
      [0.7, 2.8],
    ],
    links: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
    ],
  },
  O: {
    points: [
      [0.9, 0.5],
      [3.1, 0.5],
      [3.1, 5.5],
      [0.9, 5.5],
    ],
    links: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
    ],
  },
  I: {
    points: [
      [2, 0.4],
      [2, 5.6],
    ],
    links: [[0, 1]],
  },
  U: {
    points: [
      [0.7, 0.4],
      [0.7, 5.4],
      [3.3, 5.4],
      [3.3, 0.4],
    ],
    links: [
      [0, 1],
      [1, 2],
      [2, 3],
    ],
  },
};

const LETTER_COLS = 4;
const LETTER_GAP = 1;
const WORD_ROWS = 6;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Word stroke points in reading order, centred on the stage. */
function buildWord(): {
  points: WordPoint[];
  links: WordLink[];
  cols: number;
} {
  const letters = BOOT_WORD.split("");
  const cols = letters.length * LETTER_COLS + (letters.length - 1) * LETTER_GAP;
  const points: WordPoint[] = [];
  const links: WordLink[] = [];
  letters.forEach((letter, letterIndex) => {
    const glyph = GLYPHS[letter.toUpperCase()];
    const originX = letterIndex * (LETTER_COLS + LETTER_GAP);
    const start = points.length;
    glyph.points.forEach(([lx, ly]) => {
      const gx = originX + lx;
      points.push({
        index: points.length,
        gx: round2(gx),
        gy: ly,
        letter: letterIndex,
        x: round2(BOOT_STAGE.cx + (gx - (cols - 1) / 2) * BOOT_STAGE.wordCell),
        y: round2(
          BOOT_STAGE.cy + (ly - (WORD_ROWS - 1) / 2) * BOOT_STAGE.wordCell,
        ),
      });
    });
    glyph.links.forEach(([la, lb]) => {
      const a = points[start + la];
      const b = points[start + lb];
      links.push({
        a: a.index,
        b: b.index,
        length: round2(Math.hypot(b.x - a.x, b.y - a.y)),
        midX: round2((a.x + b.x) / 2),
      });
    });
  });
  return { points, links, cols };
}

/** Elliptical ring position for a wave. */
function ringPos(wave: WebWave, angle: number): { x: number; y: number } {
  const radii: Record<WebWave, [number, number]> = {
    0: [0, 0],
    1: [95, 68],
    2: [175, 126],
    3: [253, 181],
  };
  const [rx, ry] = radii[wave];
  return {
    x: round2(BOOT_STAGE.cx + Math.cos(angle) * rx),
    y: round2(BOOT_STAGE.cy + Math.sin(angle) * ry),
  };
}

/**
 * The web: centre orb, ring of 7, two children per ring orb, then a
 * third wave of 22. 44 orbs in total, which keeps drawing cheap.
 */
function buildWebNodes(): WebNode[] {
  const nodes: WebNode[] = [
    {
      id: 0,
      wave: 0,
      waveIndex: 0,
      parent: -1,
      x: BOOT_STAGE.cx,
      y: BOOT_STAGE.cy,
      falls: false,
      fallDx: 0,
      wordIndex: -1,
    },
  ];
  const push = (wave: WebWave, parent: number, angle: number): WebNode => {
    const pos = ringPos(wave, angle);
    const node: WebNode = {
      id: nodes.length,
      wave,
      waveIndex: nodes.filter((n) => n.wave === wave).length,
      parent,
      x: pos.x,
      y: pos.y,
      falls: false,
      fallDx: 0,
      wordIndex: -1,
    };
    nodes.push(node);
    return node;
  };

  const wave1Count = 7;
  const wave1: WebNode[] = [];
  for (let i = 0; i < wave1Count; i++) {
    wave1.push(push(1, 0, 0.3 + (i / wave1Count) * Math.PI * 2));
  }

  const angleOf = (node: WebNode) =>
    Math.atan2((node.y - BOOT_STAGE.cy) / 126, (node.x - BOOT_STAGE.cx) / 175);

  const wave2: WebNode[] = [];
  wave1.forEach((orb) => {
    const base = Math.atan2(
      (orb.y - BOOT_STAGE.cy) / 68,
      (orb.x - BOOT_STAGE.cx) / 95,
    );
    wave2.push(push(2, orb.id, base - 0.55));
    wave2.push(push(2, orb.id, base + 0.55));
  });

  // Third wave: 22 orbs. The first eight wave-2 orbs grow two, the
  // rest grow one, so the outer ring stays full but bounded.
  wave2.forEach((orb, index) => {
    const base = angleOf(orb);
    const count = index < 8 ? 2 : 1;
    if (count === 2) {
      push(3, orb.id, base - 0.38);
      push(3, orb.id, base + 0.38);
    } else {
      push(3, orb.id, base);
    }
  });
  return nodes;
}

/** Parent strings plus the first ring, which closes the web visually. */
function buildWebStrings(nodes: WebNode[]): WebString[] {
  const strings: WebString[] = [];
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const lengthOf = (a: WebNode, b: WebNode) =>
    round2(Math.hypot(b.x - a.x, b.y - a.y));

  nodes
    .filter((node) => node.parent >= 0)
    .forEach((node) => {
      const parent = byId.get(node.parent);
      if (!parent) return;
      strings.push({
        a: parent.id,
        b: node.id,
        wave: node.wave,
        length: lengthOf(parent, node),
        withFaller: node.falls || parent.falls,
        waveIndex: node.waveIndex,
      });
    });

  const ring1 = nodes.filter((node) => node.wave === 1);
  ring1.forEach((node, i) => {
    const next = ring1[(i + 1) % ring1.length];
    strings.push({
      a: node.id,
      b: next.id,
      wave: 1,
      length: lengthOf(node, next),
      withFaller: node.falls || next.falls,
      waveIndex: node.waveIndex,
    });
  });
  return strings;
}

/**
 * The full scene. Deterministic: the same input always builds the same
 * web, the same fallers, and the same resting places on the word.
 */
export function buildBootScene(): BootScene {
  const { points, links, cols } = buildWord();
  const nodes = buildWebNodes();

  // Step 4 drops a chosen group: three outer orbs spread around the web.
  const wave3 = nodes.filter((node) => node.wave === 3);
  const fallIds = [wave3[2], wave3[9], wave3[16]]
    .filter(Boolean)
    .map((node) => node.id);
  nodes.forEach((node) => {
    node.falls = fallIds.includes(node.id);
    if (node.falls) {
      node.fallDx = round2((node.x - BOOT_STAGE.cx) * 0.3);
    }
  });

  const survivorIds = nodes.filter((node) => !node.falls).map((n) => n.id);

  // One surviving orb per word point, in order, so the remaining orbs
  // themselves form the word.
  nodes
    .filter((node) => !node.falls)
    .forEach((node, i) => {
      const pick = Math.round(
        (i * (points.length - 1)) / Math.max(1, survivorIds.length - 1),
      );
      node.wordIndex = points[pick].index;
    });

  return {
    points,
    wordLinks: links,
    nodes,
    strings: buildWebStrings(nodes),
    wordCols: cols,
    wordRows: WORD_ROWS,
    fallIds,
    survivorIds,
  };
}
