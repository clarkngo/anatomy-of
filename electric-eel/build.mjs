// Anatomy of an electric eel: builds electric-eel/index.html and thumb.svg (or dark.html with --dark).
//
// A model eel on a museum stand, its near flank painted with its three electric organs, and in front
// of it a bench model of the organ itself: columns of flat electrocytes between two electrode plates,
// wired to a voltmeter and an ammeter. Press discharge and the nerve fires the cells, slowed down, so
// the voltmeter climbs cell by cell. The slider sets cells in series (volts add), the columns setting
// puts columns side by side (current adds), and the mode knob switches between the weak sensing pulse
// of Sachs' organ and the strong hunting burst of the main organ. Numbers: model.mjs, with sources.
import { k, EXPAND_BUTTON, embedHtml, partsHtml, page } from "../tools/embed.mjs";
import * as G from "../tools/anatomy/kit/lathe.mjs";
import { EEL, SERIES, SENSE_N, HUNT_N, MAX_COLUMNS, DISCS, SOURCES, volts } from "./model.mjs";

const W = 640, H = 420;

// ---------- world (1 unit ≈ 4 mm on the eel) ----------
const L = 300; // eel length
const HX = 318; // head (snout) x
const ZC = 44; // eel axis height
const PLATE = { x: -6, y: -30, w: 352, d: 150, r: 9 };
const PLATE_H = 8, FOOT_H = 5;
const F = G.frameOf([HX, 0, ZC], [-1, 0, 0], [0, 1, 0], [0, 0, 1]);
// body profile along s (from the snout): a blunt head, a thick trunk, a long taper to the tail
const PROFILE = [[0, 2.6], [1.6, 6.2, 1], [6, 10.2, 1], [16, 13.6, 1], [34, 15.4, 1], [70, 15.6, 1], [130, 14, 1], [190, 11, 1], [240, 7.4, 1], [276, 4, 1], [294, 1.8, 1], [L, 0.8]];
const curve = G.profileCurve(PROFILE);
const R = (s) => curve.radius(Math.max(0, Math.min(L, s)));

const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), [HX, 0, ZC + 17], [HX - L, 0, ZC + 4], [HX - 120, 0, ZC + 17], [292, 70, 72]],
  W, H, { pad: 16, azimuth: 60 },
);
const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const Ln = (d, style) => k.lineSvg(d, style);
const Dt = (points, style) => k.dotsSvg(points, style);
const depth = (x, y, z = 0) => k.depthOf([x, y, z], P);
const part = (id, svg, extra = "") => `<g data-part="${id}"${extra}>${svg}</g>`;
const polyD = (pts, close = true) => k.pathOf(pts.map(at), close);
const facing = (a) => G.facingOf(F, a, P);

// ---------- the bench plate ----------
function plate() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
  for (const [x, y] of k.corners(PLATE, 18).sort((a, b) => depth(...a) - depth(...b))) {
    out.push(S(k.cylinder(x, y, 7, -PLATE_H - FOOT_H, 1.6, P, 28), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 5.4, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, P, 28), { tone: "mid" }));
  }
  out.push(S(k.slabOf(PLATE, -PLATE_H, PLATE_H, P, 8, 1.4), { tone: "mid" }));
  out.push(Ln(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: "lo" }));
  const corners = k.corners(PLATE, 10);
  out.push(Ln(corners.map(([x, y]) => k.ring(x, y, 2.2, 0, P, 16)).join(""), { tone: "lo" }));
  out.push(Dt(corners.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
  return out.join("");
}

// a 10 cm scale bar along the eel (25 units = 10 cm), on a strip at the back of the plate
function scaleStrip() {
  const strip = { x: HX - L, y: -24, w: L, d: 6, r: 1 };
  const out = [S(k.slabOf(strip, 0, 0.6, P, 3), { tone: "lo", crease: "none" })];
  const t = k.topTicks(strip.x + 2.5, strip.x + strip.w - 2.5, 2.5, 10, strip.y + 0.6, 0.6, [1.6, 3.2], P);
  out.push(Ln(t.minor, { tone: "lo" }), Ln(t.major, { tone: "mid" }));
  return out.join("");
}

// the label plate under the head
function labelPlate() {
  const lp = { x: 4, y: 100, w: 44, d: 13, r: 1.2 };
  const out = [S(k.slabOf(lp, 0, 0.8, P, 3), { tone: "mid", crease: "none" })];
  out.push(Ln(k.planOutline(k.insetPlan(lp, 1.6), 0.8, P, 3), { tone: "faint" }));
  out.push(k.faceTextSvg(k.topMatrix([lp.x + 4.5, lp.y + 6.2], 0.8, P, "x"), "ELECTROPHORUS", { size: 2.8, tone: "mid" }));
  out.push(Ln(k.lineOnTop([lp.x + 4.5, lp.y + 9.4], [lp.x + 30, lp.y + 9.4], 0.8, P), { tone: "lo", free: true }));
  out.push(Dt([at([lp.x + 2.4, lp.y + 2.4, 0.8]), at([lp.x + lp.w - 2.4, lp.y + lp.d - 2.4, 0.8])], { size: 0.4 }));
  return out.join("");
}

// ---------- the stand: two posts with cradles ----------
const POSTS = [96, 190]; // s along the eel
function post(s) {
  const x = HX - s;
  const top = ZC - R(s) - 1.2;
  const out = [];
  const foot = { x: x - 9, y: -9, w: 18, d: 18, r: 2 };
  out.push(S(k.slabOf(foot, 0, 3, P, 3, 0.5), { tone: "mid" }));
  out.push(Dt(k.corners(foot, 3).map(([px, py]) => at([px, py, 3])), { size: 0.42 }));
  out.push(S(k.cylinder(x, 0, 2.4, 3, top - 3 - 2.4, P, 20), { tone: "mid" }));
  out.push(S(k.cylinder(x, 0, 3.4, 3, 2.6, P, 6), { tone: "mid" }));
  // the cradle: a short bar across the post with a pin at each end, under the belly
  const bar = { x: x - 2, y: -R(s) * 0.7, w: 4, d: R(s) * 1.4, r: 0.8 };
  out.push(S(k.slabOf(bar, top - 2.4, 2.4, P, 2, 0.3), { tone: "mid" }));
  return out.join("");
}
function cradlePins(s, front) {
  const x = HX - s;
  const top = ZC - R(s) - 1.2;
  const y = (front ? 1 : -1) * R(s) * 0.62;
  const h = ZC - Math.sqrt(Math.max(0, R(s) ** 2 - y * y)) - top + 1.2;
  return S(k.cylinder(x, y, 0.9, top, Math.max(1, h - 0.4), P, 12), { tone: "hi" });
}

// ---------- the eel ----------
// The long anal fin: the knifefish's one big fin, a ribbon along the belly to the tail tip.
const FF = G.frameOf([0, 0, 0], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
function analFin() {
  const pts = [];
  const s0 = 58, s1 = L - 0.5;
  const finH = (s) => 12 * Math.sin(Math.PI * Math.min(1, (s - s0) / (s1 - s0) * 1.15)) ** 0.6 + 1.2;
  for (let s = s0; s <= s1; s += 6) pts.push([HX - s, ZC - R(s) + 2]);
  const lower = [];
  for (let s = s1; s >= s0; s -= 6) lower.push([HX - s, ZC - R(s) - finH(s)]);
  const poly = [...pts, ...lower];
  const paths = G.prismOf(FF, poly, -0.5, 0.5, P);
  // fin rays: from inside the body (covered by it) to the fin's edge
  let rays = "";
  // rays end on the fin's edge: at its sampled corners, where the outline really runs
  for (let i = 1; i < lower.length - 2; i++) {
    const [x, z] = lower[i];
    rays += k.pathOf([at([x + 1.2, 0.5, z + finH(HX - x) + 1]), at([x, 0.5, z])]);
  }
  return S(paths, { tone: "mid", className: "ee-fin", inner: Ln(rays, { tone: "lo" }) });
}

function pectoralFin() {
  const s = 30;
  const Fp = G.frameOf([HX - s, R(s) * 0.86, ZC - 3], [0, 1, 0.15], [-1, 0, 0.1], [0, -0.2, 1]);
  const paths = G.prismOf(Fp, [[0, -1], [6, -2.4], [7.4, -0.6], [5.6, 1.8], [0.6, 1.2]], 0, 0.6, P);
  return S(paths, { tone: "hi" });
}

// a patch of the body's surface between s0..s1 and angles a0(s)..a1(s), seen from the front
const surf = (s, a) => at(G.pointOf(F, s, R(s) + 0.05, a));
function patch(s0, s1, a0, a1, n = 24) {
  const top = [], bottom = [];
  for (let i = 0; i <= n; i++) {
    const s = s0 + ((s1 - s0) * i) / n;
    top.push(surf(s, a1(s)));
    bottom.push(surf(s, a0(s)));
  }
  const ends = (s, from, to) => Array.from({ length: 9 }, (_, j) => surf(s, from + ((to - from) * j) / 8));
  return k.pathOf([...bottom, ...ends(s1, a0(s1), a1(s1)).slice(1, -1), ...top.reverse(), ...ends(s0, a1(s0), a0(s0)).slice(1, -1)], true);
}
// stack lines across a patch: the plates of electrocytes, seen through the skin (illustrative)
function stackLines(s0, s1, a0, a1, pitch) {
  let d = "";
  for (let s = s0 + pitch; s < s1 - pitch * 0.4; s += pitch) d += k.pathOf(Array.from({ length: 9 }, (_, j) => surf(s, a0(s) + ((a1(s) - a0(s)) * j) / 8)));
  return d;
}
const deg = (d) => (d * Math.PI) / 180;
const ORG = {
  // the main organ: the upper flank of the rear 80%, deepest in front, thinning toward the tail
  main: { s: [60, 236], a0: () => deg(6), a1: (s) => deg(72 - 22 * ((s - 60) / 176)), pitch: 5 },
  // Hunter's organ: along the lower flank; its front part fires with the main organ, its back part with Sachs'
  hunterA: { s: [60, 170], a0: () => deg(-48), a1: () => deg(0), pitch: 5 },
  hunterP: { s: [170, 290], a0: () => deg(-48), a1: () => deg(0), pitch: 4 },
  // Sachs' organ: the upper tail, behind the main organ
  sachs: { s: [240, 290], a0: () => deg(6), a1: () => deg(50), pitch: 4 },
};
function organ(id) {
  const o = ORG[id];
  const d = patch(o.s[0], o.s[1], o.a0, o.a1);
  // fill attributes are the thumbnail's fallback (it has no page CSS); the page's CSS overrides them
  const fill = id === "main" || id === "hunterA" ? `fill="#8a8a8f" fill-opacity="0.28"` : `fill="none"`;
  return `<g data-organ="${id}"><path class="ee-organ" ${fill} d="${d}"/>${Ln(stackLines(o.s[0], o.s[1], o.a0, o.a1, o.pitch), { tone: "faint" })}<path class="iso-line ee-organ-edge" data-tone="lo" d="${d}"/></g>`;
}

function eelBody() {
  const paths = G.solidOf(PROFILE, F, P);
  // seam where the organs begin, 20% of the way back: in front of it, all the vital organs
  const seam = G.arcOf(F, 60, R(60), P);
  return S(paths, { tone: "hi", inner: Ln(seam, { tone: "faint" }) });
}
function head() {
  const out = [];
  // eye: small, the eel sees poorly
  const eye = G.pointOf(F, 9, R(9) * 0.96, deg(42));
  out.push(S(G.sphereOf(eye, 1.3, P), { tone: "mid" }), Dt([at(eye)], { size: 0.5, tone: "hi" }));
  // mouth: a line from the snout back along the lower jaw, fading out
  out.push(k.fadeLineSvg([surf(0.6, deg(-40)), surf(4, deg(-30)), surf(9, deg(-24))], { tone: "lo", fade: [0, 0.6] }));
  // gill opening just ahead of the pectoral fin
  out.push(k.fadeLineSvg(Array.from({ length: 9 }, (_, j) => surf(24, deg(-34 + j * 7))), { tone: "lo", fade: [0.3, 0.3] }));
  // nostrils and head pores (electroreceptors in the skin)
  const pores = [];
  for (const [s, a] of [[2.2, 30], [3.4, 46], [6, 20], [8, 60], [12, 26], [13, 66], [16, 48], [19, 30], [20, 70], [6, -10], [12, -6], [17, -12]]) pores.push(surf(s, deg(a)));
  out.push(Dt(pores, { size: 0.42 }));
  return out.join("");
}
// lateral-line pores along the flank
function lateralLine() {
  const pts = [];
  for (let s = 28; s < 286; s += 6) if (!(s > 58 && s < 238 && false)) pts.push(surf(s, deg(10 - 4 * (s / L))));
  return Dt(pts, { size: 0.36 });
}

// the sample window: a thin outlined frame on the main organ, where the bench model is "cut from"
const WIN = { s: [140, 156], a: [deg(22), deg(48)] };
function sampleWindow() {
  const d = patch(WIN.s[0], WIN.s[1], () => WIN.a[0], () => WIN.a[1], 8);
  return `<path class="iso-line ee-window" data-tone="hi" d="${d}"/>`;
}

// ---------- the bench model of the organ ----------
const CELL = { t: 1.6, d: 11, h: 15 }; // a cell: thin in x, wide in y and z
const PITCH = 7.6;
const COL0 = { x: 64, y: 44 }; // first column's first cell, back corner
const COLY = 15; // column spacing in y
const cellX = (i) => COL0.x + 6 + i * PITCH; // i = 0 (tail end, −) … DISCS−1 (head end, +)
const colY = (j) => COL0.y + j * COLY; // j = 0 back … MAX_COLUMNS−1 front
const RAIL_Z = 4;
const TRAY = { x: COL0.x - 6, y: COL0.y - 4, w: (DISCS - 1) * PITCH + 24, d: (MAX_COLUMNS - 1) * COLY + CELL.d + 8, r: 2 };
const NEG_X = COL0.x - 1, POS_X = cellX(DISCS - 1) + 6.5; // electrode plates
const NERVE_Z = RAIL_Z + CELL.h + 4.4;

function tray() {
  const out = [S(k.slabOf(TRAY, 0, 2.4, P, 3, 0.5), { tone: "lo" })];
  out.push(Ln(k.planOutline(k.insetPlan(TRAY, 2.4), 2.4, P, 3), { tone: "faint" }));
  out.push(Dt(k.corners(TRAY, 2.6).map(([x, y]) => at([x, y, 2.4])), { size: 0.42 }));
  return out.join("");
}
function rail(j) {
  const y = colY(j);
  const r = { x: cellX(0) - 3.4, y: y + 2, w: cellX(DISCS - 1) - cellX(0) + 6.8, d: CELL.d - 4, r: 0.6 };
  const out = [S(k.slabOf(r, 2.4, RAIL_Z - 2.4, P, 2, 0.3), { tone: "mid" })];
  return out.join("");
}
// one electrocyte: a flat plate standing across the column; its back (tail-side) face takes the nerve
function cell(i, j) {
  const x = cellX(i), y = colY(j);
  const Fc = G.frameOf([x, y + CELL.d / 2, RAIL_Z + CELL.h / 2], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  const hw = CELL.d / 2, hh = CELL.h / 2, c = 1.4;
  const poly = [[-hw + c, -hh], [hw - c, -hh], [hw, -hh + c], [hw, hh - c], [hw - c, hh], [-hw + c, hh], [-hw, hh - c], [-hw, -hh + c]];
  const paths = G.prismOf(Fc, poly, -CELL.t / 2, CELL.t / 2, P);
  // the two faces: + and − membranes; a faint line marks the thin cell's middle
  const mid = k.pathOf([at([x + CELL.t / 2, y + 1.6, RAIL_Z + CELL.h / 2]), at([x + CELL.t / 2, y + CELL.d - 1.6, RAIL_Z + CELL.h / 2])]);
  return `<g data-cell="${i}" data-col="${j}">${S(paths, { tone: "hi", inner: Ln(mid, { tone: "faint", free: true }) })}</g>`;
}
// the nerve trunk over a column, with a twig down to every cell
function nerve(j) {
  const y = colY(j) + CELL.d / 2;
  const Fn = G.frameOf([NEG_X - 6, y, NERVE_Z], [1, 0, 0], [0, 1, 0], [0, 0, 1]);
  const len = cellX(DISCS - 1) + 4 - (NEG_X - 6);
  let twigs = "";
  const ends = [];
  for (let i = 0; i < DISCS; i++) {
    const x = cellX(i);
    twigs += k.pathOf([at([x - 1.4, y, NERVE_Z - 0.6]), at([x - CELL.t / 2 - 0.2, y + 1.2, RAIL_Z + CELL.h - 0.8])]);
    ends.push(at([x - CELL.t / 2 - 0.2, y + 1.2, RAIL_Z + CELL.h - 0.8]));
  }
  const trunk = S(G.solidOf([[0, 0.5], [0.6, 0.9, 1], [len - 0.6, 0.9, 1], [len, 0.5]], Fn, P), { tone: "mid" });
  return { twigs: Ln(twigs, { tone: "lo" }) + Dt(ends, { size: 0.45 }), trunk };
}
// the nerve trunks run back to a spinal cord bar at the tail end (the command comes from the brain)
function cordBar() {
  const y0 = colY(0) + CELL.d / 2 - 2, y1 = colY(MAX_COLUMNS - 1) + CELL.d / 2 + 2;
  const out = [];
  out.push(S(k.cylinder(NEG_X - 6, y0, 1.2, 2.4, NERVE_Z - 2.4, P, 12), { tone: "mid" }));
  const Fb = G.frameOf([NEG_X - 6, y0, NERVE_Z], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
  out.push(S(G.solidOf([[0, 0.6], [0.6, 1.3, 1], [y1 - y0 - 0.6, 1.3, 1], [y1 - y0, 0.6]], Fb, P), { tone: "mid" }));
  return out.join("");
}
function electrode(x, sign) {
  const pl = { x: x - 1.2, y: COL0.y - 2, w: 2.4, d: TRAY.d - 4, r: 0.6 };
  const out = [S(k.slabOf(pl, 2.4, RAIL_Z + CELL.h + 1 - 2.4, P, 2, 0.3), { tone: "mid" })];
  // terminal post at the back end of the plate
  const tz = RAIL_Z + CELL.h + 1;
  out.push(S(k.cylinder(x, pl.y + 3, 1.6, tz, 3.2, P, 6), { tone: "mid" }));
  out.push(S(k.cylinder(x, pl.y + 3, 0.8, tz + 3.2, 2, P, 12), { tone: "hi" }));
  out.push(Dt([at([x, pl.y + 3, tz + 5.2])], { size: 0.5 }));
  out.push(k.faceTextSvg(k.sideMatrix([x + 1.2, pl.y + pl.d - 6], RAIL_Z + 4, P, "right"), sign, { size: 3.4, tone: "lo", anchor: "middle" }));
  return { svg: out.join(""), terminal: [x, pl.y + 3, tz + 5.2] };
}

// ---------- the meter: a voltmeter, an ammeter, a mode knob and a discharge button ----------
const MB = { x: 262, y: 62, w: 56, d: 46, r: 3 };
const MB_H = 22;
const VD = { x: MB.x + 22, y: MB.y + 26, z: MB_H + 26, r: 21, t: 5 }; // voltmeter dial, faces +y
const VMAX = 1000;
const SWEEP = deg(270);
const AD = { x: MB.x + 46, y: MB.y + 8, z: MB_H + 13, r: 8.4, t: 3 }; // ammeter, smaller
const AMAX = MAX_COLUMNS;
const KNOB = { x: MB.x + 12, y: MB.y + MB.d - 9 };
const BTN = { x: MB.x + 44, y: MB.y + MB.d - 10 };
const TERM = [[MB.x + 6, MB.y + 7], [MB.x + 16, MB.y + 7]]; // − and +
const angleOf = (v, max) => deg(225) - (SWEEP * Math.min(max, Math.max(0, v))) / max;
const onDial = (D, r, a) => [D.x + r * Math.cos(a), D.y + D.t + 0.02, D.z + r * Math.sin(a)];

function meterBlock() {
  const out = [S(k.slabOf(MB, 0, MB_H, P, 4, 0.8), { tone: "mid", inner: Ln(k.sideSeam(MB, 5, P, 4), { tone: "faint" }) })];
  out.push(Dt(k.corners(MB, 3.4).map(([x, y]) => at([x, y, MB_H])), { size: 0.45 }));
  // engraved front: the maker's plate
  out.push(k.faceTextSvg(k.sideMatrix([MB.x + 6, MB.y + MB.d], 8, P, "left"), "DISCHARGE BENCH", { size: 2.6, tone: "lo" }));
  out.push(Dt([at([MB.x + 3, MB.y + MB.d, 4]), at([MB.x + MB.w - 3, MB.y + MB.d, 4])], { size: 0.45 }));
  return out.join("");
}
function terminals() {
  const out = [];
  TERM.forEach(([x, y], i) => {
    out.push(S(k.cylinder(x, y, 2.4, MB_H, 1.4, P, 6), { tone: "mid" }));
    out.push(S(k.cylinder(x, y, 1.8, MB_H + 1.4, 3, P, 18), { tone: i ? "hi" : "mid" }));
    out.push(Dt([at([x, y, MB_H + 4.4])], { size: 0.5 }));
  });
  out.push(k.faceTextSvg(k.topMatrix([TERM[0][0] - 1, TERM[0][1] + 5.2], MB_H, P, "x"), "−", { size: 3, tone: "lo" }));
  out.push(k.faceTextSvg(k.topMatrix([TERM[1][0] - 1, TERM[1][1] + 5.2], MB_H, P, "x"), "+", { size: 3, tone: "lo" }));
  return out.join("");
}
function dial(D, max, majorValues, marks, unit, every, low = []) {
  const majors = majorValues.map((v) => Math.round((v / max) * every));
  const Fd = G.frameOf([D.x, D.y, D.z], [0, 1, 0], [1, 0, 0], [0, 0, 1]);
  const out = [];
  // neck down to the block
  out.push(S(k.cylinder(D.x, D.y + D.t / 2, 3, MB_H, D.z - D.r - MB_H + 2, P, 18), { tone: "mid" }));
  const bezel = D.r - 1.6;
  out.push(S(G.disc(0, D.t, D.r, Fd, P), { tone: "mid", inner: Ln(G.arcOf(Fd, D.t, bezel, P, { least: -1 }), { tone: "lo" }) }));
  let minor = "", major = "";
  const n = every;
  for (let i = 0; i <= n; i++) {
    const a = angleOf((i / n) * max, max);
    const isMajor = majors.includes(i);
    const d = k.pathOf([at(onDial(D, isMajor ? bezel - D.r * 0.2 : bezel - D.r * 0.11, a)), at(onDial(D, bezel, a))]);
    if (isMajor) major += d; else minor += d;
  }
  out.push(Ln(minor, { tone: "lo", free: "start" }), Ln(major, { tone: "mid", free: "start" }));
  for (const m of marks) out.push(Ln(k.pathOf([at(onDial(D, bezel - D.r * 0.3, angleOf(m, max))), at(onDial(D, bezel, angleOf(m, max)))]), { tone: "hi", free: "start" }));
  for (const i of majors) {
    const v = (i / n) * max;
    const [x, y, z] = onDial(D, bezel - D.r * 0.36, angleOf(v, max));
    out.push(k.faceTextSvg(k.sideMatrix([x, y], z - D.r * 0.05, P, "left"), String(v), { size: D.r * 0.12, tone: "lo", anchor: "middle" }));
  }
  for (const v of low) {
    const [x, y, z] = onDial(D, bezel - D.r * 0.58, angleOf(v, low[low.length - 1]));
    out.push(k.faceTextSvg(k.sideMatrix([x, y], z - D.r * 0.04, P, "left"), String(v), { size: D.r * 0.09, tone: "faint", anchor: "middle" }));
  }
  const [ux, uy, uz] = onDial(D, D.r * 0.42, deg(-90));
  out.push(k.faceTextSvg(k.sideMatrix([ux, uy], uz, P, "left"), unit, { size: D.r * 0.13, tone: "mid", anchor: "middle" }));
  return out.join("");
}
const needleD = (D, v, max) => k.pathOf([at(onDial(D, -D.r * 0.14, angleOf(v, max))), at(onDial(D, D.r - 4.2, angleOf(v, max)))]);
function needle(D, attr) {
  return `<path class="iso-line" data-tone="hi" ${attr} data-free="both" d="${needleD(D, 0, 1)}" style="stroke-width:1.1"/>` + Dt([at(onDial(D, 0, 0))], { size: 0.9, tone: "hi" });
}
// mode knob on top: a knurled knob whose pointer turns between SENSE (left) and HUNT (right)
const KNOB_A = { sense: deg(150), hunt: deg(30) };
const knobPointer = (a) => k.pathOf([at([KNOB.x + Math.cos(a) * 1.2, KNOB.y - Math.sin(a) * 1.2, MB_H + 4.2]), at([KNOB.x + Math.cos(a) * 4.4, KNOB.y - Math.sin(a) * 4.4, MB_H + 4.2])]);
function knob() {
  const out = [S(k.cylinder(KNOB.x, KNOB.y, 5.6, MB_H, 1, P, 32), { tone: "lo" })];
  out.push(S(k.cylinder(KNOB.x, KNOB.y, 4.8, MB_H + 1, 3.2, P, 32), { tone: "hi", inner: Ln(k.knurl ? "" : "", { tone: "faint" }) }));
  // ticks for the two positions on the knob's skirt
  for (const a of [KNOB_A.sense, KNOB_A.hunt]) out.push(Ln(k.pathOf([at([KNOB.x + Math.cos(a) * 5.8, KNOB.y - Math.sin(a) * 5.8, MB_H]), at([KNOB.x + Math.cos(a) * 7.4, KNOB.y - Math.sin(a) * 7.4, MB_H])]), { tone: "mid", free: "end" }));
  out.push(`<path class="iso-line" data-tone="hi" data-knob data-free="end" d="${knobPointer(KNOB_A.hunt)}" style="stroke-width:1"/>`);
  out.push(Dt([at([KNOB.x, KNOB.y, MB_H + 4.2])], { size: 0.5 }));
  out.push(k.faceTextSvg(k.topMatrix([KNOB.x - 14.5, KNOB.y + 2.6], MB_H, P, "x"), "SENSE", { size: 2.2, tone: "lo" }));
  out.push(k.faceTextSvg(k.topMatrix([KNOB.x + 6.8, KNOB.y + 1.6], MB_H, P, "x"), "HUNT", { size: 2.2, tone: "lo" }));
  return out.join("");
}
const BTN_TRAVEL = 1.6;
function button() {
  const out = [S(k.cylinder(BTN.x, BTN.y, 5, MB_H, 1.4, P, 32), { tone: "mid" })];
  const cap = S(k.cylinder(BTN.x, BTN.y, 3.6, MB_H + 1.4 - BTN_TRAVEL, 3 + BTN_TRAVEL, P, 32), { tone: "hi" });
  return { base: out.join(""), cap: `<g data-btn>${cap}</g>`, clip: k.pathOf([at([BTN.x - 3.8, BTN.y, MB_H + 1.4]), at([BTN.x + 3.8, BTN.y, MB_H + 1.4])]) };
}

// ---------- assemble ----------
const neg = electrode(NEG_X, "−");
const pos = electrode(POS_X, "+");
// wires: − runs back along the bench behind the columns, ducks behind the meter and comes over its top
// edge to the − post; + crosses the gap above the bench straight to the + post
const TOPZ = MB_H + 4.4;
const negWireA = k.wireSvg(at(neg.terminal), at([TERM[0][0], MB.y - 0.6, 0.4]), {
  via: [at([NEG_X, COL0.y - 5, neg.terminal[2] - 1]), at([NEG_X + 2, COL0.y - 9, 0.4]), at([TERM[0][0] - 6, COL0.y - 9, 0.4])],
  tone: "mid", ends: "from",
});
const negWireB = k.wireSvg(at([TERM[0][0], MB.y, MB_H]), at([TERM[0][0], TERM[0][1], TOPZ]), { via: [at([TERM[0][0], MB.y + 2, MB_H + 3])], tone: "mid", ends: "to" });
const posWire = k.wireSvg(at(pos.terminal), at([TERM[1][0], TERM[1][1], TOPZ]), {
  via: [at([POS_X + 8, pos.terminal[1] + 2, pos.terminal[2] + 5]), at([TERM[1][0] - 6, TERM[1][1] - 3, TOPZ + 6])],
  tone: "mid",
});
const btn = button();

const cols = [];
for (let j = 0; j < MAX_COLUMNS; j++) {
  const nv = nerve(j);
  const cells = Array.from({ length: DISCS }, (_, i) => cell(i, j)).join("");
  cols.push(`<g data-column="${j}">${rail(j)}${cells}${nv.twigs}${nv.trunk}</g>`);
}

const eelFront = [
  ...Object.keys(ORG).map(organ),
  sampleWindow(),
  head(),
  lateralLine(),
].join("");

const FIGURE_LABEL = "A model electric eel lies on a two-post stand. Its near flank is painted with its three electric organs: the main organ along the upper flank behind the head, Hunter's organ along the lower flank, and Sachs' organ in the tail. In front of it, a bench model of the organ: four columns of flat electrocytes between a negative plate at the tail end and a positive plate at the head end, each column with a nerve that reaches every cell, wired to a meter block with a voltmeter, an ammeter, a mode knob and a discharge button.";
const BODY = [
  plate(),
  scaleStrip(),
  part("stand", POSTS.map(post).join("")),
  part("eel", analFin() + eelBody()),
  part("organs", eelFront),
  labelPlate(),
  part("column", tray() + cordBar() + neg.svg),
  negWireA,
  part("column", cols.join("")),
  part("column", pos.svg),
  part("meter", meterBlock() + negWireB + posWire + terminals() + dial(AD, AMAX, [0, 2, 4], [], "×1 col", 8) + needle(AD, "data-aneedle")),
  part("meter", dial(VD, VMAX, [0, 200, 400, 600, 800, 1000], [EEL.big, EEL.record], "V", 20, [0, 10, 20]) + needle(VD, "data-vneedle") + knob() + btn.base + btn.cap),
];
const svg = k.figureSvg({ width: W, height: H, label: FIGURE_LABEL, body: BODY });

// ---------- parts, with sources ----------
const cite = (id) => `<a href="${SOURCES[id].href}">${SOURCES[id].short}</a>`;
const PARTS = [
  { id: "organs", title: "Electric organs", fact: "about 80% of the body is electric organ", text: `Behind the head, the eel is mostly electric organ: the stacks of electrocytes span the rear 80% of the body (${cite("S17")}). There are three: the <b>main organ</b> along the upper flank, <b>Hunter's organ</b> along the lower flank and <b>Sachs' organ</b> in the tail. The main organ and the front of Hunter's organ fire the high-voltage discharge; Sachs' organ and the back of Hunter's organ fire the low-voltage one (${cite("D19")}). Their outlines on the flank are simplified.` },
  { id: "eel", title: "The eel", fact: "an air-breathing knifefish, not a true eel", text: `Electric eels (genus <i>Electrophorus</i>) are South American knifefish, not true eels. All the vital organs are packed into the front fifth of the body, and they are obligate air breathers: they rise to the surface to gulp air and get most of their oxygen that way (${cite("WP")}). The long fin under the belly drives them forwards and backwards; the small pores on the head and flank are sense organs, including electroreceptors. Since 2019 there are three species; the record of ${EEL.record} V came from one Volta's electric eel (<i>E. voltai</i>) ${(EEL.recordLength / 1000).toFixed(2)} m long, against ${EEL.electricus} V from a 0.76 m <i>E. electricus</i> (${cite("D19")}).` },
  { id: "column", title: "A column of electrocytes", fact: `one electrocyte · about ${EEL.cellV * 1000} mV`, text: `Each organ is made of flat cells, electrocytes, about ${EEL.cellThick * 1000} μm thin, stacked by the thousand. When the nerve fires a cell, its tail-side membrane flips and the cell gives about ${EEL.cellV * 1000} mV across its two faces (${cite("S17")}). Stacked in series, like cells in a battery, the voltages add: thousands of cells give over ${EEL.big} V. Many columns lie side by side; in parallel they don't add voltage, they add current, which approaches ${EEL.amp} A at short circuit (${cite("S17")}). The model draws ${DISCS} discs in each of ${MAX_COLUMNS} columns; past ${DISCS} cells, each disc stands for many.` },
  { id: "nerve", on: "column", title: "Nerve", fact: `all cells fire within about ${EEL.pulseMs} ms`, text: `A command nucleus in the brain sends one signal down the spinal cord, and nerves branch to every cell. For the voltages to add, every cell must fire at almost the same moment, within the ~${EEL.pulseMs} ms of a discharge; the eel manages that by slowing the signal to the cells nearest the brain, so the far ones catch up (${cite("S17")}). The figure fires the cells one by one, slowed down about 1,000 times, so you can watch the voltage add up.` },
  { id: "meter", title: "Voltmeter and ammeter", fact: `${EEL.big} V and ${EEL.record} V marked on the dial`, text: `The bench model's meters. The voltmeter reads the open-circuit voltage of the stack: cells in series × ${EEL.cellV} V. Its two marks are ${EEL.big} V, a large eel's main organ (${cite("S17")}), and ${EEL.record} V, the record from <i>E. voltai</i> (${cite("D19")}). The ammeter reads the short-circuit current in units of one column: add a column and it rises by one, while the voltage stays where it was. A real discharge into water gives less than the open-circuit voltage, because the organ has its own resistance.` },
  { id: "mode", on: "meter", title: "Sense or hunt", fact: `sensing ≈ ${EEL.sense} V · hunting up to ${EEL.big}+ V`, text: `Two kinds of discharge. For sensing, Sachs' organ sends weak pulses of nearly ${EEL.sense} V at around ${EEL.senseHz} a second; the eel feels how nearby objects bend the field around it, which helps it find its way and its prey in murky water (${cite("WP")}). For hunting and defence, the main organ fires high-voltage pulses, each about ${EEL.pulseMs} ms long, in volleys of hundreds a second. A volley makes a prey fish's muscles lock up; a short pair or triple of pulses makes hidden prey twitch and give itself away (${cite("C14")}).` },
];

// ---------- live ----------
const unit = (v) => { const o = at([0, 0, 0]), p = at(v); return [p[0] - o[0], p[1] - o[1]]; };
const DATA = {
  P, VD, AD, VMAX, AMAX, SWEEP, MB_H, KNOB, KNOB_A, BTN_DOWN: unit([0, 0, -BTN_TRAVEL]),
  SERIES, SENSE_N, HUNT_N, MAX_COLUMNS, DISCS, cellV: EEL.cellV,
  facts: Object.fromEntries(PARTS.map(({ id, fact }) => [id, fact])),
  on: Object.fromEntries(PARTS.map(({ id, on }) => [id, on || id])),
};

const live = `
const D = ${JSON.stringify(DATA)};
const stage = ROOT.querySelector(".iso-stage");
const readout = ROOT.querySelector("[data-readout]");
const liveText = ROOT.querySelector("[data-live]");
const fireBtn = ROOT.querySelector("[data-fire]");
const modeBtns = [...ROOT.querySelectorAll("[data-mode]")];
const range = ROOT.querySelector("[data-series]");
const seriesOut = ROOT.querySelector("[data-series-value]");
const colMinus = ROOT.querySelector("[data-col-minus]");
const colPlus = ROOT.querySelector("[data-col-plus]");
const colOut = ROOT.querySelector("[data-col-value]");
const items = [...ROOT.querySelectorAll("[data-select]")];
const vNeedle = stage.querySelector("[data-vneedle]");
const aNeedle = stage.querySelector("[data-aneedle]");
const knobEl = stage.querySelector("[data-knob]");
const btnEl = stage.querySelector("[data-btn]");
const organs = Object.fromEntries([...stage.querySelectorAll("[data-organ]")].map((g) => [g.dataset.organ, g]));
const columns = [...stage.querySelectorAll("[data-column]")];
const cells = columns.map((c) => [...c.querySelectorAll("[data-cell]")].sort((a, b) => a.dataset.cell - b.dataset.cell));
const still = matchMedia("(prefers-reduced-motion: reduce)");
const at = (p) => iso(p, D.P);
const deg = (d) => (d * Math.PI) / 180;
const angleOf = (v, max) => deg(225) - (D.SWEEP * Math.min(max, Math.max(0, v))) / max;
const onDial = (G, r, a) => [G.x + r * Math.cos(a), G.y + G.t + 0.02, G.z + r * Math.sin(a)];
const needleD = (G, v, max) => pathOf([at(onDial(G, -G.r * 0.14, angleOf(v, max))), at(onDial(G, G.r - 4.2, angleOf(v, max)))]);
const knobD = (a) => pathOf([at([D.KNOB.x + Math.cos(a) * 1.2, D.KNOB.y - Math.sin(a) * 1.2, D.MB_H + 4.2]), at([D.KNOB.x + Math.cos(a) * 4.4, D.KNOB.y - Math.sin(a) * 4.4, D.MB_H + 4.2])]);
const fmtN = (n) => Math.round(n).toLocaleString("en-US");
const fmtV = (v) => (v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : Math.round(v).toString()) + " V";
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const follow = (x, target, rate, dt) => { const nx = target + (x - target) * Math.exp(-rate * dt); return Math.abs(nx - target) < 0.002 ? target : nx; };

let mode = "hunt", si = D.SERIES.indexOf(D.HUNT_N), ncol = 1, selected = null;
let job = null, vShown = 0, aShown = 0, knobA = D.KNOB_A.hunt, press = 0;
let touring = !still.matches, tourClock = 0, idleTimer = 0, visible = false, frame = 0, last = 0;
const n = () => D.SERIES[si];
const shownDiscs = () => Math.min(D.DISCS, n());
const perDisc = () => n() / shownDiscs();
const totalV = () => n() * D.cellV;
const vRange = () => (totalV() <= 20 ? 20 : D.VMAX); // the meter's low range, for sensing pulses

function announce(text) { if (liveText.textContent !== text) liveText.textContent = text; }
function setAttr(el, name, on) { if (on) { if (!el.hasAttribute(name)) el.setAttribute(name, ""); } else if (el.hasAttribute(name)) el.removeAttribute(name); }

function layout() {
  // columns in use, and discs in use within them
  columns.forEach((c, j) => setAttr(c, "data-off", j < D.MAX_COLUMNS - ncol));
  cells.forEach((list) => list.forEach((cell, i) => setAttr(cell, "data-off", i >= shownDiscs())));
  for (const [id, g] of Object.entries(organs)) setAttr(g, "data-mode-on", mode === "hunt" ? id === "main" || id === "hunterA" : id === "sachs" || id === "hunterP");
  range.value = String(si);
  range.setAttribute("aria-valuetext", fmtN(n()) + " cells in series, " + fmtV(totalV()));
  seriesOut.textContent = fmtN(n());
  colOut.textContent = String(ncol);
  colMinus.disabled = ncol <= 1;
  colPlus.disabled = ncol >= D.MAX_COLUMNS;
  modeBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === mode)));
}
const idleText = () => fmtN(n()) + " cells × 0.15 V = " + fmtV(totalV()) + " · " + ncol + (ncol === 1 ? " column" : " columns") + (vRange() === 20 ? " · 20 V range" : "");

// a discharge: the cells fire one by one (slowed), the voltage climbs, then a hunting volley or sensing pulses
const CLIMB = 1.7, HOLD = 0.5, BEAT = 0.22, BEATS = 4, FALL = 0.5;
function fire() {
  hold();
  if (job) return;
  job = { t: 0 };
  fireBtn.disabled = true;
  announce((mode === "hunt" ? "Hunting burst: " : "Sensing pulse: ") + idleText());
  run();
}
function litCount(t) {
  if (t < CLIMB) return Math.floor((t / CLIMB) * shownDiscs() + 1e-9) + (t > 0 ? 1 : 0);
  return shownDiscs();
}
function runJob(dt) {
  job.t += dt;
  const t = job.t, end = CLIMB + HOLD + BEATS * BEAT + FALL;
  let lit = 0, level = 0, text;
  if (still.matches) { lit = shownDiscs(); level = 1; if (t > 1.2) { job = null; } text = (mode === "hunt" ? "burst · " : "pulse · ") + fmtV(totalV()); }
  else if (t < CLIMB) {
    lit = Math.min(shownDiscs(), Math.floor((t / CLIMB) * shownDiscs()) + 1);
    level = lit / shownDiscs();
    text = "firing · " + fmtN(lit * perDisc()) + " of " + fmtN(n()) + " cells · " + fmtV(level * totalV());
  } else if (t < CLIMB + HOLD) { lit = shownDiscs(); level = 1; text = "all fired · " + fmtV(totalV()) + " · slowed ~1,000×"; }
  else if (t < CLIMB + HOLD + BEATS * BEAT) {
    const ph = ((t - CLIMB - HOLD) % BEAT) / BEAT;
    const on = ph < 0.45;
    lit = on ? shownDiscs() : 0; level = on ? 1 : 0;
    text = mode === "hunt" ? "volley · " + fmtV(totalV()) + " pulses, hundreds a second" : "sensing · " + fmtV(totalV()) + " pulses, ~25 a second";
  } else if (t < end) { lit = 0; level = 0; text = "rest · " + idleText(); }
  else { job = null; fireBtn.disabled = false; text = idleText(); }
  if (!job) { lit = 0; level = 0; }
  cells.forEach((list, j) => list.forEach((cell, i) => setAttr(cell, "data-lit", j >= D.MAX_COLUMNS - ncol && i < lit)));
  for (const g of Object.values(organs)) setAttr(g, "data-firing", lit > 0 && g.hasAttribute("data-mode-on"));
  job && (job.level = level);
  return text;
}

function place(dt) {
  let text = selected ? D.facts[selected] : idleText();
  let level = 0;
  if (job) { const t = runJob(dt); if (!selected) text = t; level = job ? job.level : 0; }
  const vTarget = level * totalV(), aTarget = level * ncol;
  vShown = still.matches ? vTarget : follow(vShown, vTarget, 18, dt);
  aShown = still.matches ? aTarget : follow(aShown, aTarget, 18, dt);
  vNeedle.setAttribute("d", needleD(D.VD, vShown, vRange()));
  aNeedle.setAttribute("d", needleD(D.AD, aShown, D.AMAX));
  const kTarget = D.KNOB_A[mode];
  knobA = still.matches ? kTarget : follow(knobA, kTarget, 9, dt);
  knobEl.setAttribute("d", knobD(knobA));
  const pTarget = job && job.t < 0.35 ? 1 : 0;
  press = still.matches ? pTarget : follow(press, pTarget, 20, dt);
  const tr = press > 0.01 ? "translate(" + (D.BTN_DOWN[0] * press).toFixed(2) + " " + (D.BTN_DOWN[1] * press).toFixed(2) + ")" : "";
  if (btnEl._t !== tr) { btnEl._t = tr; tr ? btnEl.setAttribute("transform", tr) : btnEl.removeAttribute("transform"); }
  if (readout.textContent !== text) readout.textContent = text;
  return vShown !== vTarget || aShown !== aTarget || knobA !== kTarget || press !== pTarget;
}

// idle tour: a hunting burst, then a sensing pulse, then again
const TOUR = 6.5;
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
  last = now;
  if (touring && !job) {
    tourClock += dt;
    if (tourClock > TOUR) {
      tourClock = 0;
      setMode(mode === "hunt" ? "sense" : "hunt", true);
      job = { t: 0 }; fireBtn.disabled = true;
    }
  }
  const moving = place(dt);
  frame = visible && (moving || job || touring) ? requestAnimationFrame(tick) : 0;
}
function run() { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } }
function hold() {
  touring = false;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (still.matches || selected || ROOT.matches(":hover, :focus-within")) return hold();
    touring = true; tourClock = TOUR - 1; run();
  }, 9000);
}

function setMode(m, quiet) {
  if (job && !quiet) return;
  mode = m;
  si = D.SERIES.indexOf(m === "hunt" ? D.HUNT_N : D.SENSE_N);
  layout();
  if (!quiet) announce((m === "hunt" ? "Hunt: main organ, " : "Sense: Sachs' organ, ") + idleText());
  run();
}
function setSeries(i) {
  if (job) return;
  si = Math.max(0, Math.min(D.SERIES.length - 1, i));
  layout(); announce(idleText()); run();
}
function setCols(c) {
  if (job) return;
  ncol = Math.max(1, Math.min(D.MAX_COLUMNS, c));
  layout(); announce(idleText()); run();
}

function select(id) {
  if (selected === id) return;
  selected = id;
  const lit = id ? D.on[id] : null;
  for (const g of stage.querySelectorAll("[data-part]")) setAttr(g, "data-on", !!lit && g.dataset.part === lit);
  setAttr(stage, "data-focus", !!id);
  for (const item of items) setAttr(item, "data-on", item.dataset.select === id);
  if (id) announce(D.facts[id]);
  run();
}

new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "120px 0px" }).observe(stage);
const partOf = (t) => t.closest && t.closest("[data-part]");
const known = (g) => (g && D.facts[g.dataset.part] ? g.dataset.part : null);
stage.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; hold(); select(known(partOf(e.target))); });
stage.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") select(null); });
stage.addEventListener("click", (e) => {
  hold();
  const g = partOf(e.target);
  if (g && g.dataset.part === "meter") { const near = e.target.closest("[data-btn]"); if (near) return fire(); }
  if (e.pointerType !== "mouse") select(known(g) && selected !== known(g) ? known(g) : null);
});
stage.addEventListener("keydown", (e) => {
  const keys = { d: fire, D: fire, " ": fire, Enter: fire, m: () => setMode(mode === "hunt" ? "sense" : "hunt"), M: () => setMode(mode === "hunt" ? "sense" : "hunt"),
    ArrowRight: () => setSeries(si + 1), ArrowLeft: () => setSeries(si - 1), ArrowUp: () => setCols(ncol + 1), ArrowDown: () => setCols(ncol - 1), Escape: () => select(null) };
  if (!keys[e.key]) return;
  e.preventDefault(); hold(); keys[e.key]();
});
fireBtn.addEventListener("click", fire);
modeBtns.forEach((b) => b.addEventListener("click", () => { hold(); setMode(b.dataset.mode); }));
range.addEventListener("input", () => { hold(); setSeries(Number(range.value)); });
colMinus.addEventListener("click", () => { hold(); setCols(ncol - 1); });
colPlus.addEventListener("click", () => { hold(); setCols(ncol + 1); });
for (const item of items) {
  const id = item.dataset.select, target = id;
  item.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { hold(); select(target); } });
  item.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") select(null); });
  item.addEventListener("focus", () => { hold(); select(target); });
  item.addEventListener("blur", () => select(null));
  item.addEventListener("click", () => { hold(); select(target); });
}
layout();
place(1);
`;

// ---------- the card ----------
const plateBody = k.plateHtml({
  fig: "Fig 1",
  title: "Electric eel · Electrophorus",
  hint: "D discharge · M mode · ← → cells · ↑ ↓ columns",
  readout: `${HUNT_N.toLocaleString("en-US")} cells × 0.15 V = ${volts(HUNT_N)} V · 1 column`,
  keys: [
    { mark: "lit", label: "Cells and organ firing now" },
    { mark: "raised", label: "Organs in use for the chosen mode; the model column stands for whichever organ fires" },
  ],
  caption: `An electric eel's electric organs are stacks of flat cells, electrocytes, each giving about ${EEL.cellV * 1000} mV when it fires. In series they add: ${HUNT_N.toLocaleString("en-US")} cells make ${volts(HUNT_N)} V, and large eels reach over ${EEL.big} V (Schroeder et al. 2017). Side by side in parallel, columns add current instead, up to about ${EEL.amp} A. The record is ${EEL.record} V, from a Volta's electric eel (de Santana et al. 2019). The bench model is illustrative: ${DISCS} discs per column, the firing slowed about 1,000 times from a discharge that lasts about ${EEL.pulseMs} ms.`,
  body: `<div class="iso-stage" tabindex="0" role="group" aria-label="Electric eel and a bench model of its electric organ. D fires a discharge; M switches between sensing and hunting; left and right arrows change the cells in series; up and down change the columns in parallel. Hover or tap a part to read about it.">${svg}</div>
<div class="pc-controls"><button type="button" class="pc-btn ee-fire" data-fire aria-keyshortcuts="D">Discharge</button><span class="pc-group" role="group" aria-label="Mode"><button type="button" class="pc-btn" data-mode="sense" aria-pressed="false">Sense</button><button type="button" class="pc-btn" data-mode="hunt" aria-pressed="true">Hunt</button></span><label class="pc-group ee-range">cells in series <input type="range" min="0" max="${SERIES.length - 1}" step="1" value="${SERIES.indexOf(HUNT_N)}" data-series aria-label="Cells in series"><b data-series-value>${HUNT_N.toLocaleString("en-US")}</b></label><span class="pc-group" role="group" aria-label="Columns in parallel">columns <button type="button" class="pc-btn" data-col-minus aria-label="One column fewer" disabled>−</button><b data-col-value>1</b><button type="button" class="pc-btn" data-col-plus aria-label="One more column">+</button></span>${EXPAND_BUTTON}<span class="pc-live" aria-live="polite" data-live></span></div>`,
});

const CSS = `
.anatomy-embed .ee-organ{fill:var(--anatomy-face);fill-opacity:.0;transition:fill-opacity .3s,fill .12s}
.anatomy-embed [data-organ][data-mode-on] .ee-organ{fill:var(--anatomy-mid);fill-opacity:.28}
.anatomy-embed [data-organ][data-firing] .ee-organ{fill:var(--anatomy-lit);fill-opacity:.9}
.anatomy-embed .ee-organ-edge{fill:none}
.anatomy-embed .ee-fin>.iso-fill,.anatomy-embed .ee-fin>.iso-top,.anatomy-embed .ee-fin>.iso-shade{fill:var(--anatomy-shade-0)!important}
.anatomy-embed .ee-window{fill:none;stroke-dasharray:none}
.anatomy-embed [data-cell][data-lit] .iso-fill,.anatomy-embed [data-cell][data-lit] .iso-top,.anatomy-embed [data-cell][data-lit] .iso-shade{fill:var(--anatomy-lit)}
.anatomy-embed [data-cell][data-off],.anatomy-embed [data-column][data-off]{opacity:.16}
.anatomy-embed [data-column]{transition:opacity .3s}
.anatomy-embed [data-btn]{cursor:pointer}
.anatomy-embed .ee-range input{width:100px;accent-color:var(--text)}
.anatomy-embed .ee-range b,.anatomy-embed .pc-group b{min-width:38px;text-align:center;font-weight:700}
.anatomy-embed .ee-sources{font-size:.9rem;color:var(--muted);margin:10px 0 0}
.anatomy-embed .ee-sources a,.anatomy-embed .pc-part a,.anatomy-embed .iso-legend a{color:var(--text)}
@media (max-width:600px){.anatomy-embed .ee-range input{width:96px}}
`;
const sources = `<p class="ee-sources">Sources: ${Object.keys(SOURCES).map(cite).join(" · ")}. The ${EEL.sense} V sensing pulse is Xu &amp; Lavan 2008 (Nature Nanotechnology), as summarised on Wikipedia.</p>`;
const html = embedHtml({
  slug: "electric-eel", plate: plateBody, parts: partsHtml(PARTS, { extra: sources, tip: "Point at a part, or focus it, to find it in the figure." }), css: CSS,
  task: "Press Discharge and watch the voltmeter climb as the cells fire. Drag cells in series down to 67: that is a sensing pulse, about 10 V. Then add columns: the ammeter climbs, the voltmeter doesn't move. Last, switch to Sense and back to Hunt and see which organs light.",
  live,
});
page("electric-eel", html, {
  title: "Anatomy of an electric eel",
  lede: "Most of an electric eel is battery. Thousands of flat cells, each worth about 0.15 V, are stacked in series so their voltages add, and fired by one nerve signal almost at once.",
});
