// Anatomy of an MQTT topic tree, for AI 440 Module 1 (Digital Shadows, Twins & Real-Time Pipelines).
//
// A mail-sorting frame for the Floor 3 twin. Four rooms each publish temp, co2 and occupancy to
// building/floor3/<room>/<measure>; every reading is an envelope addressed by its topic path. The
// frame's pigeonholes are laid out like the topic tree, rooms across and measurements down, and each
// one holds the newest reading the twin has for that topic. A topic filter is a set of roller
// shutters: building/floor3/+/temp opens the temperature row (+ is exactly one level),
// building/floor3/r2/# opens room 2's column (# is everything below), building/floor3/+/+ is the
// FloorTwin's own subscription. The broker only delivers what a filter matches.
//
// Under each pigeonhole a freshness gauge shows age_s, the seconds since the newest reading arrived.
// It is full on arrival and empty at 180 s, the course simulator's staleness rule (age > 180 s is
// stale). Silence r2's temperature sensor with the dropout switch, as the simulator's dropout fault
// does, and the gauge runs out: the twin's console then says unknown, not the last number, because
// missing means unknown. When the sensor comes back, the gap in its seq numbers counts what was lost.
//
// As in the simulator, one reading a minute per sensor and time runs fast (a minute in 4 s). The
// readings themselves are illustrative, and envelopes travel slowly enough to watch: the real hop
// takes milliseconds. Topic names co2 and occupancy follow the FloorTwin's state keys.
import { k, EXPAND_BUTTON, embedHtml, partsHtml, page } from "../tools/embed.mjs";
import { calloutLayer, CALLOUT_CSS, CALLOUT_JS, LABELS_BUTTON } from "../tools/callouts.mjs";

// ---------- the model ----------
const ROOMS = ["r1", "r2", "r3", "r4"];
const MEAS = ["temp", "co2", "occupancy"];
const TOPICS = MEAS.flatMap((m) => ROOMS.map((r) => ({ room: r, meas: m, topic: `building/floor3/${r}/${m}` })));
const FILTERS = [
  { f: "building/floor3/+/+", short: "+/+" },
  { f: "building/floor3/+/temp", short: "+/temp" },
  { f: "building/floor3/r2/#", short: "r2/#" },
  { f: "building/floor3/#", short: "#" },
  { f: "building/floor3/r2/temp", short: "r2/temp" },
];
const STALE = 180; // seconds: the simulator's rule, age > 180 s is stale
const PERIOD = 60; // one reading a minute per sensor, as in the simulator
const SPEED = 15; // simulated seconds per real second: a minute in 4 s

// a snapshot at t = 600 s for the static drawing (the thumbnail and the first paint): the page
// replaces it with the live model, which uses the same formulas
const reading0 = (n, t) => {
  const r = n % 4, m = Math.floor(n / 4);
  if (m === 0) return (20.6 + r * 0.45 + 0.5 * Math.sin(t / 420 + r * 1.7)).toFixed(1) + " °C";
  if (m === 1) return Math.round(540 + 60 * r + 120 * Math.sin(t / 330 + r * 1.3)) + " ppm";
  return String(Math.max(0, Math.round(2.4 + 2.4 * Math.sin(t / 520 + r * 2.1)))) + " ppl";
};
const SNAP = TOPICS.map((t, n) => { const k = Math.floor((600 - n * 5) / PERIOD), tp = n * 5 + k * PERIOD; return { v: reading0(n, tp), seq: 1030 + n * 7 + k, age: 600 - tp }; });

// ---------- world ----------
const W = 640, H = 420;
const PLATE = { x: -124, y: -46, w: 246, d: 96, r: 8 };
const PLATE_H = 8, FOOT_H = 5;
const box = (cx, cy, w, d, r = 0.8) => ({ x: cx - w / 2, y: cy - d / 2, w, d, r });
const RACK = { x: -106, y: -38, w: 150, d: 24, r: 1 }, YF = RACK.y + RACK.d, RACK_Z = 4, TOP = 92;
const CX = [-74, -42, -10, 22], ZC = [70, 46, 22];
const HOLE = { w: 24, h: 14, depth: 18 };
const SHELF = { x: -105, y: YF, w: 148, d: 6, r: 0.5, z0: 91, z1: 93 };
const HOPPER = { x: 26, y: -36, w: 18, d: 22, r: 1 }, HOP_Z = 108, SLOT_X = 35;
const BROKER = { x: 62, y: -34, w: 34, d: 26, r: 1.5 }, BROKER_H = 22;
const POST = { x: 89, y: -31, w: 3, d: 3, r: 0.4 }, ARM_Z = [99, 102];
const BOARD = { x: 60, y: 6, w: 48, d: 30, r: 1.5 }, PUCK_X = [67, 78.5, 90, 101.5], PUCK_Y = 17;
const CON = { x: -98, y: 4, w: 136, d: 40, r: 2 }, CON_H = 7, ROW_Y = [8, 16.5, 25], WIN = { w: 22, d: 7 };
const SEL_X = [-86, -68, -50, -32, -14], SEL_Y = 37, TOG_X = 8, TOUT_X = 28;

const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), ...k.boxCorners(RACK, TOP, TOP), [HOPPER.x, HOPPER.y, HOP_Z], [HOPPER.x + HOPPER.w, HOPPER.y + HOPPER.d, HOP_Z], [POST.x + 3, POST.y, ARM_Z[1]]],
  W, H, { pad: 14, azimuth: 62, elevation: 30 },
);

const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const Dt = (points, style) => k.dotsSvg(points, style);
const poly = (pts) => k.pathOf(pts.map(at), true);
const screws = (list, z, size = 0.45) => Dt(list.map(([x, y]) => at([x, y, z])), { size });
const topText = (x, y, z, text, size, tone = "mid", anchor = "start", extra = "") => k.faceTextSvg(k.topMatrix([x, y], z, P, "x"), text, { size, tone, anchor }).replace("<text", `<text${extra}`);
const frontText = (x, y, z, text, size, tone = "mid", anchor = "start", extra = "") => k.faceTextSvg(k.sideMatrix([x, y], z, P, "left"), text, { size, tone, anchor }).replace("<text", `<text${extra}`);
const sideText = (x, y, z, text, size, tone = "mid", anchor = "start") => k.faceTextSvg(k.sideMatrix([x, y], z, P, "right"), text, { size, tone, anchor });
const part = (id, svg) => `<g data-part="${id}">${svg}</g>`;

// ---------- bench ----------
function plate() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
  const byDepth = (pts) => [...pts].sort((a, b) => k.depthOf([...a, 0], P) - k.depthOf([...b, 0], P));
  for (const [x, y] of byDepth(k.corners(PLATE, 22))) {
    out.push(S(k.cylinder(x, y, 8, -PLATE_H - FOOT_H, 1.6, P, 28), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 6, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, P, 28), { tone: "mid" }));
  }
  out.push(S(k.slabOf(PLATE, -PLATE_H, PLATE_H, P, 8, 1.4), { tone: "mid" }));
  out.push(L(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: "lo" }));
  const corners = k.corners(PLATE, 11);
  out.push(L(corners.map(([x, y]) => k.ring(x, y, 2.3, 0, P, 16)).join(""), { tone: "lo" }));
  out.push(Dt(corners.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
  return out.join("");
}

// ---------- the broker: a box on the bench, a conduit up to the hopper ----------
function broker() {
  const out = [], z = BROKER_H, yf = BROKER.y + BROKER.d;
  out.push(S(k.slabOf(BROKER, 0, z, P, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(BROKER, 3, P, 4), { tone: "faint" }) }));
  // vents: closed slots on the front
  for (let i = 0; i < 5; i++) out.push(S(k.slabOf({ x: BROKER.x + 4, y: yf - 0.2, w: 16, d: 0.4, r: 0.2 }, 15.5 - i * 2.4, 1, P, 1), { tone: "lo", crease: "none" }));
  // the activity lamp and its bezel
  out.push(L(k.ring(BROKER.x + 27, yf - 3, 2, z, P, 16), { tone: "lo" }));
  out.push(`<g data-msbrk>${S(k.cylinder(BROKER.x + 27, yf - 3, 1.3, z, 0.8, P, 16), { tone: "mid" })}</g>`);
  out.push(topText(BROKER.x + 3, BROKER.y + 6, z, "mosquitto", 2.6, "mid"));
  out.push(topText(BROKER.x + 3, BROKER.y + 9.4, z, "MQTT BROKER · 1883", 1.6, "lo"));
  out.push(L([0, 1].map((r) => k.lineOnTop([BROKER.x + 3, BROKER.y + 18 + r * 2.4], [BROKER.x + 20, BROKER.y + 18 + r * 2.4], z, P)).join(""), { tone: "faint", free: true }));
  out.push(screws(k.corners(BROKER, 2.2), z, 0.4));
  // the gland and the conduit post
  out.push(S(k.cylinder(POST.x + 1.5, POST.y + 1.5, 2.8, z, 1.6, P, 24), { tone: "mid" }));
  out.push(S(k.slabOf(POST, z + 1.6, ARM_Z[0] - z - 1.6, P, 2, 0.3), { tone: "mid" }));
  return out.join("");
}
// the arm, after the hopper whose side it lands on
function conduitArm() {
  const arm = { x: HOPPER.x + HOPPER.w, y: POST.y, w: POST.x + POST.w - HOPPER.x - HOPPER.w, d: POST.d, r: 0.4 };
  return S(k.slabOf({ x: arm.x, y: arm.y - 0.8, w: 1.6, d: arm.d + 1.6, r: 0.3 }, ARM_Z[0] - 0.8, ARM_Z[1] - ARM_Z[0] + 1.6, P, 1), { tone: "mid" }) +
    S(k.slabOf(arm, ARM_Z[0], ARM_Z[1] - ARM_Z[0], P, 2, 0.3), { tone: "mid" });
}

// ---------- sensors ----------
function sensors() {
  const out = [], z = 4;
  out.push(S(k.slabOf(BOARD, 0, z, P, 4, 0.5), { tone: "mid", inner: L(k.sideSeam(BOARD, 1.5, P, 4), { tone: "faint" }) }));
  PUCK_X.forEach((x, r) => {
    out.push(S(k.cylinder(x, PUCK_Y, 4.2, z, 3.4, P, 32, 0.4), { tone: "mid" }));
    MEAS.forEach((m, j) => out.push(`<g data-msled="${j * 4 + r}">${S(k.cylinder(x - 2 + j * 2, PUCK_Y, 0.75, z + 3.4, 0.5, P, 12), { tone: "lo" })}</g>`));
    out.push(topText(x, PUCK_Y + 8.2, z, ROOMS[r], 1.8, "mid", "middle"));
  });
  out.push(topText(BOARD.x + 3, BOARD.y + 26.4, z, "SENSORS · simulate.py", 1.7, "lo"));
  out.push(screws(k.corners(BOARD, 2), z, 0.4));
  // the cable to the broker
  out.push(k.wireSvg(at([PUCK_X[1] + 6, BOARD.y + 2, z]), at([PUCK_X[1] + 6, BROKER.y + BROKER.d, 5]), { tone: "lo", size: 0.9 }));
  return out.join("");
}

// ---------- the sorting frame ----------
function rackBody() {
  const out = [];
  out.push(S(k.slabOf({ x: RACK.x - 3, y: RACK.y - 3, w: RACK.w + 6, d: RACK.d + 6, r: 1.5 }, 0, RACK_Z, P, 4, 0.5), { tone: "lo" }));
  out.push(S(k.slabOf(RACK, RACK_Z, TOP - RACK_Z, P, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(RACK, RACK_Z + 3, P, 4), { tone: "faint" }) }));
  // row names on the front, column names on the top
  MEAS.forEach((m, j) => out.push(frontText(RACK.x + 3, YF, ZC[j] + 0.8, m, m.length > 5 ? 2.2 : 2.6, "mid")));
  ROOMS.forEach((r, i) => out.push(topText(CX[i], RACK.y + 9, TOP, r, 3, "mid", "middle")));
  out.push(topText(RACK.x + 4, RACK.y + 5, TOP, "building/floor3", 2.2, "lo"));
  out.push(screws(k.corners(RACK, 2), TOP, 0.4));
  // a maker's plate on the side
  const sx = RACK.x + RACK.w, sy0 = RACK.y + 4, sy1 = YF - 4, z0 = 30, z1 = 44;
  out.push(S({ ...k.slabOf({ x: sx, y: sy0, w: 0.5, d: sy1 - sy0, r: 0.2 }, z0, z1 - z0, P, 1) }, { tone: "mid", crease: "none" }));
  out.push(sideText(sx + 0.5, sy1 - 1.6, z1 - 3.2, "FloorTwin", 2.4, "mid"));
  out.push(sideText(sx + 0.5, sy1 - 1.6, z1 - 6, "twin/floor.py", 1.6, "lo"));
  out.push(L([0, 1, 2].map((r) => k.segment([sx + 0.5, sy1 - 1.6, z0 + 6 - r * 1.8], [sx + 0.5, sy0 + 1.6, z0 + 6 - r * 1.8], P)).join(""), { tone: "faint", free: true }));
  out.push(Dt([[sy0 + 1, z1 - 1], [sy1 - 1, z1 - 1], [sy0 + 1, z0 + 1], [sy1 - 1, z0 + 1]].map(([y, z]) => at([sx + 0.5, y, z])), { size: 0.35 }));
  // the filter plate on the header, under the shelf
  const pz0 = 82.2, pz1 = 87.6;
  out.push(S(k.slabOf({ x: -88, y: YF, w: 124, d: 0.6, r: 0.3 }, pz0, pz1 - pz0, P, 2), { tone: "mid", crease: "none" }));
  out.push(frontText(-85.5, YF + 0.6, pz0 + 1.8, "SUBSCRIBE", 1.7, "lo"));
  out.push(frontText(-71, YF + 0.6, pz0 + 1.8, FILTERS[0].f, 3, "hi", "start", " data-mspat"));
  out.push(Dt([[-86.6, pz1 - 1.2], [34.6, pz1 - 1.2], [-86.6, pz0 + 1.2], [34.6, pz0 + 1.2]].map(([x, z]) => at([x, YF + 0.6, z])), { size: 0.3 }));
  return out.join("");
}

// one pigeonhole's opening, with what can be seen inside: back wall, floor, left wall, the card
function holeInside(i, j, n) {
  const x0 = CX[i] - HOLE.w / 2, x1 = CX[i] + HOLE.w / 2, z0 = ZC[j] - HOLE.h / 2, z1 = ZC[j] + HOLE.h / 2, yb = YF - HOLE.depth;
  const open = [[x0, YF, z0], [x1, YF, z0], [x1, YF, z1], [x0, YF, z1]];
  const out = [`<clipPath id="ms-hole-${n}"><path d="${poly(open)}"/></clipPath><g clip-path="url(#ms-hole-${n})">`];
  out.push(`<path class="ms-back" style="fill:var(--anatomy-shade-0)" d="${poly(open.map(([x, , z]) => [x, yb, z]))}"/>`);
  out.push(`<path class="ms-floor" style="fill:var(--anatomy-shade-2)" d="${poly([[x0, YF, z0], [x1, YF, z0], [x1, yb, z0], [x0, yb, z0]])}"/>`);
  out.push(`<path class="ms-wall" style="fill:var(--anatomy-shade-1)" d="${poly([[x0, YF, z0], [x0, yb, z0], [x0, yb, z1], [x0, YF, z1]])}"/>`);
  out.push(L(k.pathOf([[x1, yb, z0], [x0, yb, z0], [x0, yb, z1]].map(at)) + k.segment([x0, yb, z0], [x0, YF, z0], P), { tone: "faint" }));
  // the card: the newest reading of this topic, standing in the hole
  const cy = YF - 6.6, cz0 = z0, cz1 = z0 + 8.4, cx0 = x0 + 3;
  out.push(`<g data-mscard="${n}">`);
  out.push(S(k.slabOf({ x: cx0, y: cy, w: 14, d: 0.6, r: 0.15 }, cz0, cz1 - cz0, P, 1), { tone: "hi", crease: "none" }));
  out.push(frontText(cx0 + 7, cy + 0.6, cz0 + 4.6, SNAP[n].v, 2.5, "hi", "middle", ` data-msv="${n}"`));
  out.push(frontText(cx0 + 7, cy + 0.6, cz0 + 1.6, "seq " + SNAP[n].seq, 1.4, "lo", "middle", ` data-msq="${n}"`));
  out.push(`</g></g>`);
  out.push(L(poly(open), { tone: "lo" }));
  return out.join("");
}
function housing(i, j, n) {
  const z0 = ZC[j] + HOLE.h / 2, hb = { x: CX[i] - 13.5, y: YF, w: 27, d: 3.2, r: 0.6 };
  const t = TOPICS[n];
  return S(k.slabOf(hb, z0, 3.6, P, 2, 0.3), { tone: "mid" }) +
    frontText(CX[i], YF + 3.2, z0 + 1.1, t.room + "/" + t.meas, 1.7, "mid", "middle") +
    Dt([at([hb.x + 1.4, YF + 3.2, z0 + 1.8]), at([hb.x + hb.w - 1.4, YF + 3.2, z0 + 1.8])], { size: 0.3 });
}
function gauge(i, j, n) {
  const x0 = CX[i] - 12, z0 = ZC[j] - 11.6, z1 = ZC[j] - 9.2;
  const ticks = [1, 2].map((q) => k.segment([x0 + 24 * (q / 3), YF + 0.42, z0], [x0 + 24 * (q / 3), YF + 0.42, z1], P)).join("");
  return S(k.slabOf({ x: x0, y: YF, w: 24, d: 0.4, r: 0.15 }, z0, z1 - z0, P, 1), { tone: "lo", crease: "none" }) +
    `<path class="ms-fill" style="fill:var(--anatomy-mid)" data-msfill="${n}" d="${poly([[x0 + 0.3, YF + 0.41, ZC[j] - 11.3], [x0 + 0.3 + 23.4 * (1 - SNAP[n].age / STALE), YF + 0.41, ZC[j] - 11.3], [x0 + 0.3 + 23.4 * (1 - SNAP[n].age / STALE), YF + 0.41, ZC[j] - 9.5], [x0 + 0.3, YF + 0.41, ZC[j] - 9.5]])}"/>` + L(ticks, { tone: "lo" });
}
function shelf() {
  const out = [];
  for (const x of [RACK.x + 1, RACK.x + RACK.w - 2.6]) out.push(S(k.slabOf({ x, y: YF, w: 1.6, d: SHELF.d - 0.5, r: 0.2 }, SHELF.z0 - 4, 4, P, 1), { tone: "mid" }));
  out.push(S(k.slabOf(SHELF, SHELF.z0, SHELF.z1 - SHELF.z0, P, 2, 0.3), { tone: "mid" }));
  out.push(L(k.lineOnTop([SHELF.x, YF + 1.2], [SHELF.x + SHELF.w, YF + 1.2], SHELF.z1, P), { tone: "faint" }));
  return out.join("");
}
function hopper() {
  const out = [], z = HOP_Z;
  out.push(S(k.slabOf(HOPPER, TOP, z - TOP, P, 4, 0.5), { tone: "mid", inner: L(k.sideSeam(HOPPER, z - 3, P, 4), { tone: "faint" }) }));
  out.push(S(k.slabOf({ x: SLOT_X - 8, y: YF - 0.2, w: 16, d: 0.4, r: 0.2 }, SHELF.z1, 11, P, 1), { tone: "lo", crease: "none" }));
  out.push(topText(HOPPER.x + HOPPER.w / 2, HOPPER.y + 8, z, "FROM", 1.7, "lo", "middle"));
  out.push(topText(HOPPER.x + HOPPER.w / 2, HOPPER.y + 11, z, "BROKER", 1.7, "lo", "middle"));
  out.push(screws(k.corners(HOPPER, 1.8), z, 0.35));
  return out.join("");
}

// ---------- the twin's console ----------
function consoleBody() {
  const out = [], z = CON_H;
  out.push(S(k.slabOf(CON, 0, z, P, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(CON, 2.4, P, 4), { tone: "faint" }) }));
  out.push(frontText(CON.x + 4, CON.y + CON.d, 4.4, "TWIN STATE · twin/floor3/<room>/state", 2, "lo"));
  ROOMS.forEach((r, i) => out.push(topText(CX[i], CON.y + 3.1, z, r, 1.6, "lo", "middle")));
  MEAS.forEach((m, j) => {
    out.push(topText(CON.x + 2.2, ROW_Y[j] + 4.4, z, m === "occupancy" ? "occ." : m, 1.6, "lo"));
    CX.forEach((cx, i) => {
      const n = j * 4 + i, x = cx - WIN.w / 2, y = ROW_Y[j];
      out.push(`<g data-mswin="${n}">${S(k.slabOf({ x, y, w: WIN.w, d: WIN.d, r: 0.5 }, z, 0.4, P, 2), { tone: "lo", crease: "none" })}</g>`);
      out.push(topText(x + 1.4, y + 4.9, z + 0.4, SNAP[n].v.split(" ")[0], 2.5, "mid", "start", ` data-msw="${n}"`));
      out.push(topText(x + WIN.w - 1.2, y + 4.9, z + 0.4, SNAP[n].age + " s", 1.5, "lo", "end", ` data-msa="${n}"`));
    });
  });
  // the filter selector
  out.push(L(k.lineOnTop([CON.x, SEL_Y - 4], [CON.x + CON.w, SEL_Y - 4], z, P), { tone: "faint" }));
  out.push(topText(CON.x + 2.2, SEL_Y + 0.6, z, "FILTER", 1.4, "lo"));
  FILTERS.forEach((f, i) => {
    const x = SEL_X[i];
    out.push(L(k.ring(x, SEL_Y, 2.4, z, P, 16), { tone: "faint" }));
    out.push(`<g data-mssel="${i}">${S(k.cylinder(x, SEL_Y, 1.6, z, 0.9, P, 16), { tone: "mid" })}</g>`);
    out.push(topText(x, SEL_Y + 4.6, z, f.short, 1.6, "lo", "middle"));
  });
  out.push(topText(TOUT_X, SEL_Y - 0.6, z, "STALE AFTER", 1.4, "lo", "middle"));
  out.push(topText(TOUT_X, SEL_Y + 2.4, z, "180 s", 2.2, "mid", "middle"));
  out.push(screws(k.corners(CON, 2.2), z, 0.4));
  return out.join("");
}
function dropSwitch() {
  const z = CON_H, slot = box(TOG_X, SEL_Y, 12, 4, 1);
  return S(k.slabOf(slot, z, 0.5, P, 2), { tone: "lo", crease: "none" }) +
    L(k.lineOnTop([TOG_X - 3.5, SEL_Y], [TOG_X + 3.5, SEL_Y], z + 0.5, P), { tone: "faint" }) + screws([[TOG_X - 3.5, SEL_Y], [TOG_X + 3.5, SEL_Y]], z + 0.5, 0.35) +
    topText(TOG_X, SEL_Y + 4.6, z, "DROPOUT r2/temp", 1.5, "lo", "middle", " data-msdl") +
    `<g data-msknob>${S(k.slabOf(box(TOG_X - 3.5, SEL_Y, 3.6, 5, 0.8), z + 0.5, 1.8, P, 2, 0.3), { tone: "hi" })}</g>`;
}

// ---------- assemble ----------
const holes = [];
MEAS.forEach((m, j) => CX.forEach((cx, i) => {
  const n = j * 4 + i;
  holes.push(part("rack", holeInside(i, j, n)), `<g data-part="shutters" data-msshut="${n}"></g>`, part("rack", housing(i, j, n)), part("gauges", gauge(i, j, n)));
}));
const FIGURE_LABEL = `A mail-sorting frame for a digital twin of one office floor. On the bench, four room sensors (r1 to r4) each publish temperature, CO2 and occupancy readings to an MQTT broker. A conduit carries the messages up to a hopper on top of the frame, where each reading comes out as an envelope addressed by its topic path, building/floor3/room/measurement. The frame has twelve pigeonholes laid out like the topic tree, rooms across and measurements down; each holds the newest card for its topic, and a gauge under it runs down as that reading ages, empty at 180 seconds. Roller shutters are the subscription: a topic filter with + or # opens the pigeonholes it matches. On a console in front, the twin shows each room's value, or unknown when the reading is older than 180 seconds or missing; a switch silences room 2's temperature sensor.`;

const BODY = [
  plate(),
  part("broker", broker()),
  part("rack", rackBody()),
  ...holes,
  part("rack", shelf()),
  part("broker", hopper() + conduitArm()),
  part("sensors", sensors()),
  `<g data-msenv></g>`,
  part("console", consoleBody()),
  part("drop", dropSwitch()),
];
const svg = k.figureSvg({ width: W, height: H, label: FIGURE_LABEL, body: BODY });

// ---------- parts ----------
const PARTS = [
  { id: "sensors", act: 0, title: "Sensors", fact: "4 rooms × temp, co2, occupancy · one topic each", text: "Four rooms, three sensors each. Every reading goes to its own topic, building/floor3/<room>/<measure>, carrying its own timestamp and sequence number. A sensor never knows who is listening, which is why you can add a dashboard or a twin without touching sensor code. The sensors publish all twelve topics whatever anyone subscribes to." },
  { id: "broker", act: 0, title: "The broker", fact: "Mosquitto · delivers only what a filter matches", text: "Mosquitto takes every message and delivers a copy to each client whose subscription matches its topic. Here the frame is one client, the FloorTwin; topics it didn't subscribe to never reach it. At QoS 0 a message can be lost and at QoS 1 it can arrive twice, so the seq number is how the twin notices." },
  { id: "rack", act: 0, title: "Pigeonholes: the topic tree", fact: "topics are paths · one pigeonhole per topic", text: "Topics are paths, so the twelve topics form a tree: building, floor3, then a room, then a measurement. The pigeonholes are that tree laid flat, rooms across and measurements down. Each holds the card the twin keeps for that topic: the newest value, its seq, and when it arrived." },
  { id: "shutters", act: 1, title: "Shutters: the topic filter", fact: "+ matches one level · # matches everything below", text: "A subscription is a topic filter, and the shutters are its mask. + stands for exactly one level: building/floor3/+/temp is every room's temperature. # stands for everything below: building/floor3/# is the whole floor. FloorTwin subscribes to building/floor3/+/+, and a filter with no wildcard matches one topic." },
  { id: "gauges", act: 5, title: "Freshness gauges: age_s", fact: "age_s · seconds since the newest reading arrived", text: "Each gauge is full when a reading arrives and runs down as it ages, empty at 180 s, the age the course simulator calls stale. The marks are at 60 s and 120 s. A sensor that sends every minute keeps its gauge above the first mark; a stuck sensor keeps it full too, because a stuck value still arrives." },
  { id: "console", act: 5, title: "Twin state: unknown, not stale", fact: "age > 180 s → unknown · missing means unknown", text: "The console is what the twin reports for each room. Past 180 s with nothing new, it says unknown instead of the last number: the old value would look like a calm, current reading. A pigeonhole that was just subscribed and has no card yet is unknown too, until its first reading arrives." },
  { id: "drop", act: 5, title: "Dropout switch", fact: "silences r2/temp · seq gap = readings lost", text: "Silences room 2's temperature sensor, like the simulator's dropout fault. Nothing arrives, so nothing looks wrong at first; the gauge just runs down. Turn it back on and the next card's seq jumps, and the gap counts the readings that never came." },
];

const DATA = {
  P, W, H, YF, CX, ZC, HOLE, SHELF, SLOT_X, STALE, PERIOD, SPEED,
  topics: TOPICS, filters: FILTERS,
  parts: Object.fromEntries(PARTS.map(({ id, act, fact }) => [id, { act, fact }])),
  callAt: {
    pat: at([-10, YF + 0.6, 84.9]),
    board: at([PUCK_X[1], PUCK_Y, 7.4]),
    win: TOPICS.map((t, n) => at([CX[n % 4] + 6, ROW_Y[Math.floor(n / 4)] + 5.6, CON_H + 0.4])),
    gauge: TOPICS.map((t, n) => at([CX[n % 4] + 12, YF + 0.4, ZC[Math.floor(n / 4)] - 10.4])),
  },
};

const live = `
${CALLOUT_JS}
const D = ${JSON.stringify(DATA)};
const stage = ROOT.querySelector(".iso-stage");
const co = Callouts(stage, D.W, D.H);
const readout = ROOT.querySelector("[data-readout]");
const liveText = ROOT.querySelector("[data-live]");
const items = [...ROOT.querySelectorAll("[data-select]")];
const btn = (n) => ROOT.querySelector("[data-" + n + "]");
const prev = btn("prev"), next = btn("next"), dropBtn = btn("drop");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const q = (s) => stage.querySelector(s);
const all = (s, key) => { const o = {}; for (const e of stage.querySelectorAll(s)) o[e.dataset[key]] = e; return o; };
const shutEls = all("[data-msshut]", "msshut"), fills = all("[data-msfill]", "msfill"), cards = all("[data-mscard]", "mscard");
const vals = all("[data-msv]", "msv"), seqs = all("[data-msq]", "msq"), wins = all("[data-mswin]", "mswin"), winV = all("[data-msw]", "msw"), winA = all("[data-msa]", "msa");
const leds = all("[data-msled]", "msled"), sels = all("[data-mssel]", "mssel");
const envEl = q("[data-msenv]"), patEl = q("[data-mspat]"), knob = q("[data-msknob]"), dropLabel = q("[data-msdl]"), brkLamp = q("[data-msbrk]");
const groups = [...stage.querySelectorAll("[data-part]")];
const E = { x: iso([1, 0, 0], D.P), o: iso([0, 0, 0], D.P) };
const setT = (el, x) => { const dx = (E.x[0] - E.o[0]) * x, dy = (E.x[1] - E.o[1]) * x; const t = Math.abs(x) < 0.005 ? "" : "translate(" + dx.toFixed(2) + " " + dy.toFixed(2) + ")"; if (el._t !== t) { el._t = t; t ? el.setAttribute("transform", t) : el.removeAttribute("transform"); } };
const setLit = (el, on) => { const s = el.querySelector(".iso-solid") || el; if (!!s._lit === !!on) return; s._lit = !!on; if (on) s.setAttribute("data-lit", ""); else s.removeAttribute("data-lit"); };
const setText = (el, t) => { if (el.textContent !== t) el.textContent = t; };
const setTone = (el, t) => { if (el.getAttribute("data-tone") !== t) el.setAttribute("data-tone", t); };
const setAttr = (el, a, v) => { if (el.getAttribute(a) !== v) el.setAttribute(a, v); };
const follow = (x, target, rate, dt) => { const nx = target + (x - target) * Math.exp(-rate * dt); return Math.abs(nx - target) < 0.004 ? target : nx; };
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
function announce(text) { if (liveText.textContent !== text) liveText.textContent = text; }
const P2 = (pts) => pathOf(pts.map((p) => iso(p, D.P)), true);

// ---------- topics, filters and readings ----------
function matches(filter, topic) {
  const f = filter.split("/"), t = topic.split("/");
  for (let i = 0; i < f.length; i++) {
    if (f[i] === "#") return true;
    if (i >= t.length) return false;
    if (f[i] !== "+" && f[i] !== t[i]) return false;
  }
  return f.length === t.length;
}
const N = D.topics.length, R2T = 1; // building/floor3/r2/temp
const offset = (n) => n * 5; // the twelve sensors take turns, five seconds apart
const reading = (n, t) => {
  const r = n % 4, m = Math.floor(n / 4);
  if (m === 0) return (20.6 + r * 0.45 + 0.5 * Math.sin(t / 420 + r * 1.7)).toFixed(1) + " °C";
  if (m === 1) return Math.round(540 + 60 * r + 120 * Math.sin(t / 330 + r * 1.3)) + " ppm";
  return String(Math.max(0, Math.round(2.4 + 2.4 * Math.sin(t / 520 + r * 2.1)))) + " ppl";
};
const shortVal = (v) => v.replace(" °C", "").replace(" ppm", "").replace(" ppl", "");
const seqOf = (n, k) => 1030 + n * 7 + k;

// state: what the twin holds per topic, and the envelopes on their way
let fi = 0, dropout = false, simT = 600, dropFrom = null;
const hole = Array.from({ length: N }, () => ({ sub: false, card: null, flash: 0, s: 1, key: "", gap: null }));
const led = new Float32Array(N);
let envs = [], lastPub = null, brk = 0, lastSent = null;
const sub = (n) => matches(D.filters[fi].f, D.topics[n].topic);
// fill the frame as if it had been running: the newest reading of every subscribed topic
function prime() {
  for (let n = 0; n < N; n++) {
    const h = hole[n];
    h.sub = sub(n);
    h.card = null;
    if (!h.sub) continue;
    const k = Math.floor((simT - offset(n)) / D.PERIOD), tp = offset(n) + k * D.PERIOD;
    if (dropout && n === R2T && dropFrom !== null) { const k0 = Math.floor((dropFrom - offset(n)) / D.PERIOD); const t0 = offset(n) + k0 * D.PERIOD; h.card = { v: reading(n, t0), seq: seqOf(n, k0), at: t0 }; }
    else h.card = { v: reading(n, tp), seq: seqOf(n, k), at: tp };
  }
}

// ---------- an envelope's trip: out of the hopper, along the shelf, off it, down, in ----------
const SPD = 150, DROP = 120;
function legs(n) {
  const cx = D.CX[n % 4], zc = D.ZC[Math.floor(n / 4)], ys = D.YF + 3, yd = D.YF + 8.5, z0 = D.SHELF.z1;
  return [
    { d: 0.22, from: [D.SLOT_X, D.YF - 1, z0], to: [D.SLOT_X, ys, z0], eased: true },
    { d: Math.abs(D.SLOT_X - cx) / SPD, from: [D.SLOT_X, ys, z0], to: [cx, ys, z0] },
    { d: 0.16, from: [cx, ys, z0], to: [cx, yd, z0], eased: true },
    { d: (z0 - (zc - 4.5)) / DROP, from: [cx, yd, z0], to: [cx, yd, zc - 4.5] },
    { d: 0.32, from: [cx, yd, zc - 4.5], to: [cx, D.YF - 0.5, zc - 4.5], eased: true },
  ];
}
function envPos(e) {
  let t = e.age;
  for (let i = 0; i < e.legs.length; i++) {
    const g = e.legs[i];
    if (t <= g.d || i === e.legs.length - 1) {
      const u = g.d ? Math.min(1, t / g.d) : 1, w = g.eased ? ease(u) : u;
      return { p: g.from.map((a, j) => a + (g.to[j] - a) * w), leg: i, u };
    }
    t -= g.d;
  }
}
const tripOf = (e) => e.legs.reduce((s, g) => s + g.d, 0);
function envSvg(e) {
  const { p, leg, u } = envPos(e);
  const [x, y, z] = p, yf = y + 0.4;
  let a = leg === 0 ? ease(Math.min(1, u * 1.6)) : leg === 4 ? 1 - ease(Math.max(0, (u - 0.35) / 0.65)) : 1;
  if (e.gone !== undefined) a *= 1 - ease(e.gone / 0.3);
  if (a <= 0.01) return "";
  const t = D.topics[e.n];
  let s = solidSvg(slabOf({ x: x - 7, y: y - 0.4, w: 14, d: 0.8, r: 0.2 }, z, 9, D.P, 1), { tone: "hi", lit: true, crease: "none" });
  s += lineSvg(pathOf([[x - 6.95, yf, z + 8.95], [x, yf, z + 5], [x + 6.95, yf, z + 8.95]].map((q) => iso(q, D.P))), { tone: "mid" });
  s += faceTextSvg(sideMatrix([x, yf], z + 2.2, D.P, "left"), t.room + "/" + t.meas, { size: 1.6, tone: "hi", anchor: "middle" });
  return a < 0.99 ? '<g opacity="' + a.toFixed(2) + '">' + s + "</g>" : s;
}

// ---------- shutters, built in the page as they roll ----------
function shutterSvg(n, s) {
  if (s < 0.02) return "";
  const cx = D.CX[n % 4], zc = D.ZC[Math.floor(n / 4)], zt = zc + D.HOLE.h / 2, zb = zt - (D.HOLE.h + 0.4) * s, x0 = cx - 12.6, x1 = cx + 12.6, yf = D.YF + 0.7;
  let slats = "";
  for (let z = zt - 1.6; z > zb + 1.6; z -= 1.6) slats += pathOf([iso([x0, yf, z], D.P), iso([x1, yf, z], D.P)]);
  let out = solidSvg(slabOf({ x: x0, y: D.YF, w: x1 - x0, d: 0.7, r: 0.1 }, zb, zt - zb, D.P, 1), { tone: "mid", crease: "none", inner: slats ? lineSvg(slats, { tone: "faint" }) : "" });
  out += solidSvg(slabOf({ x: x0, y: D.YF, w: x1 - x0, d: 1.4, r: 0.3 }, zb, Math.min(1.2, zt - zb), D.P, 1), { tone: "mid" });
  return out;
}
function gaugePath(n, f) {
  if (f <= 0.005) return "";
  const cx = D.CX[n % 4], zc = D.ZC[Math.floor(n / 4)], x0 = cx - 11.7, z0 = zc - 11.3, z1 = zc - 9.5, y = D.YF + 0.41;
  return P2([[x0, y, z0], [x0 + 23.4 * f, y, z0], [x0 + 23.4 * f, y, z1], [x0, y, z1]]);
}

// ---------- the clock ----------
function setFilter(i) {
  fi = (i + D.filters.length) % D.filters.length;
  for (let n = 0; n < N; n++) {
    const now = sub(n), h = hole[n];
    if (h.sub && !now) h.card = null; // unsubscribed: the twin stops tracking it
    if (!h.sub && now) h.card = null; // newly subscribed: nothing until the next reading
    h.sub = now;
  }
  for (const e of envs) if (!sub(e.n) && e.gone === undefined) e.gone = 0;
  setText(patEl, D.filters[fi].f);
}
function setDropout(on) {
  dropout = on;
  if (on) dropFrom = simT;
  else dropFrom = null;
}
function advance(dt) {
  const t0 = simT, t1 = simT + dt * D.SPEED;
  for (let n = 0; n < N; n++) {
    const off = offset(n);
    for (let k = Math.floor((t0 - off) / D.PERIOD) + 1; off + k * D.PERIOD <= t1; k++) {
      const tp = off + k * D.PERIOD;
      if (dropout && n === R2T) continue; // the sensor is silent; its seq still counts on
      led[n] = 0.35;
      brk = 0.25;
      if (hole[n].sub) envs.push({ n, v: reading(n, tp), seq: seqOf(n, k), age: (t1 - tp) / D.SPEED, legs: legs(n) });
    }
  }
  simT = t1;
  for (const e of envs) { e.age += dt; if (e.gone !== undefined) e.gone += dt; }
  const keep = [];
  for (const e of envs) {
    if (e.gone !== undefined) { if (e.gone < 0.3) keep.push(e); continue; }
    if (e.age >= tripOf(e)) {
      const h = hole[e.n];
      if (h.sub) {
        const prevSeq = h.card ? h.card.seq : null;
        h.gap = prevSeq !== null && e.seq - prevSeq > 1 ? { from: prevSeq, to: e.seq, until: simT + 150 } : h.gap;
        h.card = { v: e.v, seq: e.seq, at: simT };
        h.flash = 0.6;
        lastSent = e.n;
      }
    } else keep.push(e);
  }
  envs = keep;
}

// ---------- update ----------
function status(n) {
  const h = hole[n];
  if (!h.sub) return "off";
  if (!h.card) return "none";
  return simT - h.card.at > D.STALE ? "stale" : "ok";
}
function update(dt, calm) {
  if (!calm) advance(dt);
  for (let n = 0; n < N; n++) {
    const h = hole[n], st = status(n);
    h.s = calm ? (h.sub ? 0 : 1) : follow(h.s, h.sub ? 0 : 1, 5, dt);
    const key = h.s.toFixed(3);
    if (h.key !== key) { h.key = key; shutEls[n].innerHTML = shutterSvg(n, h.s); }
    const age = h.card ? simT - h.card.at : null;
    setAttr(fills[n], "d", h.sub && h.card ? gaugePath(n, Math.max(0, 1 - age / D.STALE)) : "");
    if (h.sub && h.card && age > 120) fills[n].setAttribute("data-low", ""); else fills[n].removeAttribute("data-low");
    cards[n].style.display = h.card && h.s < 0.98 ? "" : "none";
    if (h.card) { setText(vals[n], h.card.v); setText(seqs[n], "seq " + h.card.seq); }
    h.flash = Math.max(0, h.flash - dt);
    setLit(cards[n], h.flash > 0 && !calm);
    // what the twin reports
    setText(winV[n], st === "off" ? "—" : st === "ok" ? shortVal(h.card.v) : "unknown");
    setTone(winV[n], st === "ok" || st === "off" ? "mid" : "hi");
    setText(winA[n], st === "off" ? "" : age === null ? "no data" : Math.round(age) + " s");
    setLit(wins[n], st === "stale");
    led[n] = Math.max(0, led[n] - dt);
    setLit(leds[n], led[n] > 0 && !calm);
  }
  brk = Math.max(0, brk - dt);
  setLit(brkLamp, brk > 0 && !calm);
  envs.sort((a, b) => envPos(a).p[1] - envPos(b).p[1] || envPos(a).p[0] - envPos(b).p[0]);
  const svg = calm ? "" : envs.map(envSvg).join("");
  if (envEl._s !== svg) { envEl._s = svg; envEl.innerHTML = svg; }
  D.filters.forEach((f, i) => setLit(sels[i], i === fi));
  knobK = calm ? (dropout ? 1 : 0) : follow(knobK, dropout ? 1 : 0, 6, dt);
  setT(knob, 7 * ease(knobK));
  setTone(dropLabel, dropout ? "hi" : "lo");
}
let knobK = 0;

// ---------- words ----------
const subCount = () => hole.filter((h) => h.sub).length;
function wild(f) {
  if (f.includes("#")) return "# matches everything below";
  if (f.includes("+")) return "+ matches one level";
  return "no wildcard: one topic";
}
function readoutText() {
  if (selected) return D.parts[selected].fact;
  const h = hole[R2T], st = status(R2T);
  if (st === "stale") return "r2/temp " + Math.round(simT - h.card.at) + " s old · unknown";
  return D.filters[fi].short + " · " + subCount() + " of " + N + " topics";
}
function labels() {
  const A = D.callAt, narrow = stage.clientWidth < 520;
  const put = (id, at, [lx, ly], side, text, more) => co.put(id, { at, dx: lx - at[0], dy: ly - at[1], side, text, ...more });
  co.begin();
  put("pat", A.pat, [626, 34], "left", narrow ? D.filters[fi].short + " · " + wild(D.filters[fi].f).replace(" matches ", " = ") : "subscribed to " + D.filters[fi].f + " · " + wild(D.filters[fi].f), { strong: true });
  const h = hole[R2T], st = status(R2T);
  if (h.sub && h.card) {
    const age = simT - h.card.at;
    if (st === "stale") {
      put("gauge", A.gauge[R2T], [14, 150], "right", "r2/temp: " + Math.round(age) + " s, past 180 s", { strong: true });
      put("win", A.win[R2T], [14, 392], "right", narrow ? "unknown, not " + h.card.v : "twin says unknown, not the stale " + h.card.v, { strong: true });
    } else if (dropout && age > 70) put("gauge", A.gauge[R2T], [14, 150], "right", "r2/temp quiet · " + Math.round(age) + " s old", {});
    else if (h.gap && simT < h.gap.until) put("gauge", A.gauge[R2T], [14, 150], "right", "back · seq " + h.gap.from + " → " + h.gap.to + ": " + (h.gap.to - h.gap.from - 1) + " lost", { strong: true });
  }
  if (!dropout && subCount() < N) put("board", A.board, [626, 300], "left", "all 12 topics still publish", { minor: true });
  co.end();
}
function place() { setText(readout, readoutText()); labels(); }
function controls() {
  next.querySelector("span").textContent = D.filters[fi].short;
  setText(patEl, D.filters[fi].f);
  dropBtn.setAttribute("aria-pressed", String(dropout));
  stage.setAttribute("aria-valuetext", D.filters[fi].f + (dropout ? ", r2/temp silent" : ""));
}

let selected = null;
function select(id) {
  if (selected === id) return;
  selected = id;
  for (const g of groups) { if (id && g.dataset.part === id) g.setAttribute("data-on", ""); else g.removeAttribute("data-on"); }
  if (id) stage.setAttribute("data-focus", ""); else stage.removeAttribute("data-focus");
  for (const item of items) { if (item.dataset.select === id) item.setAttribute("data-on", ""); else item.removeAttribute("data-on"); }
  if (id) announce(D.parts[id].fact);
}

// ---------- loop, tour and input ----------
// the tour: FloorTwin's filter, one wildcard at a time, one topic, then the dropout and its return
const TOUR = [[0, 0, 9], [1, 0, 8], [2, 0, 8], [3, 0, 7], [4, 0, 7], [1, 1, 19], [1, 0, 7]];
let touring = !still.matches, tourIx = 0, tourClock = 0, idleTimer = 0, visible = false, frame = 0, lastT = 0;
function setScene(f, d) { if (f !== fi) setFilter(f); if (!!d !== dropout) setDropout(!!d); controls(); }
function tourTick(dt) {
  tourClock += dt;
  if (tourClock > TOUR[tourIx][2]) { tourClock = 0; tourIx = (tourIx + 1) % TOUR.length; setScene(TOUR[tourIx][0], TOUR[tourIx][1]); }
}
function tick(now) {
  const dt = lastT ? Math.min((now - lastT) / 1000, 1 / 30) : 1 / 60;
  lastT = now;
  if (touring) tourTick(dt);
  update(dt, still.matches);
  place();
  frame = visible && !still.matches ? requestAnimationFrame(tick) : 0;
}
function go() { if (!frame && visible) { lastT = 0; frame = requestAnimationFrame(tick); } }
function calmPose() {
  // one still frame: every room's temperature, with r2's sensor silent past the limit
  setScene(1, 1);
  simT = 600; dropFrom = 600 - 194 - 1; prime();
  hole[R2T].card.at = simT - 194;
  update(0, true); place();
}
function hold() {
  touring = false;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (still.matches || selected || stage.matches(":hover, :focus-within") || ROOT.matches(":focus-within")) return hold();
    touring = true; tourIx = 0; tourClock = 0; setScene(TOUR[0][0], TOUR[0][1]); go();
  }, 12000);
}
const say = () => announce("filter " + D.filters[fi].f + ": " + subCount() + " of " + N + " topics" + (dropout ? "; r2/temp is silent" : ""));
const forward = () => { hold(); setScene(fi + 1 >= D.filters.length ? 0 : fi + 1, dropout); say(); if (still.matches) { update(0, true); place(); } go(); };
const back = () => { hold(); setScene(fi - 1 < 0 ? D.filters.length - 1 : fi - 1, dropout); say(); if (still.matches) { update(0, true); place(); } go(); };
const toggleDrop = () => { hold(); setScene(fi, !dropout); announce(dropout ? "r2/temp dropout: the sensor stops sending" : "r2/temp sends again"); if (still.matches) { update(0, true); place(); } go(); };

new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) go(); }, { rootMargin: "120px 0px" }).observe(stage);
const partAt = (t) => t.closest && t.closest("[data-part]");
stage.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; const g = partAt(e.target); select(g ? g.dataset.part : null); place(); });
stage.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { select(null); place(); } });
stage.addEventListener("click", (e) => { hold(); const g = partAt(e.target); if (!g) { select(null); return place(); } if (e.pointerType !== "mouse") select(selected === g.dataset.part ? null : g.dataset.part); place(); });
stage.addEventListener("keydown", (e) => {
  const keys = { ArrowRight: forward, ArrowDown: forward, " ": forward, Enter: forward, ArrowLeft: back, ArrowUp: back, d: toggleDrop, D: toggleDrop, Escape: () => { hold(); select(null); place(); } };
  if (!keys[e.key] || e.metaKey || e.ctrlKey || e.altKey) return;
  e.preventDefault(); keys[e.key]();
});
prev.addEventListener("click", back);
next.addEventListener("click", forward);
dropBtn.addEventListener("click", toggleDrop);
for (const item of items) {
  const id = item.dataset.select;
  item.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { hold(); select(id); place(); } });
  item.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { select(null); place(); } });
  const pick = () => { hold(); select(id); const a = D.parts[id].act; if (a === 5) setScene(1, 1); else setScene(a, 0); if (still.matches) calmPose(); go(); place(); };
  item.addEventListener("click", pick);
  item.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
  item.addEventListener("focus", () => { hold(); select(id); place(); });
  item.addEventListener("blur", () => { select(null); place(); });
}
if (still.matches) calmPose();
else { setScene(TOUR[0][0], TOUR[0][1]); prime(); update(0, true); place(); }
`;

const plateBody = k.plateHtml({
  fig: "Fig 29",
  title: "MQTT topics · filters and staleness",
  hint: "← → filter · D dropout · L labels · F expand",
  readout: "+/+ · 12 of 12 topics",
  keys: [
    { mark: "lit", label: "Lit: envelopes on their way, the filter in use, and a room the twin can no longer vouch for" },
    { mark: "raised", label: "Pigeonholes: one per topic, rooms across and measurements down; open shutters are the subscription" },
  ],
  caption: `The topics, the wildcards and the FloorTwin's filter building/floor3/+/+ are AI 440 Module 1's: + matches exactly one level of the path and # matches everything below it. The staleness rule is the module simulator's: a reading more than 180 s old is stale, and the twin shows unknown rather than the last value. As in the simulator, each sensor sends one reading a minute and time runs fast here, a minute in about four seconds; the real build sends every two seconds, and you choose your own limit in Week 2. The readings are illustrative, and envelopes move slowly enough to follow, though the real hop takes milliseconds. Staleness catches a dropout, not a stuck sensor: a stuck value keeps arriving.`,
  body: `<div class="iso-stage" tabindex="0" role="slider" aria-label="MQTT sorting frame. Arrow keys change the topic filter; D silences room 2's temperature sensor; hover or tap a part to read about it." aria-valuemin="0" aria-valuemax="4" aria-valuetext="building/floor3/+/+">${svg}${calloutLayer(W, H)}</div>
<div class="pc-controls"><button type="button" class="pc-btn" data-prev aria-label="Previous topic filter">←</button><button type="button" class="pc-btn pc-next" data-next aria-label="Next topic filter">filter <span>+/+</span> →</button><span class="pc-right"></span><button type="button" class="pc-btn" data-drop aria-pressed="false" aria-keyshortcuts="D">Dropout r2/temp</button>${LABELS_BUTTON}${EXPAND_BUTTON}<span class="pc-live" aria-live="polite" data-live></span></div>`,
});

const CSS = `
.anatomy-embed .ms-back{fill:var(--anatomy-shade-0)}
.anatomy-embed .ms-wall{fill:var(--anatomy-shade-1)}
.anatomy-embed .ms-floor{fill:var(--anatomy-shade-2)}
.anatomy-embed[data-theme="light"] .ms-back{fill:#cfcfcc!important}
.anatomy-embed[data-theme="light"] .ms-wall{fill:#dadad7!important}
.anatomy-embed[data-theme="light"] .ms-floor{fill:#e4e4e1!important}
.anatomy-embed .ms-fill{fill:var(--anatomy-mid)}
.anatomy-embed .ms-fill[data-low]{fill:var(--anatomy-lit)!important}
`;

const html = embedHtml({
  slug: "mqtt-sorter",
  plate: plateBody,
  parts: partsHtml(PARTS, { tip: "Point at a part, or focus it, to find it in the figure. Click or press Enter to set the frame up to show it." }),
  css: CALLOUT_CSS + CSS,
  task: "Set the filter to building/floor3/+/temp and switch on the dropout. Watch r2's gauge: when does the console stop showing a number, and what does the seq on the next card say when the sensor comes back?",
  live,
});
page("mqtt-sorter", html, {
  title: "Anatomy of an MQTT topic tree",
  lede: "A mail-sorting frame for a digital twin: readings arrive as envelopes addressed by topic path, a topic filter with + and # opens the pigeonholes it matches, and a gauge under each one runs out when a sensor goes quiet, so the twin says unknown instead of showing a stale number.",
  credit: `From AI 440 Module 1, Digital Shadows, Twins &amp; Real-Time Pipelines (City University of Seattle, CC BY 4.0). The staleness rule is the module's Sensor Pipeline Simulator's.`,
});
