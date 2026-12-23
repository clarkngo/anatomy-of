// Anatomy of domain randomization, for AI 440 Module 3 (Simulation, Synthetic Data & Sim-to-Real).
//
// A push-cell test bench. A pusher arm (the policy) shoves a carton along a track to a target
// square. Behind it, a randomizer console has two dials, carton friction and carton mass, each as a
// multiple of the spec value. In training, the dials are spun to a new draw for every episode, and
// the band on each dial is the training range. In testing, the needles go to a held-out world and a
// marker shows where that world sits: inside the band or outside it. Fifty lamps count the test
// episodes that land on target.
//
// Everything is the course's Sim-to-Real Lab (AI 440 Module 3 simulator): the ranges (fixed at 1.0,
// medium friction 0.6–1.6 with mass 0.6–1.8, and the too-wide 0.1–3.0), the six held-out worlds,
// 50 episodes per world, PPO for 150,000 steps, and the success rates, which come from the Lab's own
// coverage model, rounded to whole episodes out of 50. Like the Lab, no physics or policy runs: the
// way a failed push goes wrong (the carton turns off the target on sticky or heavy worlds,
// overshoots on slippery ones, barely moves when the range was too wide) is illustrative, after
// the lecture's worked example.
import { k, EXPAND_BUTTON, embedHtml, partsHtml, page } from "../tools/embed.mjs";
import { calloutLayer, CALLOUT_CSS, CALLOUT_JS, LABELS_BUTTON } from "../tools/callouts.mjs";

// ---------- the model: the Sim-to-Real Lab's coverage model ----------
const POLICIES = [
  { id: "fixed", name: "fixed world", btn: "fixed", label: ["FIXED", "1.0×"], fr: [1, 1], mass: [1, 1] },
  { id: "random", name: "randomized", btn: "randomized", label: ["RANDOM", "MEDIUM"], fr: [0.6, 1.6], mass: [0.6, 1.8] },
  { id: "wide", name: "too wide", btn: "too wide", label: ["TOO", "WIDE"], fr: [0.1, 3.0], mass: [0.6, 1.8] },
];
const WORLDS = [
  { id: "home", name: "home: the spec carton", short: "home", label: ["HOME", ""], f: 1, m: 1 },
  { id: "damp", name: "damp carton", short: "damp", label: ["DAMP", ""], f: 1.3, m: 1 },
  { id: "slippery", name: "slippery carton", short: "slippery", label: ["SLIPPERY", ""], f: 0.7, m: 1 },
  { id: "heavy", name: "heavy carton", short: "heavy", label: ["HEAVY", ""], f: 1, m: 1.8 },
  { id: "dampheavy", name: "damp and heavy", short: "damp + heavy", label: ["DAMP +", "HEAVY"], f: 1.5, m: 1.6 },
  { id: "sticky", name: "very sticky carton", short: "very sticky", label: ["VERY", "STICKY"], f: 1.9, m: 1 },
];
const width = (r) => Math.log(r[1] / r[0]);
const cover = (r, v) => { const lv = Math.log(v), d = Math.max(0, Math.log(r[0]) - lv, lv - Math.log(r[1])); return Math.exp(-Math.pow(d / 0.22, 2)); };
function success(p, w) {
  const spread = width(p.fr) + 0.6 * width(p.mass), learns = width(p.fr) < 3;
  const base = learns ? 0.985 - 0.045 * spread : 0.18;
  return Math.max(0.04, base * cover(p.fr, w.f) * cover(p.mass, w.m));
}
const EPISODES = 50;
// successes out of 50, per policy and world
const HITS = POLICIES.map((p) => WORLDS.map((w) => Math.round(success(p, w) * EPISODES)));
const inside = (r, v) => v >= r[0] - 1e-9 && v <= r[1] + 1e-9;
// how a push goes: the usual outcome over the 50 episodes
const OUTCOME = POLICIES.map((p, i) => WORLDS.map((w, j) => {
  if (p.id === "wide") return "idle";
  if (HITS[i][j] * 2 > EPISODES) return "hit";
  return w.f < 1 ? "slide" : "stick";
}));
// the training draws shown: four episodes, friction and mass uniform in the range
function draws(seed, p) {
  let s = seed;
  const r = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
  return Array.from({ length: 4 }, () => [p.fr[0] + (p.fr[1] - p.fr[0]) * r(), p.mass[0] + (p.mass[1] - p.mass[0]) * r()]);
}
const DRAWS = POLICIES.map((p, i) => draws(4021 + i * 977, p));
if (process.argv.includes("--table")) {
  console.log("world".padEnd(22) + POLICIES.map((p) => p.btn.padStart(12)).join(""));
  WORLDS.forEach((w, j) => console.log(w.name.padEnd(22) + POLICIES.map((p, i) => (HITS[i][j] + "/50 " + OUTCOME[i][j]).padStart(12)).join("")));
  console.log(JSON.stringify(DRAWS.map((d) => d.map(([f, m]) => [f.toFixed(2), m.toFixed(2)]))));
}

// ---------- world ----------
const W = 640, H = 420;
const PLATE = { x: -122, y: -78, w: 244, d: 152, r: 9 };
const PLATE_H = 9, FOOT_H = 5;
const box = (cx, cy, w, d, r = 0.8) => ({ x: cx - w / 2, y: cy - d / 2, w, d, r });
const CON = { x: -114, y: -70, w: 228, d: 50, r: 2 }, CON_H = 14, CON_F = CON.y + CON.d;
const DIALS = {
  f: { cx: -82, cy: -45, lo: 0.1, hi: 3.0, major: [0.1, 0.5, 1, 2, 3], minor: [0.2, 0.3, 0.4, 0.6, 0.7, 0.8, 0.9, 1.5, 2.5], name: "FRICTION × SPEC" },
  m: { cx: -32, cy: -45, lo: 0.5, hi: 2.0, major: [0.5, 1, 2], minor: [0.6, 0.7, 0.8, 0.9, 1.2, 1.4, 1.6, 1.8], name: "MASS × SPEC" },
};
const DIAL = { r: 20, h: 1.6, groove: 17.4, tick: 15.6, band: [8.4, 12.8], needle: 15, mark: [17.5, 19.8], z: CON_H + 1.6 };
const BOARD = { x: 0, y: -64, w: 84, d: 37, r: 1 }, LAMP_X = (i) => 6 + i * 8, LAMP_Y = (r) => -58.5 + r * 6.6;
const WIN = { steps: { x: 90, y: -65, w: 20, d: 7 }, hits: { x: 90, y: -50, w: 20, d: 7 } };
const TRACK = { x: -112, y: -6, w: 214, d: 38, r: 2 }, TRACK_H = 8, YC = TRACK.y + TRACK.d / 2;
const INLAY = { x: -84, y: 0, w: 182, d: 26, r: 1 };
const TARGET = { x: 45, y: YC - 10, w: 20, d: 20 }, XT = 55;
const HOUSE = { x: -110, y: YC - 10, w: 22, d: 20, r: 1.2 }, HOUSE_H = 12, MOTOR = { x: -99, y: YC, r: 6.5, h: 9 };
const CART = { half: 7, h: 11, x0: -62 }, PAD0 = -84;
const PANEL = { x: -112, y: 42, w: 224, d: 24, r: 2 }, PANEL_H = 5, ROW_Y = 52;
const POL_X = (i) => -100 + i * 12, WORLD_X = (i) => -54 + i * 13, PHASE_X = (i) => 42 + i * 12, RES_X = { hit: 78, miss: 92 };

const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), [CON.x, CON.y, CON_H + 2], [CON.x + CON.w, CON.y, CON_H + 2], [MOTOR.x, MOTOR.y, TRACK_H + HOUSE_H + MOTOR.h + 1]],
  W, H, { pad: 12, azimuth: 58, elevation: 44 },
);

const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const Dt = (points, style) => k.dotsSvg(points, style);
const screws = (list, z, size = 0.45) => Dt(list.map(([x, y]) => at([x, y, z])), { size });
const topText = (x, y, z, text, size, tone = "mid", anchor = "start", extra = "") => k.faceTextSvg(k.topMatrix([x, y], z, P, "x"), text, { size, tone, anchor }).replace("<text", `<text${extra}`);
const frontText = (x, y, z, text, size, tone = "mid", anchor = "start") => k.faceTextSvg(k.sideMatrix([x, y], z, P, "left"), text, { size, tone, anchor });

// ---------- live geometry, shared by the build (first frame) and the page ----------
// K is the kit (k here, the inlined globals in the page); G is the geometry data.
function dialAt(G, d, v, r) {
  const t = (Math.log(v) - Math.log(d.lo)) / (Math.log(d.hi) - Math.log(d.lo));
  const a = -0.75 * Math.PI + Math.max(0, Math.min(1, t)) * 1.5 * Math.PI;
  return [d.cx + Math.sin(a) * r, d.cy - Math.cos(a) * r, a];
}
function polyD(K, G, pts, z) { return "M" + pts.map((p) => K.iso([p[0], p[1], z], G.P).map((n) => n.toFixed(2)).join(" ")).join("L") + "Z"; }
function bandSvg(K, G, d, lo, hi, on) {
  let a0 = dialAt(G, d, lo, 1)[2], a1 = dialAt(G, d, hi, 1)[2];
  if (a1 - a0 < 0.06) { const m = (a0 + a1) / 2; a0 = m - 0.03; a1 = m + 0.03; }
  const n = Math.max(2, Math.ceil((a1 - a0) / 0.08)), [r0, r1] = G.DIAL.band, pts = [];
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push([d.cx + Math.sin(a) * r1, d.cy - Math.cos(a) * r1]); }
  for (let i = n; i >= 0; i--) { const a = a0 + (a1 - a0) * i / n; pts.push([d.cx + Math.sin(a) * r0, d.cy - Math.cos(a) * r0]); }
  return '<path class="dr-band"' + (on ? ' data-on="" style="fill:var(--anatomy-hi);fill-opacity:.42;' : ' style="fill:var(--anatomy-mid);fill-opacity:.5;') + 'stroke:var(--anatomy-hi);stroke-width:.5;stroke-linejoin:round" d="' + polyD(K, G, pts, G.DIAL.z) + '"/>';
}
function needleSvg(K, G, d, v) {
  const [, , a] = dialAt(G, d, v, 1), sx = Math.sin(a), sy = -Math.cos(a), px = -sy, py = sx, R = G.DIAL.needle;
  const pts = [[d.cx + sx * R, d.cy + sy * R], [d.cx + px * 0.8, d.cy + py * 0.8], [d.cx - sx * 3.2 + px * 0.5, d.cy - sy * 3.2 + py * 0.5], [d.cx - sx * 3.2 - px * 0.5, d.cy - sy * 3.2 - py * 0.5], [d.cx - px * 0.8, d.cy - py * 0.8]];
  return '<path class="dr-needle" style="fill:var(--anatomy-lit);stroke:var(--anatomy-lit);stroke-width:.3;stroke-linejoin:round" d="' + polyD(K, G, pts, G.DIAL.z + 0.3) + '"/>';
}
function markerSvg(K, G, d, v, inBand) {
  const [, , a] = dialAt(G, d, v, 1), sx = Math.sin(a), sy = -Math.cos(a), px = -sy, py = sx;
  const pts = [[d.cx + sx * G.DIAL.mark[0], d.cy + sy * G.DIAL.mark[0]], [d.cx + sx * G.DIAL.mark[1] + px * 1.7, d.cy + sy * G.DIAL.mark[1] + py * 1.7], [d.cx + sx * G.DIAL.mark[1] - px * 1.7, d.cy + sy * G.DIAL.mark[1] - py * 1.7]];
  return '<path class="dr-marker"' + (inBand ? ' style="fill:var(--anatomy-hi);stroke:var(--anatomy-hi);stroke-width:.4;stroke-linejoin:round"' : ' data-out="" style="fill:var(--anatomy-card);stroke:var(--anatomy-lit);stroke-width:.7;stroke-linejoin:round"') + ' d="' + polyD(K, G, pts, G.DIAL.z) + '"/>';
}
// the ram and paddle at paddle face x = pf
function armSvg(K, G, pf) {
  const yc = G.YC, z = G.TRACK_H, out = [];
  out.push(K.solidSvg(K.slabOf({ x: -86, y: yc - 1.2, w: pf - 2 + 86, d: 2.4, r: 0.3 }, z + 5.4, 2.4, G.P, 2), { tone: "mid" }));
  out.push(K.solidSvg(K.slabOf({ x: pf - 2.6, y: yc - 8, w: 2.6, d: 16, r: 0.5 }, z + 1, 10.5, G.P, 2, 0.3), { tone: "mid" }));
  out.push(K.solidSvg(K.slabOf({ x: pf - 0.8, y: yc - 7.2, w: 0.8, d: 14.4, r: 0.3 }, z + 1.6, 9.3, G.P, 2), { tone: "lo", crease: "none" }));
  out.push(K.dotsSvg([[pf - 1.8, yc - 5.6], [pf - 1.8, yc + 5.6]].map(([x, y]) => K.iso([x, y, z + 11.5], G.P)), { size: 0.35 }));
  return out.join("");
}
// the carton at (cx, cy), turned by yaw (radians)
function cartonSvg(K, G, cx, cy, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw), h = G.CART.half, z = G.TRACK_H, zt = z + G.CART.h;
  const tr = ([x, y]) => [cx + x * c - y * s, cy + x * s + y * c];
  const ring = K.roundedPlan({ x: -h, y: -h, w: 2 * h, d: 2 * h, r: 0.7 }, 3).map(tr);
  const tape = [-1.3, 1.3].map((ty) => K.pathOf([K.iso([...tr([-h, ty]), zt], G.P), K.iso([...tr([h, ty]), zt], G.P)])).join("");
  // the tape runs down the face that turns toward the viewer: +x, or -x past a half turn
  const side = c >= 0 ? h : -h;
  const wrap = [-1.3, 1.3].map((ty) => K.pathOf([K.iso([...tr([side, ty]), zt], G.P), K.iso([...tr([side, ty]), z], G.P)])).join("");
  // a shipping label on the lid
  const lab = K.pathOf([[-4.6, 2.8], [-1.6, 2.8], [-1.6, 5.2], [-4.6, 5.2]].map((p) => K.iso([...tr(p), zt], G.P)), true);
  return K.solidSvg(K.extrude(ring, z, G.CART.h, G.P, { convex: true, bevel: 0.4 }), { tone: "hi", inner: K.lineSvg(tape + wrap, { tone: "mid" }) + K.lineSvg(lab, { tone: "lo" }) });
}
const LIVE_FNS = [dialAt, polyD, bandSvg, needleSvg, markerSvg, armSvg, cartonSvg].map((f) => f.toString()).join("\n");

const G = { P, DIAL, YC, TRACK_H, CART };

// ---------- bench ----------
function plate() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
  const byDepth = (pts) => [...pts].sort((a, b) => k.depthOf([...a, 0], P) - k.depthOf([...b, 0], P));
  for (const [x, y] of byDepth(k.corners(PLATE, 22))) {
    out.push(S(k.cylinder(x, y, 8, -PLATE_H - FOOT_H, 1.6, P, 28), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 6, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, P, 28), { tone: "mid" }));
  }
  out.push(S(k.slabOf(PLATE, -PLATE_H, PLATE_H, P, 8, 1.4), { tone: "mid", inner: L(k.sideSeam(PLATE, -PLATE_H + 3, P, 8), { tone: "faint" }) }));
  out.push(L(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: "lo" }));
  const corners = k.corners(PLATE, 11);
  out.push(L(corners.map(([x, y]) => k.ring(x, y, 2.3, 0, P, 16)).join(""), { tone: "lo" }));
  out.push(Dt(corners.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
  return out.join("");
}

// ---------- the randomizer console ----------
function console_() {
  const out = [S(k.slabOf(CON, 0, CON_H, P, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(CON, 3, P, 4), { tone: "faint" }) })];
  out.push(frontText(CON.x + 36, CON_F, 9.6, "DOMAIN RANDOMIZER · A NEW DRAW EVERY EPISODE", 2.2, "lo"));
  out.push(frontText(CON.x + 36, CON_F, 6.4, "simulation/randomize.py", 1.8, "lo"));
  // vents on the front, closed slots
  for (let i = 0; i < 6; i++) out.push(S(k.slabOf({ x: 62 + i * 6, y: CON_F - 0.3, w: 3.6, d: 0.4, r: 0.2 }, 4.5, 5, P, 1), { tone: "lo", crease: "none" }));
  // the cable gland on the front
  out.push(S(k.slabOf({ x: MOTOR.x - 3, y: CON_F, w: 6, d: 1.4, r: 0.4 }, 6.5, 5, P, 2), { tone: "mid" }));
  out.push(screws(k.corners(CON, 2.4), CON_H, 0.42));
  out.push(L(k.lineOnTop([CON.x + 57, CON.y], [CON.x + 57, CON_F], CON_H, P) + k.lineOnTop([CON.x + 108, CON.y], [CON.x + 108, CON_F], CON_H, P) + k.lineOnTop([CON.x + 201, CON.y], [CON.x + 201, CON_F], CON_H, P), { tone: "faint" }));
  return out.join("");
}
function dialStatic(key) {
  const d = DIALS[key], z = CON_H, zt = DIAL.z, out = [];
  out.push(L(k.ring(d.cx, d.cy, DIAL.r + 1.2, z, P, 64), { tone: "faint" }));
  out.push(S(k.cylinder(d.cx, d.cy, DIAL.r, z, DIAL.h, P, 64, 0.4), { tone: "mid" }));
  out.push(L(k.ring(d.cx, d.cy, DIAL.groove, zt, P, 64) + k.ring(d.cx, d.cy, DIAL.tick, zt, P, 64), { tone: "lo" }));
  const tick = (v, len) => { const [x0, y0] = dialAt(G, d, v, DIAL.tick), [x1, y1] = dialAt(G, d, v, DIAL.tick - len); return k.lineOnTop([x0, y0], [x1, y1], zt, P); };
  out.push(L(d.minor.map((v) => tick(v, 1.3)).join(""), { tone: "lo" }));
  out.push(L(d.major.filter((v) => v !== 1).map((v) => tick(v, 2.4)).join(""), { tone: "mid" }));
  out.push(L(tick(1, 3), { tone: "hi" }));
  d.major.forEach((v) => { const [x, y] = dialAt(G, d, v, DIAL.r + 3.4); out.push(topText(x, y + 0.8, z, String(v), 2, v === 1 ? "hi" : "lo", "middle")); });
  out.push(topText(d.cx, d.cy + DIAL.r + 3, z, d.name, 1.9, "mid", "middle"));
  return out.join("");
}
const hub = (key) => { const d = DIALS[key]; return S(k.cylinder(d.cx, d.cy, 2, DIAL.z, 1.1, P, 24, 0.3), { tone: "mid" }) + Dt([at([d.cx, d.cy, DIAL.z + 1.1])], { size: 0.4 }); };
function dial(key) {
  return dialStatic(key) + `<g data-band="${key}"></g><g data-marker="${key}"></g><g data-needle="${key}"></g>` + hub(key);
}
function board() {
  const z = CON_H, out = [];
  out.push(S(k.slabOf(BOARD, z, 0.5, P, 2), { tone: "lo", crease: "none" }));
  for (let r = 0; r < 5; r++) for (let i = 0; i < 10; i++) {
    const x = LAMP_X(i), y = LAMP_Y(r);
    out.push(`<g data-tl="${r * 10 + i}">${S(k.cylinder(x, y, 1.5, z + 0.5, 0.7, P, 14), { tone: "mid" })}</g>`);
  }
  out.push(screws(k.corners(BOARD, 1.4), z + 0.5, 0.3));
  out.push(topText(BOARD.x + BOARD.w / 2, BOARD.y + BOARD.d + 3.2, z, "50 TEST EPISODES · LIT: ON TARGET", 1.8, "mid", "middle"));
  for (const [key, label] of [["steps", "PPO STEPS"], ["hits", "ON TARGET"]]) {
    const w = WIN[key];
    out.push(S(k.slabOf({ ...w, r: 0.6 }, z, 0.5, P, 2), { tone: "lo", crease: "none" }));
    out.push(topText(w.x + w.w - 1.4, w.y + 4.8, z + 0.5, "", 2.6, "hi", "end", ` data-win="${key}"`));
    out.push(topText(w.x + w.w / 2, w.y + w.d + 3, z, label, 1.6, "lo", "middle"));
  }
  const pl = { x: 90, y: -35, w: 20, d: 10, r: 0.6 };
  out.push(S(k.slabOf(pl, z, 0.6, P, 2), { tone: "mid", crease: "none" }));
  out.push(topText(pl.x + 1.6, pl.y + 3.6, z + 0.6, "PPO · SB3", 1.6, "mid"));
  out.push(L([0, 1].map((r) => k.lineOnTop([pl.x + 1.6, pl.y + 5.6 + r * 2], [pl.x + pl.w - 1.6, pl.y + 5.6 + r * 2], z + 0.6, P)).join(""), { tone: "faint", free: true }));
  out.push(screws(k.corners(pl, 1), z + 0.6, 0.28));
  return out.join("");
}
// the cable from the console's gland over the track's back edge into the motor
const cable = () => k.wireSvg(at([MOTOR.x, CON_F + 1.4, 9]), at([MOTOR.x, MOTOR.y - MOTOR.r + 0.6, TRACK_H + HOUSE_H + 4]), { via: [at([MOTOR.x, TRACK.y - 1, TRACK_H + 6])], tone: "lo", size: 1 });

// ---------- the push cell ----------
function track() {
  const z = TRACK_H, out = [];
  out.push(S(k.slabOf(TRACK, 0, TRACK_H, P, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(TRACK, 2.6, P, 4), { tone: "faint" }) }));
  out.push(frontText(TRACK.x + 30, TRACK.y + TRACK.d, 5.2, "PUSH CELL · simulation/cell.xml · carton 0.20 kg, friction 0.8", 1.9, "lo"));
  out.push(S(k.slabOf(INLAY, z, 0.3, P, 2), { tone: "lo", crease: "none" }));
  // start line and the target square, engraved in the work surface
  out.push(L(k.lineOnTop([CART.x0 - CART.half - 1, INLAY.y], [CART.x0 - CART.half - 1, INLAY.y + INLAY.d], z + 0.3, P), { tone: "mid" }));
  out.push(L(k.planOutline({ ...TARGET, r: 0.5 }, z + 0.3, P, 2) + k.planOutline({ ...k.insetPlan({ ...TARGET, r: 0.5 }, 1.2) }, z + 0.3, P, 2), { tone: "hi" }));
  const tx = (x0, y0, x1, y1) => k.lineOnTop([x0, y0], [x1, y1], z + 0.3, P);
  out.push(L(tx(XT, TARGET.y, XT, TARGET.y - 2) + tx(XT, TARGET.y + TARGET.d, XT, TARGET.y + TARGET.d + 2) + tx(TARGET.x, YC, TARGET.x - 2, YC) + tx(TARGET.x + TARGET.w, YC, TARGET.x + TARGET.w + 2, YC), { tone: "hi" }));
  out.push(topText(XT, TARGET.y + TARGET.d + 4.6, z + 0.3, "TARGET", 1.7, "mid", "middle"));
  out.push(topText(CART.x0 - CART.half - 1, INLAY.y + INLAY.d + 2.2, z + 0.3, "START", 1.5, "lo", "middle"));
  // a ruler along the front edge
  const t = k.topTicks(-80, 95, 5, 5, TRACK.y + TRACK.d - 0.6, z, [-1.4, -2.6], P);
  out.push(L(k.lineOnTop([-80, TRACK.y + TRACK.d - 0.6], [95, TRACK.y + TRACK.d - 0.6], z, P), { tone: "faint", free: true }));
  out.push(L(t.minor, { tone: "lo" }) + L(t.major, { tone: "mid" }));
  out.push(screws(k.corners(TRACK, 2.4).filter(([x]) => x > 0), z, 0.42));
  out.push(screws(k.corners(INLAY, 1.6), z + 0.3, 0.3));
  // the far end stop
  out.push(S(k.slabOf({ x: TRACK.x + TRACK.w - 6, y: INLAY.y, w: 3, d: INLAY.d, r: 0.6 }, z, 4, P, 2, 0.3), { tone: "mid" }));
  return out.join("");
}
function housing() {
  const z = TRACK_H, zt = z + HOUSE_H, out = [];
  out.push(S(k.slabOf(HOUSE, z, HOUSE_H, P, 4, 0.5), { tone: "mid", inner: L(k.sideSeam(HOUSE, z + 3, P, 4), { tone: "faint" }) }));
  out.push(screws(k.corners(HOUSE, 1.8), zt, 0.4));
  out.push(frontText(HOUSE.x + 2.4, HOUSE.y + HOUSE.d, z + HOUSE_H - 3.4, "POLICY", 1.9, "mid"));
  out.push(frontText(HOUSE.x + 2.4, HOUSE.y + HOUSE.d, z + HOUSE_H - 6.2, "pusher arm", 1.6, "lo"));
  // the motor can with its cap
  out.push(L(k.ring(MOTOR.x, MOTOR.y, MOTOR.r + 1, zt, P, 32), { tone: "lo" }));
  out.push(S(k.cylinder(MOTOR.x, MOTOR.y, MOTOR.r, zt, MOTOR.h, P, 40, 0.4), { tone: "mid", inner: L(k.knurl(MOTOR.x, MOTOR.y, MOTOR.r, zt + 1.4, zt + 4.4, 28, P, 0), { tone: "faint" }) + L(k.sideArc(MOTOR.x, MOTOR.y, MOTOR.r, zt + 1.4, P, 32) + k.sideArc(MOTOR.x, MOTOR.y, MOTOR.r, zt + 4.4, P, 32), { tone: "lo" }) }));
  out.push(S(k.cylinder(MOTOR.x, MOTOR.y, MOTOR.r - 1.8, zt + MOTOR.h, 1, P, 32, 0.3), { tone: "mid" }));
  out.push(Dt([at([MOTOR.x, MOTOR.y, zt + MOTOR.h + 1])], { size: 0.45 }));
  // the gland where the ram leaves
  out.push(S(k.slabOf({ x: HOUSE.x + HOUSE.w, y: YC - 3, w: 2, d: 6, r: 0.4 }, z + 3.6, 6, P, 2, 0.2), { tone: "mid" }));
  return out.join("");
}

// ---------- the panel ----------
function panel() {
  const out = [S(k.slabOf(PANEL, 0, PANEL_H, P, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(PANEL, 2, P, 4), { tone: "faint" }) })];
  const z = PANEL_H;
  out.push(frontText(PANEL.x + 4, PANEL.y + PANEL.d, 3.3, "TRAIN A POLICY, THEN TEST IT ON A WORLD IT NEVER SAW", 2, "lo"));
  const head = (x, text) => out.push(topText(x - 3, ROW_Y - 5.4, z, text, 1.8, "lo"));
  const lamp = (x, attr, l1, l2, r = 1.7) => {
    out.push(L(k.ring(x, ROW_Y, r + 0.8, z, P, 16), { tone: "faint" }));
    out.push(`<g ${attr}>${S(k.cylinder(x, ROW_Y, r, z, 0.9, P, 16), { tone: "mid" })}</g>`);
    out.push(topText(x, ROW_Y + 5.6, z, l1, 1.45, "lo", "middle"));
    if (l2) out.push(topText(x, ROW_Y + 7.9, z, l2, 1.45, "lo", "middle"));
  };
  head(POL_X(0), "POLICY");
  out.push(`<g data-part="policy">`);
  POLICIES.forEach((p, i) => lamp(POL_X(i), `data-pol="${i}"`, p.label[0], p.label[1]));
  out.push(`</g>`);
  head(WORLD_X(0), "TEST WORLD");
  out.push(`<g data-part="world">`);
  WORLDS.forEach((w, i) => lamp(WORLD_X(i), `data-world="${i}"`, w.label[0], w.label[1]));
  out.push(`</g>`);
  head(PHASE_X(0), "PHASE");
  ["TRAIN", "TEST"].forEach((t, i) => lamp(PHASE_X(i), `data-phase="${i + 1}"`, t, ""));
  head(RES_X.hit, "PUSH");
  lamp(RES_X.hit, `data-res="hit"`, "ON", "TARGET", 2.1);
  lamp(RES_X.miss, `data-res="miss"`, "MISSED", "", 2.1);
  out.push(screws(k.corners(PANEL, 2.6), z, 0.4));
  return out.join("");
}

// ---------- assemble ----------
const part = (id, svg) => `<g data-part="${id}">${svg}</g>`;
const FIGURE_LABEL = `A push-cell test bench. On a track, a pusher arm, the policy, pushes a carton from a start line to a target square. Behind it, a randomizer console has two dials, carton friction and carton mass, each read as a multiple of the spec value; a band on each dial marks the range the policy was trained on, and in a test a marker shows the held-out world's value, inside or outside the band. Fifty lamps on the console count the test episodes that end on target. On a panel in front, lamps choose the policy (fixed, randomized, too wide), the test world, and show the phase and whether the push landed.`;

const initial = { pol: 1, world: 1 };
const BODY = [
  plate(),
  console_(),
  part("friction", dial("f")),
  part("mass", dial("m")),
  part("tally", board()),
  part("pusher", cable()),
  part("cell", track()),
  part("pusher", housing()),
  `<g data-part="pusher" data-arm>${armSvg(k, G, PAD0)}</g>`,
  `<g data-part="cell" data-carton>${cartonSvg(k, G, CART.x0, YC, 0)}</g>`,
  panel(),
];
// the first frame: the starting policy's bands and the needles at the spec value
let svg = k.figureSvg({ width: W, height: H, label: FIGURE_LABEL, body: BODY });
for (const key of ["f", "m"]) {
  const p = POLICIES[initial.pol], r = key === "f" ? p.fr : p.mass;
  svg = svg.replace(`<g data-band="${key}"></g>`, `<g data-band="${key}">${bandSvg(k, G, DIALS[key], r[0], r[1], false)}</g>`)
    .replace(`<g data-needle="${key}"></g>`, `<g data-needle="${key}">${needleSvg(k, G, DIALS[key], 1)}</g>`);
}

// ---------- parts ----------
const PARTS = [
  { id: "cell", act: "cell", title: "Push cell and carton", fact: "the cell: arm, table, carton · simulation/cell.xml (MuJoCo)", text: "The lesson's task: a small arm pushes a carton to a target. In AIC 3 the cell is simulation/cell.xml in MuJoCo, and the carton is a 0.20 kg box with friction 0.8. Those spec values are the 1.0 on each dial." },
  { id: "pusher", act: "pusher", title: "Pusher arm (the policy)", fact: "PPO · 150,000 steps · CPU · train.py", text: "The policy that does the pushing, trained with PPO in Stable-Baselines3 for 150,000 steps on CPU. It reads positions, not pixels. A policy that only ever pushed the spec carton learns the simulator, not the task." },
  { id: "friction", act: "friction", title: "Friction dial", fact: "friction × spec · fixed 1.0 · medium 0.6–1.6 · too wide 0.1–3.0", text: "Each training episode, randomize() draws the carton's sliding friction as the spec value times a factor from cfg.FRICTION_RANGE, changing model.geom_friction directly instead of reloading the XML. The band is the range; the needle is the draw." },
  { id: "mass", act: "mass", title: "Mass dial", fact: "mass × spec · 0.6–1.8 when randomized", text: "The same for the carton's mass, from cfg.MASS_RANGE (0.6–1.8 × the spec carton in the Lab), through model.body_mass. The fixed policy keeps both dials at 1.0 for every episode." },
  { id: "tally", act: "tally", title: "Test lamps", fact: "50 episodes per held-out world · report each world", text: "evaluate.py runs each policy for 50 episodes on each held-out world. A lit lamp is an episode that ended on target. Report every world, not the average: one world at 20% matters more than an average of 85%." },
  { id: "policy", act: "policy", title: "Policy selector", fact: "fixed · randomized (medium + mass) · too wide", text: "Fixed trains at 1.0 on both dials. Randomized trains across friction 0.6–1.6 and mass 0.6–1.8, and gives up a few points at home for robustness. Too wide (friction 0.1–3.0) never learns: the same push can't work on ice and on rubber." },
  { id: "world", act: "world", title: "Held-out worlds", fact: "held-out worlds stand in for reality · same simulator, same blind spots", text: "Six test worlds from the Lab: home, damp (1.3×), slippery (0.7×), heavy (1.8× mass), damp and heavy, and very sticky (1.9×). They stand in for the real cell, with one honest limit: they come from the same simulator, so they share its blind spots." },
];

const DATA = {
  P, W, H, DIALS, DIAL, YC, TRACK_H, CART, PAD0, XT, POLICIES, WORLDS, HITS, OUTCOME, DRAWS, EPISODES,
  parts: Object.fromEntries(PARTS.map(({ id, act, fact }) => [id, { act, fact }])),
  callAt: { tally: at([BOARD.x + BOARD.w, BOARD.y + 2, CON_H + 0.5]), steps: at([WIN.steps.x, WIN.steps.y + 3.5, CON_H + 0.5]) },
};

const live = `
${CALLOUT_JS}
${LIVE_FNS}
const D = ${JSON.stringify(DATA)};
const K = { iso, slabOf, solidSvg, dotsSvg, lineSvg, roundedPlan, pathOf, extrude };
const stage = ROOT.querySelector(".iso-stage");
const co = Callouts(stage, D.W, D.H);
const readout = ROOT.querySelector("[data-readout]");
const liveText = ROOT.querySelector("[data-live]");
const items = [...ROOT.querySelectorAll("[data-select]")];
const btn = (n) => ROOT.querySelector("[data-" + n + "]");
const prev = btn("prev"), next = btn("next"), polBtn = btn("polbtn"), worldBtn = btn("worldbtn");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const q = (s) => stage.querySelector(s);
const all = (s, key) => Object.fromEntries([...stage.querySelectorAll(s)].map((e) => [e.dataset[key], e]));
const bands = all("[data-band]", "band"), needles = all("[data-needle]", "needle"), markers = all("[data-marker]", "marker");
const arm = q("[data-arm]"), carton = q("[data-carton]"), wins = all("[data-win]", "win");
const polLamps = all("[data-pol]", "pol"), worldLamps = all("[data-world]", "world"), phaseLamps = all("[data-phase]", "phase"), resLamps = all("[data-res]", "res"), tl = all("[data-tl]", "tl");
const groups = [...stage.querySelectorAll("[data-part]")];
const setLit = (el, on) => { const s = el.querySelector(".iso-solid") || el; if (on) s.setAttribute("data-lit", ""); else s.removeAttribute("data-lit"); };
const setText = (el, t) => { if (el.textContent !== t) el.textContent = t; };
const setHtml = (el, h) => { if (el._h !== h) { el._h = h; el.innerHTML = h; } };
const follow = (x, target, rate, dt) => { const nx = target + (x - target) * Math.exp(-rate * dt); return Math.abs(nx - target) < 0.002 ? target : nx; };
const clamp = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t);
const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const fmt = (n) => String(n).replace(/(\\d)(?=(\\d{3})+$)/g, "$1,");
const x1 = (v) => v.toFixed(v < 1 ? 2 : 1).replace(/0$/, "").replace(/\\.$/, "") + "×";
function announce(text) { if (liveText.textContent !== text) liveText.textContent = text; }

// ---------- one push ----------
// u: seconds since the arm started. Returns the paddle face and the carton's pose.
const EP = 1.6, NEP = 4, TEST_END = 3.0;
function push(type, u) {
  const x0 = D.CART.x0, h = D.CART.half;
  const ends = { hit: D.XT - h, stick: 26, slide: 12, idle: x0 - h - 4.5 };
  const goal = ends[type], e = ease(u / 0.85), back = ease((u - 1.05) / 0.4);
  let pf = lerp(D.PAD0, goal, e);
  let cx = Math.max(x0, pf + h), cy = D.YC, yaw = 0;
  if (type === "stick") { const s = clamp((cx - x0) / (goal + h - x0)), t = ease((s - 0.4) / 0.6); yaw = t * 0.62; cy = D.YC + t * 9; cx -= t * 2.5; }
  if (type === "slide" && u > 0.85) { const c = clamp((u - 0.85) / 0.7); cx = goal + h + (88 - goal - h) * (1 - (1 - c) * (1 - c)); }
  if (u > 1.05) pf = lerp(goal, D.PAD0, back);
  return { pf, cx, cy, yaw };
}
const restPose = () => ({ pf: D.PAD0, cx: D.CART.x0, cy: D.YC, yaw: 0 });

// ---------- state ----------
let pi = 1, wi = 1, ph = 0, phT = 0, selected = null;
const needle = { f: 1, m: 1 };
const pol = () => D.POLICIES[pi], world = () => D.WORLDS[wi];
const hits = () => D.HITS[pi][wi], outcome = () => D.OUTCOME[pi][wi];
const inBand = (key) => { const r = key === "f" ? pol().fr : pol().mass, v = key === "f" ? world().f : world().m; return v >= r[0] - 1e-9 && v <= r[1] + 1e-9; };
// which of the 50 lamps light: the successes spread evenly through the run
const litAt = (i, n) => Math.floor((i + 1) * n / D.EPISODES) > Math.floor(i * n / D.EPISODES);
function episode() { return Math.min(NEP - 1, Math.floor(phT / EP)); }
function targets() {
  if (ph === 1) { const [f, m] = D.DRAWS[pi][episode()]; return { f, m }; }
  if (ph === 2) return { f: world().f, m: world().m };
  return { f: 1, m: 1 };
}
function pose() {
  if (ph === 1) {
    const j = episode(), u = phT - j * EP - 0.25;
    if (u < 0 || u > 1.5) return restPose();
    return push(pol().id === "wide" ? "idle" : "hit", u);
  }
  if (ph === 2) { const u = phT - 0.7; return u < 0 ? restPose() : push(outcome(), u); }
  return restPose();
}
const PH_END = [0, NEP * EP, TEST_END];

// ---------- update ----------
function update(dt, calm) {
  if (calm) phT = PH_END[ph]; else phT = Math.min(PH_END[ph] + 0.2, phT + dt);
  let busy = phT < PH_END[ph] + 0.2 && ph > 0;
  const tg = targets(), p = pol();
  for (const key of ["f", "m"]) {
    const lv = Math.log(needle[key]), lt = Math.log(tg[key]);
    needle[key] = calm ? tg[key] : Math.exp(follow(lv, lt, 5.5, dt));
    if (needle[key] !== tg[key]) busy = true;
    const d = D.DIALS[key], r = key === "f" ? p.fr : p.mass;
    setHtml(bands[key], bandSvg(K, D, d, r[0], r[1], ph === 2 && inBand(key) && (key === "f" ? world().f !== 1 : world().m !== 1)));
    setHtml(needles[key], needleSvg(K, D, d, needle[key]));
    const v = key === "f" ? world().f : world().m;
    setHtml(markers[key], ph === 2 ? markerSvg(K, D, d, v, inBand(key)) : "");
  }
  const ps = pose();
  setHtml(arm, armSvg(K, D, ps.pf));
  setHtml(carton, cartonSvg(K, D, ps.cx, ps.cy, ps.yaw));
  // lamps
  D.POLICIES.forEach((x, i) => setLit(polLamps[i], i === pi));
  D.WORLDS.forEach((x, i) => setLit(worldLamps[i], i === wi));
  setLit(phaseLamps[1], ph === 1); setLit(phaseLamps[2], ph === 2);
  const done = ph === 2 && phT >= 2.2;
  setLit(resLamps.hit, done && outcome() === "hit");
  setLit(resLamps.miss, done && outcome() !== "hit");
  const shown = ph === 2 ? Math.floor(clamp((phT - 0.7) / 2.2) * D.EPISODES) : 0;
  let n = 0;
  for (let i = 0; i < D.EPISODES; i++) { const on = i < shown && litAt(i, hits()); if (on) n++; setLit(tl[i], on); }
  setText(wins.steps, ph === 0 ? "0" : ph === 1 ? fmt(Math.round(150 * clamp(phT / PH_END[1])) * 1000) : "150,000");
  setText(wins.hits, ph === 2 ? n + "/" + (shown || 0) : "–");
  return busy;
}

// ---------- words ----------
function testText() {
  const p = pol(), w = world(), h = hits(), fx = D.HITS[0][wi];
  const vs = pi === 0 ? "" : " · fixed policy " + fx + "/50";
  return w.short + ": " + h + "/50 on target" + vs;
}
function stepText() {
  const p = pol(), w = world();
  if (ph === 0) return p.name + " policy · test on the " + w.name + " · press → to train";
  if (ph === 1) return "training " + p.name + ": each episode draws friction and mass from the bands";
  return testText();
}
function readoutText() {
  if (selected) return D.parts[selected].fact;
  if (ph === 0) return pol().btn + " · " + world().short;
  if (ph === 1) return "episode draw · friction " + x1(needle.f) + " · mass " + x1(needle.m);
  return phT >= TEST_END ? testText() : world().short + " · testing 50 episodes";
}
function labels() {
  const p = pol(), w = world();
  const put = (id, at, [lx, ly], side, text, more) => co.put(id, { at, dx: lx - at[0], dy: ly - at[1], side, text, ...more });
  const dialPoint = (key, v, r) => { const d = D.DIALS[key], [x, y] = dialAt(D, d, v, r); return iso([x, y, D.DIAL.z], D.P); };
  const range = (r) => r[0] === r[1] ? "fixed at " + x1(r[0]) : "trained " + x1(r[0]) + "–" + x1(r[1]);
  co.begin();
  const mid = (r) => Math.sqrt(r[0] * r[1]);
  if (ph < 2) {
    put("bandf", dialPoint("f", mid(p.fr), (D.DIAL.band[0] + D.DIAL.band[1]) / 2), [14, 56], "right", "friction " + range(p.fr), { strong: ph === 0 });
    put("bandm", dialPoint("m", mid(p.mass), (D.DIAL.band[0] + D.DIAL.band[1]) / 2), [300, 22], "right", "mass " + range(p.mass), { minor: true });
  }
  if (ph === 1) put("draw", dialPoint("f", needle.f, D.DIAL.needle), [14, 80], "right", "this episode: friction " + x1(needle.f), { strong: true });
  if (ph === 2) {
    const tf = w.f === 1 ? "friction 1.0× (spec)" : "friction " + x1(w.f) + (inBand("f") ? " · inside the band" : " · outside the band");
    put("mf", dialPoint("f", w.f, D.DIAL.mark[1]), [14, 56], "right", tf, { strong: true });
    const tm = w.m === 1 ? "mass 1.0× (spec)" : "mass " + x1(w.m) + (inBand("m") ? " · inside the band" : " · outside the band");
    put("mm", dialPoint("m", w.m, D.DIAL.mark[1]), [300, 22], "right", tm, { minor: w.m === 1 });
    if (phT >= TEST_END) put("tally", D.callAt.tally, [626, 56], "left", hits() + "/50 on target" + (pi === 0 ? "" : " · fixed: " + D.HITS[0][wi] + "/50"), { strong: true });
  }
  co.end();
}
function place() { setText(readout, readoutText()); labels(); }

function controls() {
  prev.disabled = ph === 0;
  next.querySelector("span").textContent = ph === 2 ? "Next" : ph === 0 ? "Train" : "Test";
  polBtn.querySelector("span").textContent = pol().btn;
  worldBtn.querySelector("span").textContent = world().short;
  stage.setAttribute("aria-valuenow", String(ph));
  stage.setAttribute("aria-valuetext", stepText());
}
function setStep(n, quiet) {
  ph = Math.max(0, Math.min(2, n)); phT = 0;
  controls();
  if (!quiet && !touring) announce(stepText());
  go();
}
function setRun(p, w, n = 0) { pi = p; wi = w; setStep(n, true); }

function select(id) {
  if (selected === id) return;
  selected = id;
  for (const g of groups) { if (id && g.dataset.part === id) g.setAttribute("data-on", ""); else g.removeAttribute("data-on"); }
  if (id) stage.setAttribute("data-focus", ""); else stage.removeAttribute("data-focus");
  for (const item of items) { if (item.dataset.select === id) item.setAttribute("data-on", ""); else item.removeAttribute("data-on"); }
  if (id) announce(D.parts[id].fact);
}

// ---------- loop, tour and input ----------
// the Lab's guided tour: fixed at home, the gap, randomized, a world outside the band, too wide
const TOUR = [[0, 0], [0, 1], [1, 1], [1, 5], [2, 0]];
let touring = !still.matches, tourIx = 0, tourClock = 0, idleTimer = 0, visible = false, frame = 0, lastT = 0;
function tourTick(dt) {
  tourClock += dt;
  const hold = ph === 0 ? 1.6 : ph === 1 ? PH_END[1] + 0.4 : TEST_END + 4.5;
  if (tourClock > hold) {
    tourClock = 0;
    if (ph < 2) setStep(ph + 1, true);
    else { tourIx = (tourIx + 1) % TOUR.length; setRun(...TOUR[tourIx]); }
  }
}
function tick(now) {
  const dt = lastT ? Math.min((now - lastT) / 1000, 1 / 30) : 1 / 60;
  lastT = now;
  if (touring) tourTick(dt);
  const busy = update(dt, still.matches);
  place();
  frame = visible && (busy || touring) ? requestAnimationFrame(tick) : 0;
}
function go() { if (!frame && visible) { lastT = 0; frame = requestAnimationFrame(tick); } }
function hold() {
  touring = false;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (still.matches || selected || stage.matches(":hover, :focus-within") || ROOT.matches(":focus-within")) return hold();
    touring = true; tourIx = 0; tourClock = 0; setRun(...TOUR[0]); go();
  }, 12000);
}
const forward = () => { hold(); if (ph === 2) { const ix = TOUR.findIndex(([p, w]) => p === pi && w === wi); const nx = TOUR[(ix + 1) % TOUR.length]; setRun(...nx); announce(stepText()); } else setStep(ph + 1); };
const back = () => { hold(); setStep(ph - 1); };
const toTest = () => { hold(); setStep(2); };
const nextPol = () => { hold(); select(null); setRun((pi + 1) % D.POLICIES.length, wi, 0); announce(stepText()); };
const nextWorld = () => { hold(); select(null); setRun(pi, (wi + 1) % D.WORLDS.length, ph === 2 ? 2 : 0); announce(ph === 2 ? "testing on the " + world().name : stepText()); };

new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) go(); }, { rootMargin: "120px 0px" }).observe(stage);
const partAt = (t) => t.closest && t.closest("[data-part]");
stage.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; const g = partAt(e.target); select(g ? g.dataset.part : null); place(); });
stage.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { select(null); place(); } });
stage.addEventListener("click", (e) => { hold(); const g = partAt(e.target); if (!g) { select(null); return place(); } if (e.pointerType !== "mouse") select(selected === g.dataset.part ? null : g.dataset.part); place(); });
stage.addEventListener("keydown", (e) => {
  const keys = { ArrowRight: forward, ArrowDown: forward, " ": forward, Enter: forward, ArrowLeft: back, ArrowUp: back, Home: () => { hold(); setStep(0); }, End: toTest, p: nextPol, P: nextPol, w: nextWorld, W: nextWorld, Escape: () => { hold(); select(null); place(); } };
  if (!keys[e.key] || e.metaKey || e.ctrlKey || e.altKey) return;
  e.preventDefault(); keys[e.key]();
});
prev.addEventListener("click", back);
next.addEventListener("click", forward);
polBtn.addEventListener("click", nextPol);
worldBtn.addEventListener("click", nextWorld);
btn("test").addEventListener("click", toTest);
const ACTS = {
  cell: () => setRun(0, 1, 2),
  pusher: () => setRun(1, 0, 1),
  friction: () => setRun(1, 1, 2),
  mass: () => setRun(1, 3, 2),
  tally: () => setRun(1, 5, 2),
  policy: () => setRun(2, 0, 2),
  world: () => setRun(0, 2, 2),
};
for (const item of items) {
  const id = item.dataset.select;
  item.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { hold(); select(id); place(); } });
  item.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { select(null); place(); } });
  const pick = () => { hold(); select(id); ACTS[D.parts[id].act](); go(); place(); };
  item.addEventListener("click", pick);
  item.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
  item.addEventListener("focus", () => { hold(); select(id); place(); });
  item.addEventListener("blur", () => { select(null); place(); });
}
if (still.matches) setRun(1, 1, 2); else setRun(...TOUR[0]);
update(0, true);
place();
`;

const CSS = "";

const plateBody = k.plateHtml({
  fig: "Fig 30",
  title: "Domain randomization · will it hold off the dials?",
  hint: "→ run · P policy · W world · L labels",
  readout: "press → to train",
  keys: [
    { mark: "lit", label: "Lit: the needles, the chosen policy and world, and each test episode that lands on target" },
    { mark: "flat", label: "Band on a dial: the training range · triangle: the held-out world, hollow when it is outside the band" },
  ],
  caption: `The task, ranges, worlds and success rates are AI 440 Module 3's Sim-to-Real Lab: a fixed policy trained at 1.0× the spec carton, a randomized one trained across friction 0.6–1.6× and mass 0.6–1.8×, and a too-wide one (friction 0.1–3.0×) that never learns. Counts out of 50 come from the Lab's own coverage model, rounded to whole episodes, so they can differ by a point from its percentages; like the Lab, no physics or policy runs here. The pushes are illustrative: on a sticky or heavy carton the push turns it off the target, as in the lecture's worked example; on a slippery one it overshoots. Held-out worlds stand in for reality and share the simulator's blind spots.`,
  body: `<div class="iso-stage" tabindex="0" role="slider" aria-label="Domain randomization test bench. Arrow keys step from ready to training to testing; End jumps to the test; P chooses the policy; W chooses the held-out world; hover or tap a part to read about it." aria-valuemin="0" aria-valuemax="2" aria-valuenow="0" aria-valuetext="ready">${svg}${calloutLayer(W, H)}</div>
<div class="pc-controls"><button type="button" class="pc-btn" data-prev aria-label="Back one step" disabled>←</button><button type="button" class="pc-btn pc-next" data-next><span>Train</span> →</button><button type="button" class="pc-btn" data-test aria-keyshortcuts="End">Test now</button><span class="pc-right"></span><button type="button" class="pc-btn" data-polbtn aria-keyshortcuts="P">Policy: <span>randomized</span></button><button type="button" class="pc-btn" data-worldbtn aria-keyshortcuts="W">World: <span>damp</span></button>${LABELS_BUTTON}${EXPAND_BUTTON}<span class="pc-live" aria-live="polite" data-live></span></div>`,
});

const html = embedHtml({
  slug: "domain-randomizer",
  plate: plateBody,
  parts: partsHtml(PARTS, { tip: "Point at a part, or focus it, to find it in the figure. Click or press Enter to set up a run that shows it." }),
  css: CALLOUT_CSS + CSS,
  task: "Train the fixed policy and test it on the damp carton. Then switch to randomized and test again: where is the damp carton's marker now, and what did the randomized policy give up at home?",
  live,
});
page("domain-randomizer", html, {
  title: "Anatomy of domain randomization",
  lede: "A push-cell test bench with randomizer dials: spin friction and mass to a new draw every training episode, then test on a held-out carton and see whether it falls inside the band the policy trained on.",
  credit: `From AI 440 Module 3, Simulation, Synthetic Data &amp; Sim-to-Real (City University of Seattle, CC BY 4.0). The ranges, worlds and success model are the module's Sim-to-Real Lab.`,
});
