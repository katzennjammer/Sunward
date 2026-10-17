/**
 * Sunward's drawings, built with the Pen (see pen.ts). Each returns the lines
 * plus its size and a short description. They replace the old paintings:
 * profile covers, the Share page, the About page.
 */
import { Pen, type PersonOpts } from "./pen";

export type Scene = { pen: Pen; width: number; height: number; label: string };

const memo = new Map<string, Scene>();
const once = (key: string, make: () => Scene) => {
  if (!memo.has(key)) memo.set(key, make());
  return memo.get(key)!;
};

/* ----------------------------------------------------------- profile covers */
const CW = 1600;
const CH = 420;

export const COVER_SCENES: Record<string, { title: string; make: () => Scene }> = {
  harvesters: {
    title: "The harvest",
    make: () => {
      const p = new Pen();
      p.ground(0, CW, 360, 6).sun(1320, 110, 40, 12);
      for (let x = 120; x < 1500; x += 70) if (x < 560 || x > 900) p.plant(x, 360, 0.9 + ((x / 70) % 3) * 0.15);
      p.person(640, 360, { s: 1.6, dir: 1, pose: "bend" });
      p.person(760, 360, { s: 1.6, dir: -1, holds: "hoe" });
      p.person(860, 360, { s: 1.6, dir: -1, arms: "one" });
      p.bird(420, 120).bird(470, 95, 6);
      return { pen: p, width: CW, height: CH, label: "Line drawing: people bringing in the harvest under the sun" };
    },
  },
  "starry-night": {
    title: "Starry night",
    make: () => {
      const p = new Pen();
      p.ground(0, CW, 370, 4).moon(1250, 110, 42);
      [[180, 90], [320, 160], [470, 70], [640, 140], [820, 80], [980, 170], [1100, 60], [1420, 180], [1520, 90]].forEach(([x, y], i) => p.star(x, y, 5 + (i % 3) * 2));
      p.tower(1380, 370, 230, 70, 4, 1.8);
      p.person(620, 370, { s: 1.6, dir: 1, arms: "one" });
      p.person(690, 370, { s: 1.4, dir: -1 });
      return { pen: p, width: CW, height: CH, label: "Line drawing: two people looking up at the stars, a tower in the distance" };
    },
  },
  icarus: {
    title: "Toward the sun",
    make: () => {
      const p = new Pen();
      p.sun(300, 120, 52, 14);
      for (let y = 300; y < 420; y += 28) p.waves(0, CW, y, 34, 6, 1.6, 0.8 - (y - 300) / 300);
      p.line("M1060 300 L1180 300 L1160 330 L1080 330 Z M1120 300 V220 L1170 290 Z");
      p.person(560, 230, { s: 1.4, dir: -1, arms: "out" });
      p.line("M540 200 Q505 170 470 185 M580 200 Q615 170 650 185", 1.8);
      return { pen: p, width: CW, height: CH, label: "Line drawing: someone with wings flying over the sea toward the sun" };
    },
  },
  babel: {
    title: "The tower",
    make: () => {
      const p = new Pen();
      p.ground(0, CW, 380, 8).sun(1180, 90, 32, 12);
      const ramps = p.tower(800, 378, 110, 210, 6);
      [[0, 0.3], [1, 0.6], [2, 0.35], [3, 0.7], [4, 0.45], [5, 0.55]].forEach(([r, t], i) => {
        const pt = Pen.onRamp(ramps[r], t);
        p.person(pt.x, pt.y, { s: 0.8 - r * 0.07, dir: 1, arms: i > 3 ? "one" : "down" });
      });
      p.person(420, 378, { s: 1.4, dir: 1 }).person(1180, 378, { s: 1.4, dir: -1, arms: "one" });
      return { pen: p, width: CW, height: CH, label: "Line drawing: people climbing a spiral tower toward the sun" };
    },
  },
  "herring-net": {
    title: "The fishing boat",
    make: () => {
      const p = new Pen();
      for (let y = 310; y < 420; y += 26) p.waves(0, CW, y, 30, 6, 1.6, 0.8);
      p.line("M560 300 Q800 340 1040 300 L1000 250 L600 250 Z", 2.4);
      p.person(700, 252, { s: 1.5, dir: 1, hat: "cap", arms: "out" });
      p.person(880, 252, { s: 1.5, dir: -1, hat: "cap", holds: "rod" });
      p.line("M720 230 Q760 300 820 330 M740 230 Q790 290 850 320", 1.4, 0.7, "2 6");
      p.bird(300, 120).bird(350, 100, 6).sun(1350, 110, 34, 10);
      return { pen: p, width: CW, height: CH, label: "Line drawing: two fishermen hauling a net from a small boat" };
    },
  },
  sower: {
    title: "Sowing",
    make: () => {
      const p = new Pen();
      p.hill(0, 900, 380, 140, 2, 0.7).hill(700, CW, 380, 110, 2, 0.7).ground(0, CW, 380, 3);
      p.person(780, 360, { s: 1.7, dir: 1, pose: "walk", hat: "brim", arms: "out" });
      for (let i = 0; i < 14; i++) p.dot(830 + (i % 7) * 18, 300 + Math.floor(i / 7) * 22 + (i % 3) * 6, 2.2);
      p.bird(1000, 130).bird(1050, 110, 6).bird(1100, 140, 7);
      return { pen: p, width: CW, height: CH, label: "Line drawing: a farmer walking the hills, scattering seeds" };
    },
  },
  gleaners: {
    title: "Gathering",
    make: () => {
      const p = new Pen();
      p.ground(0, CW, 370, 4);
      [600, 760, 920].forEach((x, i) => p.person(x, 370, { s: 1.6, dir: i === 1 ? -1 : 1, pose: "bend", hat: i === 2 ? "bun" : "none" }));
      for (let x = 100; x < 1500; x += 60) if (x < 520 || x > 1000) p.plant(x, 370, 0.7);
      p.sun(1360, 100, 30, 10);
      return { pen: p, width: CW, height: CH, label: "Line drawing: three people gathering in a field" };
    },
  },
  astronomer: {
    title: "Stargazer",
    make: () => {
      const p = new Pen();
      p.ground(0, CW, 370, 3).moon(1240, 100, 36);
      [[200, 80], [380, 150], [560, 60], [1000, 70], [1080, 160], [1460, 120]].forEach(([x, y]) => p.star(x, y, 6));
      p.person(760, 370, { s: 1.7, dir: 1, glasses: true });
      p.line("M800 300 L900 240 M880 252 L912 232 M840 280 L830 370 M850 276 L880 370", 2.2);
      return { pen: p, width: CW, height: CH, label: "Line drawing: someone looking at the stars through a telescope" };
    },
  },
  geographer: {
    title: "The globe",
    make: () => {
      const p = new Pen();
      p.ground(0, CW, 370, 2);
      p.circle(900, 260, 70).line("M830 260 H970 M900 190 Q860 260 900 330 Q940 260 900 190 M845 225 H955 M845 295 H955 M900 330 V370 M860 370 H940", 1.8);
      p.person(740, 370, { s: 1.7, dir: 1, glasses: true, arms: "one" });
      p.line("M1060 370 h120 M1062 352 h116 M1066 334 h108 M1060 370 v-18 M1180 370 v-18 M1062 352 v-18 M1178 352 v-18 M1066 334 v-16 M1174 334 v-16 M1066 318 h108", 1.8);
      return { pen: p, width: CW, height: CH, label: "Line drawing: someone with a globe and a pile of books" };
    },
  },
  philosopher: {
    title: "Reading",
    make: () => {
      const p = new Pen();
      p.ground(0, CW, 370, 2);
      p.line("M1040 370 Q1100 300 1040 230 Q980 160 1040 90 M1080 370 Q1140 300 1080 230 Q1020 160 1080 90", 1.8, 0.8);
      for (let y = 110; y < 370; y += 24) p.line(`M${1040 + 20 * Math.sin(y / 40)} ${y} h40`, 1.4, 0.6);
      p.line("M760 60 V150 M740 150 h40 l-8 18 h-24 Z", 1.8);
      p.person(760, 370, { s: 1.7, dir: 1, holds: "book" });
      return { pen: p, width: CW, height: CH, label: "Line drawing: someone reading under a lamp by a spiral staircase" };
    },
  },
  sun: {
    title: "Sunrise",
    make: () => {
      const p = new Pen();
      p.sun(800, 250, 70, 16).hill(0, 760, 380, 120, 2.2).hill(840, CW, 380, 120, 2.2).ground(0, CW, 380, 1);
      p.person(360, 330, { s: 1.4, dir: 1, arms: "both" }).person(1240, 330, { s: 1.4, dir: -1, arms: "both" });
      return { pen: p, width: CW, height: CH, label: "Line drawing: the sun rising between two hills, people cheering" };
    },
  },
};

export function coverScene(key: string): Scene {
  const c = COVER_SCENES[key] ?? COVER_SCENES.babel;
  return once(`cover:${key}`, c.make);
}

/* ----------------------------------------------------------------- share page */
export const shareScene = () =>
  once("share", () => {
    const p = new Pen();
    const W = 600;
    const H = 800;
    p.sun(440, 96, 40, 14);
    const ramps = p.tower(430, 676, 300, 116, 5, 2, false);
    [[1, 0.5], [2, 0.3], [3, 0.6], [4, 0.5]].forEach(([r, t], i) => {
      const pt = Pen.onRamp(ramps[r], t);
      p.person(pt.x, pt.y, { s: 0.85 - r * 0.07, dir: 1, arms: i === 3 ? "one" : "down" });
    });
    p.line("M0 690 Q300 650 600 690");
    // Footsteps along the ground from the walker to the tower door.
    p.line("M182 684 Q300 694 404 686", 1.8, 0.6, "2 9");
    p.person(150, 675, { s: 1.6, dir: 1, pose: "walk" });
    p.bubble(60, 520, [70, 54, 38], 70);
    return { pen: p, width: W, height: H, label: "Line drawing: someone with something to say walking toward the tower and the sun" };
  });

export const thanksScene = () =>
  once("thanks", () => {
    const p = new Pen();
    p.sun(200, 120, 44, 14);
    p.line("M40 330 Q200 300 360 330");
    p.person(200, 318, { s: 2, dir: 0, arms: "both" });
    p.bubble(40, 190, [40, 28], 30);
    p.bubble(282, 200, [36, 24], 20);
    return { pen: p, width: 400, height: 400, label: "Line drawing: someone cheering under the sun" };
  });

/* ----------------------------------------------------------------- about page */
export const babelScene = () =>
  once("babel", () => {
    const p = new Pen();
    const W = 1000;
    const H = 800;
    const ramps = p.tower(500, 700, 190, 230, 6);
    [[0, 0.4], [1, 0.7], [2, 0.3], [3, 0.6], [4, 0.4]].forEach(([r, t]) => {
      const pt = Pen.onRamp(ramps[r], t);
      p.person(pt.x, pt.y, { s: 0.85 - r * 0.08, dir: 1 });
    });
    p.ground(0, W, 712, 10);
    p.person(150, 712, { s: 1.7, dir: 1 }).person(860, 712, { s: 1.7, dir: -1 });
    p.bubble(60, 520, [60, 44], 90, { squiggle: true });
    p.bubble(800, 510, [58, 40], 50, { squiggle: true });
    p.sun(840, 120, 40, 12);
    return { pen: p, width: W, height: H, label: "Line drawing: people building a tower, speaking in words the others can't read" };
  });

export const icarusScene = () =>
  once("icarus", () => {
    const p = new Pen();
    const W = 1000;
    const H = 800;
    p.sun(640, 220, 90, 16);
    for (let y = 560; y < 800; y += 34) p.waves(0, W, y, 40, 8, 1.8, 0.85);
    p.person(420, 420, { s: 2, dir: 1, arms: "out" });
    p.line("M394 372 Q340 320 290 345 M446 372 Q500 320 550 345", 2);
    p.line("M120 540 L300 540 L270 580 L150 580 Z M210 540 V430 L280 520 Z");
    p.person(180, 540, { s: 1.1, dir: 1, arms: "one" });
    return { pen: p, width: W, height: H, label: "Line drawing: Icarus flying toward the sun over the sea, a boat below" };
  });

/** Big sun with long rays, for the dark "how it works" panel. */
export const bigSunScene = () =>
  once("bigsun", () => {
    const p = new Pen();
    p.sun(800, 760, 260, 28, 2.4);
    return { pen: p, width: 1600, height: 900, label: "" };
  });

/* --------------------------------------------------------- who shares (about) */
export const PORTRAITS: Record<string, () => Scene> = {
  Student: () => portrait("Student", { holds: "book" }),
  Grandmother: () => portrait("Grandmother", { hat: "bun", glasses: true }),
  Farmer: () => portrait("Farmer", { hat: "brim", holds: "hoe" }),
  Fisherman: () => portrait("Fisherman", { hat: "cap", holds: "rod" }),
  Professor: () => portrait("Professor", { glasses: true, arms: "one" }),
};

function portrait(label: string, o: Parameters<Pen["person"]>[2]) {
  return once(`portrait:${label}`, () => {
    const p = new Pen();
    p.person(100, 182, { s: 3, dir: 1, ...o });
    return { pen: p, width: 200, height: 200, label: `Line drawing: ${label.toLowerCase()}` };
  });
}

/** About page, "a professor isn't more, a fisherman isn't less": the two people, tall. */
export const fishermanScene = () =>
  once("fisherman", () => {
    const p = new Pen();
    for (let y = 470; y < 600; y += 30) p.waves(0, 400, y, 36, 7, 1.8, 0.85);
    p.line("M60 450 Q200 480 340 450 L310 410 L90 410 Z", 2.4);
    p.person(170, 410, { s: 2.6, dir: 1, hat: "cap", holds: "rod" });
    p.bird(80, 120, 10).bird(130, 100, 8);
    return { pen: p, width: 400, height: 600, label: "Line drawing: a fisherman on his boat" };
  });

export const professorScene = () =>
  once("professor", () => {
    const p = new Pen();
    p.line("M30 520 H370");
    p.circle(270, 380, 52).line("M218 380 H322 M270 328 Q240 380 270 432 Q300 380 270 328 M270 432 V520 M236 520 H304", 1.8);
    p.person(140, 520, { s: 2.6, dir: 1, glasses: true, arms: "one" });
    p.star(80, 110, 7).star(310, 150, 6).star(220, 80, 5);
    return { pen: p, width: 400, height: 600, label: "Line drawing: a professor pointing at a globe" };
  });

/** A small sun on its own (signed-in home). */
export const sunScene = () =>
  once("sun", () => {
    const p = new Pen();
    p.sun(50, 50, 18, 12, 2.4);
    return { pen: p, width: 100, height: 100, label: "" };
  });

/* ------------------------------------------------- small pictures elsewhere */
/** Page not found: someone at a signpost, not sure which way. */
export const lostScene = () =>
  once("lost", () => {
    const p = new Pen();
    p.ground(0, 400, 300, 4);
    p.line("M262 302 V140");
    p.line("M262 152 H332 L348 166 L332 180 H262 Z M262 196 H192 L176 210 L192 224 H262 Z", 2);
    p.person(130, 298, { s: 2, dir: 1, arms: "one" });
    p.ask(150, 158, 1.6);
    p.sun(60, 64, 16, 12);
    return { pen: p, width: 400, height: 320, label: "Line drawing: someone at a signpost, not sure which way to go" };
  });

/** Nothing found: someone looking through a spyglass at the tower far away. */
export const lookScene = () =>
  once("look", () => {
    const p = new Pen();
    p.ground(0, 500, 262, 4);
    p.person(120, 260, { s: 2, dir: 1 });
    p.line("M134 172 L178 162 L180 173 L136 181 Z M136 210 L150 180", 2);
    p.tower(410, 256, 160, 40, 4, 1.8);
    p.sun(452, 62, 16, 12);
    p.bird(300, 90, 7).bird(330, 74, 5);
    return { pen: p, width: 500, height: 280, label: "Line drawing: someone looking for something through a spyglass" };
  });

/** No chats yet: two people, one bubble still empty. */
export const chatsScene = () =>
  once("chats", () => {
    const p = new Pen();
    p.ground(20, 380, 244, 3);
    p.person(120, 242, { s: 1.8, dir: 1 });
    p.person(280, 242, { s: 1.8, dir: -1, hat: "bun" });
    p.bubble(118, 52, [44, 30], 22);
    p.line("M220 96 H286 Q296 96 296 106 V122 Q296 132 286 132 H262 L256 142 L252 132 H220 Q210 132 210 122 V106 Q210 96 220 96 Z", 1.8, 1, "4 6");
    return { pen: p, width: 400, height: 260, label: "Line drawing: two people starting a chat" };
  });

/* --------------------------------------------------------------- landing page */
/**
 * The landing page: the spiral tower everyone builds together, people
 * climbing it toward the sun (drawn separately, above the question box), and
 * a crowd around its foot, each saying what they know: plain words, other
 * languages, a question, a drawing.
 */
export const heroScene = () =>
  once("hero", () => {
    const p = new Pen();
    const W = 1200;
    const H = 600;
    const G = 560;
    p.ground(0, W, G, 10);
    // The tower, with people walking up the ramps; the one at the top reaches for the sun.
    const ramps = p.tower(600, G - 6, 190, 170, 6, 2.2);
    ([
      [0, 0.25, 1, "down"],
      [0, 0.7, 1, "down"],
      [1, 0.45, 1, "down"],
      [2, 0.2, 1, "down"],
      [2, 0.75, 1, "down"],
      [3, 0.5, 1, "down"],
      [4, 0.35, 1, "down"],
    ] as const).forEach(([r, t, dir, arms], i) => {
      const pt = Pen.onRamp(ramps[r], t);
      p.person(pt.x, pt.y, { s: 1.02 - r * 0.09, dir, arms, holds: i === 2 ? "book" : "none", hat: i === 4 ? "cap" : "none" });
    });
    p.person(Pen.onRamp(ramps[5], 0.5).x, Pen.onRamp(ramps[5], 0.5).y, { s: 0.55, dir: 1 });
    // Someone on the turret, waving at the sun.
    p.person(ramps.top.x, ramps.top.y, { s: 0.5, dir: 0, arms: "both" });

    // The crowd at the foot: everyone facing the tower, a few speaking.
    const ground = (x: number) => G - 20 * (1 - Math.pow((x - W / 2) / (W / 2), 2)) + 1;
    const crowd: [number, 1 | -1, PersonOpts][] = [
      [70, 1, { hat: "brim", holds: "hoe" }],
      [150, 1, { glasses: true }],
      [235, 1, { hat: "bun", arms: "one" }],
      [320, 1, { holds: "book" }],
      [880, -1, { hat: "cap" }],
      [965, -1, { glasses: true, hat: "bun" }],
      [1050, -1, { arms: "one" }],
      [1130, -1, { hat: "brim" }],
    ];
    crowd.forEach(([x, dir, o], i) => p.person(x, ground(x), { s: i % 3 === 1 ? 1.75 : 1.6, dir, ...o }));
    // Their viewpoints: words, words in other languages, a question, a little sun.
    p.bubble(96, 360, [58, 40, 26], 50);
    p.bubble(232, 392, [44, 30], 26, { squiggle: true });
    p.bubble(866, 372, [50, 34], 30, { squiggle: true });
    const q = p.bubble(1000, 340, [30, 30], 40, { blank: true });
    p.ask(q.cx, 357, 0.75);
    const s = p.bubble(1100, 400, [34, 34], 28, { blank: true });
    p.sun(s.cx, 416, 5, 8, 1.4);

    // Air: clouds, birds, a kite flown from the crowd, and a few plants.
    p.cloud(150, 120, 1.3).cloud(1060, 90, 1).cloud(330, 250, 0.8);
    p.bird(250, 170, 10).bird(300, 145, 7).bird(420, 110, 6).bird(900, 190, 9).bird(945, 165, 6).bird(780, 70, 7);
    // The kite's string ends in the raised hand of the person at x = 1050 (arms: "one", facing left).
    p.kite(1140, 200, 1050 - 15 * 1.6, ground(1050) - 45 * 1.6, 1.1);
    [30, 385, 815, 1185].forEach((x, i) => p.plant(x, ground(x), 0.7 + (i % 2) * 0.25));
    return { pen: p, width: W, height: H, label: "Line drawing: people climbing a spiral tower toward the sun, and a crowd at its foot, each with a viewpoint" };
  });

/** The landing page sun: a ring and long and short rays (the rays turn slowly, see HeroArt). */
export const heroSunRays = (cx: number, cy: number, r: number, n = 16) => {
  const out: string[] = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 - Math.PI / 2;
    const r1 = r * 1.32;
    const r2 = r * (k % 2 ? 1.62 : 2);
    const c = (v: number) => Math.round(v * 10) / 10;
    out.push(`M${c(cx + Math.cos(a) * r1)} ${c(cy + Math.sin(a) * r1)} L${c(cx + Math.cos(a) * r2)} ${c(cy + Math.sin(a) * r2)}`);
  }
  return out;
};

/* ------------------------------------------------------------ topics index */
/** The All topics page: someone reading the index beside the tower. */
export const indexScene = () =>
  once("index", () => {
    const p = new Pen();
    p.ground(0, 360, 210, 4);
    p.person(110, 208, { s: 2.2, dir: 1, glasses: true, holds: "book" });
    p.tower(270, 206, 70, 48, 4, 1.8);
    p.sun(60, 50, 14, 12);
    p.bird(170, 70, 7).bird(195, 56, 5);
    return { pen: p, width: 360, height: 220, label: "Line drawing: someone reading beside the tower" };
  });

/** Each category's little picture; a category without one gets the tower and the sun. */
export function categoryScene(name: string): Scene {
  return once(`cat:${name.toLowerCase()}`, () => {
    const p = new Pen();
    const G = 128;
    p.line(`M10 ${G} H190`, 1.8);
    switch (name.toLowerCase()) {
      case "health":
        p.person(78, G, { s: 1.6, dir: 1, pose: "walk", arms: "out" });
        p.line("M28 84 H48 M22 96 H44 M30 108 H46", 1.6);
        p.heart(148, 62, 1.4);
        p.line("M118 40 l-6 -6 M178 40 l6 -6 M148 28 v-8", 1.6);
        break;
      case "learning":
        p.person(66, G, { s: 1.6, dir: 1, glasses: true, holds: "book" });
        p.line(`M114 ${G} H184 V${G - 12} H114 Z M120 ${G - 12} H178 V${G - 24} H120 Z M110 ${G - 24} H174 V${G - 36} H110 Z`, 1.8);
        p.line(`M126 ${G - 6} H150 M128 ${G - 18} H160 M118 ${G - 30} H142`, 1.3);
        p.star(150, 44, 6).star(176, 62, 4);
        break;
      case "money": {
        p.person(60, G, { s: 1.6, dir: 1, arms: "one" });
        const top = 76;
        p.line(`M118 ${top} V${G - 4} M162 ${top} V${G - 4}`, 1.8);
        p.line(`M118 ${top} A22 6 0 1 0 162 ${top} A22 6 0 1 0 118 ${top}`, 1.8);
        for (let y = top + 10; y <= G - 4; y += 10) p.line(`M118 ${y} A22 6 0 0 0 162 ${y}`, 1.5);
        p.line(`M172 ${G - 4} A12 4 0 1 0 196 ${G - 4} A12 4 0 1 0 172 ${G - 4}`, 1.5);
        break;
      }
      case "life":
        p.person(72, G, { s: 1.6, dir: 1 });
        p.person(128, G, { s: 1.6, dir: -1, hat: "bun" });
        p.heart(100, 40, 0.9);
        p.line("M86 64 Q100 52 114 64", 1.4, 1, "2 5");
        break;
      case "garden":
        p.person(56, G, { s: 1.6, dir: 1, hat: "brim", holds: "hoe" });
        p.plant(118, G, 1.2).plant(146, G, 1.5).plant(174, G, 1.1);
        p.sun(168, 34, 10, 10);
        break;
      default:
        p.tower(100, G - 2, 46, 44, 4, 1.8, false);
        p.sun(162, 34, 10, 10);
        p.person(40, G, { s: 1.4, dir: 1 });
    }
    return { pen: p, width: 200, height: 140, label: "" };
  });
}

/* ------------------------------------------------------------------- search */
/** A globe with a magnifying glass: the web, looked into (the AI overview card). */
export const webScene = () =>
  once("web", () => {
    const p = new Pen();
    p.circle(30, 30, 20);
    p.line("M30 10 A9 20 0 1 0 30 50 A9 20 0 1 0 30 10 M10 30 H50 M13 21 H47 M13 39 H47", 1.6);
    p.circle(50, 48, 10, 2.2);
    p.line("M57.5 55.5 L67 65", 3);
    return { pen: p, width: 72, height: 72, label: "" };
  });

/** "What other sources say": a stack of books, a globe on its stand, and a reader between them. */
export const sourcesScene = () =>
  once("sources", () => {
    const p = new Pen();
    const G = 112;
    p.line(`M6 ${G} H214`, 1.8);
    p.line(`M14 ${G} H84 V${G - 12} H14 Z M20 ${G - 12} H78 V${G - 24} H20 Z M10 ${G - 24} H74 V${G - 36} H10 Z M24 ${G - 36} H70 V${G - 46} H24 Z`, 1.8);
    p.line(`M30 ${G - 6} H56 M28 ${G - 18} H60 M20 ${G - 30} H44`, 1.3);
    p.person(118, G, { s: 1.5, dir: 1, glasses: true, holds: "book" });
    p.circle(182, 58, 20);
    p.line("M182 38 A9 20 0 1 0 182 78 A9 20 0 1 0 182 38 M162 58 H202", 1.5);
    p.line(`M160 46 A26 26 0 0 0 194 84 M182 80 V${G} M168 ${G} H196`, 1.8);
    return { pen: p, width: 220, height: 120, label: "" };
  });
