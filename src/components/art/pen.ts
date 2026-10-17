/**
 * A tiny pen for Sunward's drawings: plain ink lines of one even weight,
 * little round-headed people with dot eyes, speech bubbles, the sun and the
 * tower (the client's sketch: "simple lines, minimalist style", in the spirit
 * of Noritake, Jean Jullien and Yu Nagaba). Every drawing is SVG paths, so it
 * stays sharp at any size and takes the text colour (light and dark mode).
 */

export type Stroke = { d: string; w?: number; o?: number; dash?: string };
export type Dot = { x: number; y: number; r: number };

export type PersonOpts = {
  /** Size: 1 is about 50 units tall. */
  s?: number;
  /** Which way they look: 1 right, -1 left, 0 straight on. */
  dir?: 1 | -1 | 0;
  /** Arm up: "one" reaches, "both" cheers. */
  arms?: "down" | "one" | "both" | "out";
  hat?: "cap" | "brim" | "bun" | "none";
  glasses?: boolean;
  /** Something in hand. */
  holds?: "book" | "rod" | "hoe" | "none";
  /** Sitting or bending instead of standing. */
  pose?: "stand" | "bend" | "walk";
};

const f = (n: number) => Math.round(n * 10) / 10;

export class Pen {
  strokes: Stroke[] = [];
  dots: Dot[] = [];

  line(d: string, w?: number, o?: number, dash?: string) {
    this.strokes.push({ d, w, o, dash });
    return this;
  }

  circle(cx: number, cy: number, r: number, w?: number, o?: number) {
    return this.line(`M${f(cx + r)} ${f(cy)} a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0 a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0`, w, o);
  }

  dot(x: number, y: number, r: number) {
    this.dots.push({ x: f(x), y: f(y), r: f(r) });
    return this;
  }

  /** Gently curved ground from x0 to x1, bulging up by `rise`. */
  ground(x0: number, x1: number, y: number, rise = 20, w?: number, o?: number) {
    return this.line(`M${x0} ${y} Q${(x0 + x1) / 2} ${y - rise * 2} ${x1} ${y}`, w, o);
  }

  /** The sun: a circle with alternating long and short rays. */
  sun(cx: number, cy: number, r: number, rays = 12, w?: number) {
    this.circle(cx, cy, r, w);
    for (let k = 0; k < rays; k++) {
      const a = (k / rays) * Math.PI * 2 - Math.PI / 2;
      const r1 = r * 1.3;
      const r2 = r * (k % 2 ? 1.65 : 1.95);
      this.line(`M${f(cx + Math.cos(a) * r1)} ${f(cy + Math.sin(a) * r1)} L${f(cx + Math.cos(a) * r2)} ${f(cy + Math.sin(a) * r2)}`, w);
    }
    return this;
  }

  /** A crescent moon. */
  moon(cx: number, cy: number, r: number) {
    return this.line(`M${f(cx + r * 0.3)} ${f(cy - r)} A${r} ${r} 0 1 0 ${f(cx + r * 0.3)} ${f(cy + r)} A${f(r * 0.78)} ${f(r * 0.78)} 0 1 1 ${f(cx + r * 0.3)} ${f(cy - r)} Z`);
  }

  /** A small four-point star. */
  star(x: number, y: number, s = 6) {
    return this.line(`M${x} ${y - s} V${y + s} M${x - s} ${y} H${x + s}`, 1.6);
  }

  /** A hand-drawn question mark centred near (x, y); `s` 1 is about 20 units tall. */
  ask(x: number, y: number, s = 1) {
    this.line(`M${f(x - 5 * s)} ${f(y - 6 * s)} Q${f(x - 5 * s)} ${f(y - 12 * s)} ${f(x)} ${f(y - 12 * s)} Q${f(x + 5 * s)} ${f(y - 12 * s)} ${f(x + 5 * s)} ${f(y - 6 * s)} Q${f(x + 5 * s)} ${f(y - 2 * s)} ${f(x)} ${f(y)} V${f(y + 3 * s)}`);
    return this.dot(x, y + 8 * s, 1.3 * s);
  }

  /** A bird: two arcs. */
  bird(x: number, y: number, s = 8) {
    return this.line(`M${x - s} ${y} Q${x - s / 2} ${y - s * 0.7} ${x} ${y} Q${x + s / 2} ${y - s * 0.7} ${x + s} ${y}`, 1.8);
  }

  /** A row of small waves. */
  waves(x0: number, x1: number, y: number, step = 26, h = 6, w?: number, o?: number) {
    let d = `M${x0} ${y}`;
    for (let x = x0; x < x1; x += step) d += ` q${step / 4} ${-h} ${step / 2} 0 t${step / 2} 0`;
    return this.line(d, w, o);
  }

  /** A sprout with a few leaves. */
  plant(x: number, y: number, s = 1) {
    return this.line(
      `M${x} ${y} V${y - 26 * s} M${x} ${y - 10 * s} q${-10 * s} ${-2 * s} ${-12 * s} ${-12 * s} q${10 * s} 0 ${12 * s} ${12 * s} M${x} ${y - 18 * s} q${10 * s} ${-2 * s} ${12 * s} ${-12 * s} q${-10 * s} 0 ${-12 * s} ${12 * s}`,
      1.8,
    );
  }

  /** A little hill outline. */
  hill(x0: number, x1: number, y: number, h: number, w?: number, o?: number) {
    return this.line(`M${x0} ${y} C${x0 + (x1 - x0) * 0.25} ${y - h} ${x0 + (x1 - x0) * 0.75} ${y - h} ${x1} ${y}`, w, o);
  }

  /**
   * A speech bubble: rounded box with a tail toward its speaker, holding a
   * few short lines of "words" (or squiggles, for other languages).
   */
  bubble(x: number, y: number, words: number[], tail: number, opts: { squiggle?: boolean; blank?: boolean; w?: number } = {}) {
    const bw = Math.max(...words) + 22;
    const h = 14 + words.length * 9;
    const r = 10;
    const t = Math.max(r + 4, Math.min(bw - r - 12, tail));
    this.line(
      `M${x + r} ${y} H${x + bw - r} Q${x + bw} ${y} ${x + bw} ${y + r} V${y + h - r} Q${x + bw} ${y + h} ${x + bw - r} ${y + h} H${x + t + 10} L${x + t} ${y + h + 11} L${x + t - 2} ${y + h} H${x + r} Q${x} ${y + h} ${x} ${y + h - r} V${y + r} Q${x} ${y} ${x + r} ${y} Z`,
      opts.w ?? 1.8,
    );
    if (!opts.blank) words.forEach((len, i) => {
      const yy = y + 12 + i * 9;
      if (opts.squiggle) {
        let d = `M${x + 11} ${yy}`;
        for (let k = 0; k < len; k += 8) d += ` q2 -3 4 0 t4 0`;
        this.line(d, 1.4);
      } else this.line(`M${x + 11} ${yy} H${x + 11 + len}`, 1.6);
    });
    return { w: bw, h, cx: x + bw / 2 };
  }

  /**
   * A person whose feet stand at (x, y): round head with dot eyes, a simple
   * tunic and two legs, plus hats, glasses or something in hand.
   */
  person(x: number, y: number, o: PersonOpts = {}) {
    const s = o.s ?? 1;
    const dir = o.dir ?? 1;
    const bend = o.pose === "bend";
    const hx = x + (bend ? 12 * dir * s : 0);
    const hy = y - (bend ? 30 : 40) * s;
    const w = Math.max(1.4, 2.2 * Math.min(1, s * 1.1));
    this.circle(hx, hy, 7.5 * s, w);
    // Eyes (two dots looking the way they face).
    if (dir === 0) {
      this.dot(hx - 2.6 * s, hy - 0.4 * s, 1.15 * s).dot(hx + 2.6 * s, hy - 0.4 * s, 1.15 * s);
    } else {
      const ex = hx + 3 * dir * s;
      this.dot(ex - 2.2 * s, hy - 0.5 * s, 1.15 * s).dot(ex + 2.2 * s, hy - 0.5 * s, 1.15 * s);
    }
    if (o.glasses) {
      const gx = hx + (dir ? 3 * dir * s : 0);
      const gr = 2.6 * s;
      this.circle(gx - 2.6 * s, hy - 0.5 * s, gr, 1.2).circle(gx + 2.6 * s, hy - 0.5 * s, gr, 1.2);
    }
    // Hats.
    if (o.hat === "cap") this.line(`M${hx - 7.5 * s} ${hy - 2 * s} Q${hx} ${hy - 13 * s} ${hx + 7.5 * s} ${hy - 2 * s} L${hx + (7.5 + 6 * dir) * s} ${hy - 1.5 * s}`, w);
    if (o.hat === "brim") this.line(`M${hx - 13 * s} ${hy - 4 * s} H${hx + 13 * s} M${hx - 7 * s} ${hy - 4 * s} Q${hx} ${hy - 15 * s} ${hx + 7 * s} ${hy - 4 * s}`, w);
    if (o.hat === "bun") this.circle(hx - 4 * dir * s, hy - 9 * s, 3.5 * s, w);
    if (bend) {
      // Bent over: back curves forward, arms reach to the ground.
      this.line(`M${x - 6 * s} ${y - 12 * s} Q${x - 4 * s} ${y - 28 * s} ${hx - 4 * dir * s} ${hy + 7 * s} M${x + 6 * s} ${y - 12 * s} Q${x + 2 * s} ${y - 20 * s} ${hx + 2 * dir * s} ${hy + 8 * s}`, w);
      this.line(`M${x - 3.5 * s} ${y - 12 * s} V${y} M${x + 3.5 * s} ${y - 12 * s} V${y}`, w);
      this.line(`M${hx} ${hy + 8 * s} L${hx + 6 * dir * s} ${y - 2 * s}`, w);
      return this;
    }
    // Tunic.
    this.line(`M${x - 8 * s} ${y - 12 * s} L${x - 8 * s} ${y - 22 * s} Q${x - 8 * s} ${y - 31 * s} ${x} ${y - 31 * s} Q${x + 8 * s} ${y - 31 * s} ${x + 8 * s} ${y - 22 * s} L${x + 8 * s} ${y - 12 * s} Z`, w);
    // Legs (walking: a stride).
    if (o.pose === "walk") this.line(`M${x - 3 * s} ${y - 12 * s} L${x - 7 * s} ${y} M${x + 3 * s} ${y - 12 * s} L${x + 7 * s} ${y}`, w);
    else this.line(`M${x - 3.5 * s} ${y - 12 * s} V${y} M${x + 3.5 * s} ${y - 12 * s} V${y}`, w);
    // Arms.
    const arms = o.arms ?? "down";
    if (arms === "one") this.line(`M${x + 7 * (dir || 1) * s} ${y - 25 * s} L${x + 15 * (dir || 1) * s} ${y - 45 * s}`, w);
    if (arms === "both") this.line(`M${x - 7 * s} ${y - 25 * s} L${x - 15 * s} ${y - 44 * s} M${x + 7 * s} ${y - 25 * s} L${x + 15 * s} ${y - 44 * s}`, w);
    if (arms === "out") this.line(`M${x - 8 * s} ${y - 24 * s} L${x - 20 * s} ${y - 20 * s} M${x + 8 * s} ${y - 24 * s} L${x + 20 * s} ${y - 20 * s}`, w);
    // Things in hand.
    const hand = x + 12 * (dir || 1) * s;
    if (o.holds === "book") this.line(`M${hand - 6 * s} ${y - 22 * s} l${6 * s} ${2 * s} l${6 * s} ${-2 * s} v${-9 * s} l${-6 * s} ${2 * s} l${-6 * s} ${-2 * s} Z M${hand} ${y - 20 * s} v${-9 * s}`, Math.max(1.2, w * 0.8));
    if (o.holds === "rod") this.line(`M${hand} ${y - 18 * s} L${hand + 34 * (dir || 1) * s} ${y - 62 * s} Q${hand + 44 * (dir || 1) * s} ${y - 40 * s} ${hand + 42 * (dir || 1) * s} ${y - 8 * s}`, Math.max(1.2, w * 0.8));
    if (o.holds === "hoe") this.line(`M${hand} ${y - 36 * s} L${hand + 6 * (dir || 1) * s} ${y} M${hand + 6 * (dir || 1) * s} ${y} l${-8 * (dir || 1) * s} ${2 * s}`, Math.max(1.2, w * 0.8));
    return this;
  }

  /**
   * A spiral tower: tiers stepping in, each with a ledge and a stretch of
   * ramp. Returns the ramps so people can be put on them.
   */
  tower(cx: number, baseY: number, topY: number, baseHalf: number, tiers = 5, w?: number, flag = true) {
    const h = (baseY - topY) / tiers;
    const step = (baseHalf - baseHalf * 0.28) / tiers;
    let wb = baseHalf;
    const ramps: { x1: number; y1: number; x2: number; y2: number }[] = [];
    for (let i = 0; i < tiers; i++) {
      const yb = baseY - i * h;
      const yt = yb - h + 3;
      const wt = wb - step * 0.35;
      this.line(`M${f(cx - wb)} ${f(yb)} L${f(cx - wt)} ${f(yt)} M${f(cx + wb)} ${f(yb)} L${f(cx + wt)} ${f(yt)}`, w);
      this.line(`M${f(cx - wt - 4)} ${f(yt)} A${f(wt + 4)} ${f(5 + wt * 0.05)} 0 0 0 ${f(cx + wt + 4)} ${f(yt)}`, w);
      if (i === 0) this.line(`M${f(cx - wb)} ${f(yb)} A${f(wb)} ${f(5 + wb * 0.05)} 0 0 0 ${f(cx + wb)} ${f(yb)}`, w);
      const x1 = cx - wb + 4;
      const y1 = yb - 4;
      const x2 = cx + wt - 4;
      const y2 = yt + h * 0.32;
      this.line(`M${f(x1)} ${f(y1)} Q${cx} ${f((y1 + y2) / 2 + h * 0.12)} ${f(x2)} ${f(y2)}`, w);
      ramps.push({ x1, y1, x2, y2 });
      // Two little arched windows: one above the ramp on the left, one below it on the right.
      if (h >= 24) {
        const mid = (wb + wt) / 2;
        const ww = Math.max(2.5, h * 0.07);
        const arch = (x: number, top: number, bottom: number) =>
          this.line(`M${f(x - ww)} ${f(bottom)} V${f(top + ww)} A${f(ww)} ${f(ww)} 0 0 1 ${f(x + ww)} ${f(top + ww)} V${f(bottom)} Z`, 1.6);
        arch(cx - mid * 0.76, yt + h * 0.2, yt + h * 0.46);
        if (i > 0) arch(cx + mid * 0.55, yb - h * 0.44, yb - h * 0.16);
      }
      wb = wt - step * 0.65;
    }
    // The top: the rim closed all round, a small turret with battlements and a window, and a flag (left off where the sun sits just above).
    const tw = wb + step * 0.65;
    const ry = 5 + tw * 0.05;
    const rim = topY + 3;
    this.line(`M${f(cx - tw - 4)} ${f(rim)} A${f(tw + 4)} ${f(ry)} 0 0 1 ${f(cx + tw + 4)} ${f(rim)}`, w);
    const tq = tw * 0.56;
    const tt = topY - h * 0.55;
    const hm = h * 0.16;
    this.line(`M${f(cx - tq)} ${f(rim + ry * 0.55)} V${f(tt)} M${f(cx + tq)} ${f(rim + ry * 0.55)} V${f(tt)}`, w);
    const x0 = cx - tq - 3;
    const sw = (2 * tq + 6) / 5;
    this.line(`M${f(x0)} ${f(tt)} V${f(tt - hm)} H${f(x0 + sw)} V${f(tt)} H${f(x0 + 2 * sw)} V${f(tt - hm)} H${f(x0 + 3 * sw)} V${f(tt)} H${f(x0 + 4 * sw)} V${f(tt - hm)} H${f(x0 + 5 * sw)} V${f(tt)} Z`, w);
    const ww = Math.max(2.5, tq * 0.18);
    this.line(`M${f(cx - ww)} ${f(tt + h * 0.5)} V${f(tt + h * 0.2 + ww)} A${f(ww)} ${f(ww)} 0 0 1 ${f(cx + ww)} ${f(tt + h * 0.2 + ww)} V${f(tt + h * 0.5)} Z`, 1.6);
    const fx = x0 + 4.5 * sw;
    const fy = tt - hm - h * 0.85;
    if (flag) this.line(`M${f(fx)} ${f(tt - hm)} V${f(fy)} M${f(fx)} ${f(fy)} Q${f(fx + h * 0.22)} ${f(fy + h * 0.02)} ${f(fx + h * 0.45)} ${f(fy + h * 0.14)} Q${f(fx + h * 0.22)} ${f(fy + h * 0.2)} ${f(fx)} ${f(fy + h * 0.3)}`, w);
    // Door.
    const dw = baseHalf * 0.1;
    this.line(`M${f(cx - dw)} ${f(baseY + 4)} V${f(baseY - h * 0.45)} Q${cx} ${f(baseY - h * 0.75)} ${f(cx + dw)} ${f(baseY - h * 0.45)} V${f(baseY + 4)}`, w);
    // Where someone can stand on top (a battlement on the left).
    return Object.assign(ramps, { top: { x: x0 + 0.5 * sw, y: tt - hm } });
  }

  /** A heart, about 24 units across at s = 1, centred on (x, y). */
  heart(x: number, y: number, s = 1, w?: number) {
    return this.line(`M${f(x)} ${f(y + 11 * s)} C${f(x - 20 * s)} ${f(y - 2 * s)} ${f(x - 13 * s)} ${f(y - 19 * s)} ${f(x)} ${f(y - 8 * s)} C${f(x + 13 * s)} ${f(y - 19 * s)} ${f(x + 20 * s)} ${f(y - 2 * s)} ${f(x)} ${f(y + 11 * s)} Z`, w ?? 1.8);
  }

  /** A small cloud: a flat bottom and three bumps. */
  cloud(x: number, y: number, s = 1) {
    return this.line(
      `M${f(x - 30 * s)} ${f(y)} H${f(x + 30 * s)} Q${f(x + 38 * s)} ${f(y - 10 * s)} ${f(x + 24 * s)} ${f(y - 14 * s)} Q${f(x + 20 * s)} ${f(y - 30 * s)} ${f(x + 2 * s)} ${f(y - 26 * s)} Q${f(x - 10 * s)} ${f(y - 38 * s)} ${f(x - 20 * s)} ${f(y - 20 * s)} Q${f(x - 38 * s)} ${f(y - 18 * s)} ${f(x - 30 * s)} ${f(y)}`,
      1.8,
    );
  }

  /** A kite flying at (x, y) on a string down to (hx, hy), with a bow-tied tail. */
  kite(x: number, y: number, hx: number, hy: number, s = 1) {
    this.line(`M${f(x)} ${f(y - 18 * s)} L${f(x + 12 * s)} ${f(y)} L${f(x)} ${f(y + 22 * s)} L${f(x - 12 * s)} ${f(y)} Z M${f(x)} ${f(y - 18 * s)} V${f(y + 22 * s)} M${f(x - 12 * s)} ${f(y)} H${f(x + 12 * s)}`, 1.8);
    this.line(`M${f(x)} ${f(y + 22 * s)} Q${f(x - 10 * s)} ${f(y + 36 * s)} ${f(x + 2 * s)} ${f(y + 48 * s)} T${f(x - 4 * s)} ${f(y + 70 * s)}`, 1.4);
    this.line(`M${f(x - 4 * s)} ${f(y + 36 * s)} l${f(-5 * s)} ${f(-3 * s)} v${f(6 * s)} Z M${f(x)} ${f(y + 52 * s)} l${f(5 * s)} ${f(-3 * s)} v${f(6 * s)} Z`, 1.3);
    return this.line(`M${f(x)} ${f(y + 22 * s)} Q${f((x + hx) / 2 + 40 * s)} ${f((y + hy) / 2 + 30 * s)} ${f(hx)} ${f(hy)}`, 1.1, 0.8);
  }

  /** Where along a ramp (0 to 1) someone stands. */
  static onRamp(r: { x1: number; y1: number; x2: number; y2: number }, t: number) {
    return { x: r.x1 + (r.x2 - r.x1) * t, y: r.y1 + (r.y2 - r.y1) * t - 1 };
  }
}
