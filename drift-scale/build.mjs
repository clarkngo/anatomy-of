// Anatomy of model drift, for AI 430 Module 3 (Observability): data drift versus concept drift,
// and which signal catches which.
//
// A bench counting scale stands in for the model. The load on its pan is the input; the stored
// reference piece weight (REF) is what it learned in training; the COUNT it reads is its
// prediction. Two instruments watch it:
//   - On the left, the drift report: eight glass tubes, one per weight bin. Each week's loads drop
//     in as balls, and an engraved ring on each tube marks the training data's level. A dial reads
//     the drift score (PSI over the eight bins) against the alert threshold. It sees inputs only.
//   - On the right, the label check: the true counts, counted by hand, arrive on tickets two weeks
//     late. A dial reads the error between the scale's count and the hand count.
// Data drift: a new supplier packs bigger boxes, so the loads move; the tubes fill differently and
// the drift lamp lights, while the count is still right. Concept drift: the pieces get lighter,
// so the same load now holds more of them; the tubes look just like training and only the late
// labels show the scale under-counting.
//
// True to the lesson: the definitions, the reference (training data, not last week), a statistic
// per feature (PSI), a threshold that someone chooses, drift as the early warning and accuracy as
// the later, certain one that needs labels. The weekly drift scores are the AI 430 Module 3
// simulator's (temp_c, 50% injected drift from week 5): the tube contents are solved so that
// their PSI against the training bins is exactly that score. Illustrative: the scale, the piece
// weights (50 g, then 45 g), the error in pieces, its 2-piece alert line and the 2-week label lag.
import { k, EXPAND_BUTTON, embedHtml, partsHtml, page } from "../tools/embed.mjs";
import { calloutLayer, CALLOUT_CSS, CALLOUT_JS, LABELS_BUTTON } from "../tools/callouts.mjs";

// ---------- the model ----------
const WEEKS = 8, START = 5, LAG = 2, BALLS = 40;
const BASE = [0.03, 0.04, 0.02, 0.05, 0.04, 0.03, 0.05, 0.04]; // the simulator's weekly noise
const SCORE = (w, drift) => (drift && w >= START ? BASE[w - 1] + 0.5 * 1 * 0.12 * (w - 4) : BASE[w - 1]); // simulator, temp_c at 50 %
const BIN_LO = 1.5, BIN_W = 0.25; // eight bins of box weight, 1.50 to 3.50 kg
const MID = Array.from({ length: 8 }, (_, i) => BIN_LO + BIN_W * (i + 0.5));
const REF = [0.03, 0.08, 0.16, 0.23, 0.23, 0.16, 0.08, 0.03]; // the training data
const HEAVY = [0.01, 0.02, 0.04, 0.09, 0.17, 0.24, 0.24, 0.19]; // the new supplier's bigger boxes
const NOISE = [
  [1, -1, 2, -1, -2, 1, 1, -1], [-1, 2, -1, -2, 1, 2, -2, 1], [1, 1, -2, 1, -1, -1, 2, -1], [-1, -1, 2, 2, -2, -1, 1, 0],
  [1, -2, 1, -1, 2, -1, -1, 1], [-1, 1, -1, 2, -1, 1, -2, 1], [1, -1, -1, 1, 2, -2, 1, -1], [-1, 1, 2, -2, -1, 1, 1, -1],
];
const psi = (cur) => cur.reduce((s, c, i) => s + (c - REF[i]) * Math.log(c / REF[i]), 0);
const mix = (a, e, w) => { const c = REF.map((r, i) => ((1 - a) * r + a * HEAVY[i]) * (1 + e * NOISE[w - 1][i])); const t = c.reduce((s, v) => s + v, 0); return c.map((v) => v / t); };
const solve = (f, target, lo, hi) => { for (let n = 0; n < 80; n++) { const m = (lo + hi) / 2; if (f(m) < target) lo = m; else hi = m; } return (lo + hi) / 2; };
const PIECE = { trained: 50, lighter: 45 }; // grams per piece (illustrative)
const ERR_BASE = [0.6, 0.7, 0.5, 0.6, 0.7, 0.6, 0.5, 0.6]; // hand-count vs scale, pieces (illustrative)
const ERR_ALERT = 2, THRESHOLDS = [0.04, 0.1, 0.2, 0.4];
const KINDS = [
  { id: "none", label: "NONE", short: "no drift" },
  { id: "data", label: "DATA", short: "data drift" },
  { id: "concept", label: "CONCEPT", short: "concept drift" },
  { id: "both", label: "BOTH", short: "data and concept drift" },
];
function weeksOf(kind) {
  const data = kind === "data" || kind === "both", concept = kind === "concept" || kind === "both";
  return Array.from({ length: WEEKS }, (_, j) => {
    const w = j + 1, score = SCORE(w, data);
    const e = solve((x) => psi(mix(0, x, w)), BASE[w - 1], 0, 0.45);
    const a = data && w >= START ? solve((x) => psi(mix(x, e, w)), score, 0, 1) : 0;
    const cur = mix(a, e, w);
    const got = psi(cur);
    if (Math.abs(got - score) > 1e-6 || cur.some((c) => c <= 0)) throw new Error(`week ${w}: psi ${got} for ${score}`);
    const kg = cur.reduce((s, c, i) => s + c * MID[i], 0) / cur.reduce((s, c) => s + c, 0);
    const piece = concept && w >= START ? PIECE.lighter : PIECE.trained;
    const said = Math.round((kg * 1000) / PIECE.trained), truth = Math.round((kg * 1000) / piece);
    const err = ERR_BASE[w - 1] + kg * 1000 * (1 / piece - 1 / PIECE.trained);
    return { w, score: Math.round(score * 100) / 100, balls: cur.map((c) => Math.round(c * BALLS)), kg: Math.round(kg * 100) / 100, said, truth, err: Math.round(err * 10) / 10 };
  });
}
const RUNS = Object.fromEntries(KINDS.map((d) => [d.id, weeksOf(d.id)]));
const REF_BALLS = REF.map((r) => r * BALLS);

// ---------- world ----------
const W = 640, H = 420;
const PLATE = { x: -137, y: -66, w: 264, d: 136, r: 9 };
const PLATE_H = 9, FOOT_H = 5;
const box = (cx, cy, w, d, r = 0.8) => ({ x: cx - w / 2, y: cy - d / 2, w, d, r });
// the drift report: a rack of tubes on a base, under a header
const RACK = { x: -130, y: -58, w: 84, d: 38, r: 1.6 }, RACK_H = 7;
const TUBE = { y: -50, r: 3, z0: RACK_H, z1: 43, x: (i) => RACK.x + 11 + i * 8.6 };
const BALL_R = 1.45;
const HEADER = { x: RACK.x + 2, y: -54.5, w: RACK.w - 4, d: 9, r: 1 }, HEADER_H = 5;
const POSTS = [RACK.x + 5, RACK.x + RACK.w - 5];
const DIAL_L = { x: RACK.x + 24, y: -31, r: 8.5, max: 0.5, count: 10, every: 2, z: RACK_H };
const WIN_L = { x: RACK.x + 38, y: -34, w: 17, d: 6.4 };
const LAMP_L = { x: RACK.x + 72, y: -31 };
// the scale
const BODY = { x: -38, y: -40, w: 80, d: 64, r: 2 }, BODY_Z = 2, BODY_H = 10, BZ = BODY_Z + BODY_H;
const PAN = { x: -31, y: -36, w: 66, d: 40, r: 2 }, PAN_Z = BZ + 2, PAN_H = 1.4;
const CARTON = { cx: 2, cy: -16, w: 30, d: 22 };
const WINS = { weight: { x: -34, w: 20 }, ref: { x: -11, w: 16 }, count: { x: 8, w: 20 } }, WIN_Y = 10;
// the label check: a ticket rail, a counting tray and a pedestal with the error dial
const RAIL = { y: -40, x0: 52.5, x1: 117.5, z: 31, base: { x: 50, y: -46, w: 70, d: 11, r: 1.2 } };
const TICKET = { w: 13, top: 29.4, h: 13, x: (s) => 63 + s * 14.5 };
const TRAY = { x: 54, y: -32, w: 62, d: 10, r: 1.2 };
const PED = { x: 50, y: -18, w: 70, d: 24, r: 1.6 }, PED_H = 7;
const DIAL_R = { x: PED.x + 18, y: -6, r: 8.5, max: 10, count: 10, every: 5, z: PED_H };
const WIN_R = { x: PED.x + 31, y: -9, w: 17, d: 6.4 };
const LAMP_R = { x: PED.x + 62, y: -6 };
// the panel
const PANEL = { x: -131, y: 34, w: 250, d: 28, r: 2 }, PANEL_H = 5, ROW_Y = 45;
const WEEK_X = (i) => -122 + i * 10; // i = 0 is the training reference
const KIND_X = (j) => -30 + j * 13;
const THR_X = (j) => 30 + j * 12;

const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), ...k.boxCorners(HEADER, 0, TUBE.z1 + HEADER_H), [RAIL.x1, RAIL.y, RAIL.z + 3], [RAIL.x0, RAIL.y, RAIL.z + 3]],
  W, H, { pad: 10, azimuth: 64, elevation: 36 },
);
const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const Dt = (points, style) => k.dotsSvg(points, style);
const screws = (list, z, size = 0.45) => Dt(list.map(([x, y]) => at([x, y, z])), { size });
const topText = (x, y, z, text, size, tone = "mid", anchor = "start", extra = "") => k.faceTextSvg(k.topMatrix([x, y], z, P, "x"), text, { size, tone, anchor }).replace("<text", `<text${extra}`);
const frontText = (x, y, z, text, size, tone = "mid", anchor = "start", extra = "") => k.faceTextSvg(k.sideMatrix([x, y], z, P, "left"), text, { size, tone, anchor }).replace("<text", `<text${extra}`);
const depth = (x, y, z = 0) => k.depthOf([x, y, z], P);

// ---------- bench ----------
function plate() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
  for (const [x, y] of k.corners(PLATE, 22).sort((a, b) => depth(...a) - depth(...b))) {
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

// a dial lying flat on a top face: rim, face, ticks, numbers, a threshold index and a needle
const angleOf = (dial, v) => -2.15 + 4.3 * Math.max(0, Math.min(1, v / dial.max));
function dial(d, key, labels) {
  const out = [];
  out.push(S(k.cylinder(d.x, d.y, d.r + 1.2, d.z, 0.9, P, 40, 0.2), { tone: "mid" }));
  out.push(S(k.cylinder(d.x, d.y, d.r, d.z + 0.9, 0.2, P, 40), { tone: "hi", crease: "none" }));
  const z = d.z + 1.1;
  const t = k.radialTicks(d.x, d.y, d.r - 0.6, d.count, d.every, z, [1, 1.9], P, -2.15, 4.3);
  out.push(L(k.ring(d.x, d.y, d.r - 0.6, z, P, 48), { tone: "lo" }));
  out.push(L(t.minor, { tone: "lo" }) + L(t.major, { tone: "mid" }));
  labels.forEach(([v, text]) => {
    const a = angleOf(d, v), rr = d.r - 4;
    out.push(topText(d.x + Math.sin(a) * rr, d.y - Math.cos(a) * rr + 0.6, z, text, 1.5, "lo", "middle"));
  });
  out.push(`<path class="iso-line" data-tone="lit" data-index="${key}" d=""/>`);
  out.push(`<path class="iso-line db-needle" data-tone="hi" data-free="" data-needle="${key}" d=""/>`);
  out.push(S(k.cylinder(d.x, d.y, 1.1, z, 0.6, P, 16), { tone: "mid" }));
  return out.join("");
}
function lamp(x, y, z, key) {
  return L(k.ring(x, y, 3, z, P, 20), { tone: "lo" }) + `<g data-lamp="${key}">${S(k.cylinder(x, y, 2.1, z, 1.1, P, 20), { tone: "mid" })}</g>`;
}
function window(x, y, w, d, z, key, size = 2.6) {
  return S(k.slabOf({ x, y, w, d, r: 0.6 }, z, 0.5, P, 2), { tone: "lo", crease: "none" }) + topText(x + w - 1.4, y + d - 1.7, z + 0.5, "—", size, "hi", "end", ` data-win="${key}"`);
}

// ---------- the drift report ----------
function rackBase() {
  const out = [S(k.slabOf(RACK, 0, RACK_H, P, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(RACK, 2.4, P, 4), { tone: "faint" }) })];
  // eight sockets the tubes stand in, and the bin edges engraved under them
  for (let i = 0; i < 8; i++) out.push(L(k.ring(TUBE.x(i), TUBE.y, TUBE.r + 1.3, RACK_H, P, 24), { tone: "lo" }));
  ["1.5", "2.0", "2.5", "3.0", "3.5 kg"].forEach((t, j) => out.push(topText(TUBE.x(0) - 4.3 + j * 17.2, TUBE.y + 7.4, RACK_H, t, 1.5, "lo", "middle")));
  out.push(L(k.lineOnTop([RACK.x, TUBE.y + 9.6], [RACK.x + RACK.w, TUBE.y + 9.6], RACK_H, P), { tone: "faint" }));
  out.push(dial(DIAL_L, "drift", [[0, "0"], [0.1, ".1"], [0.2, ".2"], [0.3, ".3"], [0.4, ".4"], [0.5, ".5"]]));
  out.push(window(WIN_L.x, WIN_L.y, WIN_L.w, WIN_L.d, RACK_H, "score"));
  out.push(topText(WIN_L.x, WIN_L.y + WIN_L.d + 2.6, RACK_H, "PSI vs TRAINING", 1.5, "lo"));
  out.push(topText(WIN_L.x, WIN_L.y + WIN_L.d + 5, RACK_H, "ALERT ABOVE", 1.5, "lo"));
  out.push(topText(WIN_L.x + 11.4, WIN_L.y + WIN_L.d + 5, RACK_H, "0.10", 1.5, "hi", "start", " data-thrtext"));
  out.push(lamp(LAMP_L.x, LAMP_L.y, RACK_H, "drift"));
  out.push(topText(LAMP_L.x, LAMP_L.y + 6, RACK_H, "INPUTS", 1.5, "lo", "middle"));
  out.push(topText(LAMP_L.x, LAMP_L.y + 8.2, RACK_H, "MOVED", 1.5, "lo", "middle"));
  out.push(frontText(RACK.x + 5, RACK.y + RACK.d, 4.4, "DRIFT REPORT · INPUTS ONLY", 1.9, "lo"));
  out.push(screws(k.corners(RACK, 2.4), RACK_H, 0.4));
  // the feed connector on the base's right face
  out.push(S(k.slabOf({ x: RACK.x + RACK.w, y: -32, w: 1.8, d: 6, r: 0.3 }, 1.4, 4.2, P, 1), { tone: "mid" }));
  return out.join("");
}
// a tube: the glass behind the balls, then the balls (live), then the glass in front
function tubeBack(i) {
  const x = TUBE.x(i), out = [];
  out.push(S(k.cylinder(x, TUBE.y, TUBE.r + 0.6, RACK_H, 1.6, P, 28), { tone: "mid" }));
  out.push(S(k.cylinder(x, TUBE.y, TUBE.r, RACK_H + 1.6, TUBE.z1 - RACK_H - 1.6, P, 28), { tone: "lo", className: "db-glass" }));
  return out.join("");
}
function tubeFront(i) {
  const x = TUBE.x(i), out = [];
  // the training level, engraved as a ring around the glass
  const zr = TUBE.z0 + 1.6 + REF_BALLS[i] * BALL_R * 2;
  out.push(L(k.sideArc(x, TUBE.y, TUBE.r, zr, P, 20), { tone: "lit", className: "db-ref" }));
  // a glint down the glass, ending on the base collar and the header
  const v = k.towardViewer(P), n = Math.hypot(v[0], v[1]), gx = x + (-v[1] / n) * TUBE.r * 0.55 + (v[0] / n) * TUBE.r * 0.8, gy = TUBE.y + (v[0] / n) * TUBE.r * 0.55 + (v[1] / n) * TUBE.r * 0.8;
  out.push(k.fadeLineSvg([at([gx, gy, RACK_H + 4]), at([gx, gy, TUBE.z1 - 3])], { fade: [0.3, 0.3], tone: "faint" }));
  out.push(L(k.sideArc(x, TUBE.y, TUBE.r, RACK_H + 1.6, P, 20), { tone: "lo" }));
  return out.join("");
}
function header() {
  const out = [];
  for (const x of POSTS) out.push(S(k.slabOf(box(x, TUBE.y, 4, 5, 0.6), RACK_H, TUBE.z1 - RACK_H, P, 2, 0.3), { tone: "mid" }));
  out.push(S(k.slabOf(HEADER, TUBE.z1, HEADER_H, P, 2, 0.5), { tone: "mid", inner: L(k.sideSeam(HEADER, TUBE.z1 + 2, P, 2), { tone: "faint" }) }));
  const z = TUBE.z1 + HEADER_H;
  for (let i = 0; i < 8; i++) out.push(S(k.cylinder(TUBE.x(i), TUBE.y, 2.4, z, 0.1, P, 20), { tone: "lo", crease: "none" }) + L(k.ring(TUBE.x(i), TUBE.y, 3.1, z, P, 20), { tone: "lo" }));
  out.push(frontText(HEADER.x + 4, HEADER.y + HEADER.d, TUBE.z1 + 3.4, "EACH BALL ≈ 25 BOXES · RING = TRAINING", 1.6, "lo"));
  out.push(screws([[HEADER.x + 2, HEADER.y + 2], [HEADER.x + HEADER.w - 2, HEADER.y + 2], [HEADER.x + 2, HEADER.y + HEADER.d - 2], [HEADER.x + HEADER.w - 2, HEADER.y + HEADER.d - 2]], z, 0.35));
  return out.join("");
}
function rack() {
  const items = [];
  for (let i = 0; i < 8; i++) items.push([depth(TUBE.x(i), TUBE.y), tubeBack(i) + `<g data-balls="${i}"></g>` + tubeFront(i)]);
  return rackBase() + items.sort((a, b) => a[0] - b[0]).map((t) => t[1]).join("") + header();
}

// ---------- the scale ----------
function scale() {
  const out = [];
  for (const [x, y] of k.corners(BODY, 6).sort((a, b) => depth(...a) - depth(...b))) out.push(S(k.cylinder(x, y, 2.6, 0, BODY_Z, P, 18), { tone: "lo" }));
  out.push(S(k.slabOf(BODY, BODY_Z, BODY_H, P, 6, 0.8), { tone: "mid", inner: L(k.sideSeam(BODY, BODY_Z + 3, P, 6), { tone: "faint" }) }));
  // the display band: weight, the reference piece weight it learned, and the count
  for (const [key, label] of [["weight", "WEIGHT kg"], ["ref", "REF g/pc"], ["count", "COUNT pcs"]]) {
    const w = WINS[key];
    out.push(window(w.x, WIN_Y, w.w, 6.4, BZ, key, 3));
    out.push(topText(w.x, WIN_Y + 9.2, BZ, label, 1.6, "lo"));
  }
  out.push(L(k.lineOnTop([BODY.x, WIN_Y - 2.4], [BODY.x + BODY.w, WIN_Y - 2.4], BZ, P), { tone: "faint" }));
  // a level and a tare key
  out.push(L(k.ring(36, 12.6, 2.4, BZ, P, 18), { tone: "lo" }) + Dt([at([36.4, 12.3, BZ])], { size: 0.7, tone: "hi" }));
  out.push(L(k.ring(36, 19.4, 2.2, BZ, P, 16), { tone: "faint" }) + S(k.cylinder(36, 19.4, 1.5, BZ, 0.7, P, 16), { tone: "mid" }));
  out.push(frontText(BODY.x + 5, BODY.y + BODY.d, BODY_Z + 6.4, "COUNTING SCALE · THE MODEL", 2, "lo"));
  out.push(screws([[BODY.x + 2.4, BODY.y + BODY.d - 2.4], [BODY.x + BODY.w - 2.4, BODY.y + BODY.d - 2.4], [BODY.x + 2.4, BODY.y + 2.2], [BODY.x + BODY.w - 2.4, BODY.y + 2.2]], BZ, 0.4));
  // connectors: the load feed out of the back corner, the count out of the right face
  out.push(S(k.slabOf({ x: BODY.x + 2, y: BODY.y + 0.6, w: 5, d: 2.6, r: 0.3 }, BZ, 1.6, P, 1), { tone: "mid" }));
  out.push(S(k.slabOf({ x: BODY.x + BODY.w, y: -12, w: 1.8, d: 6, r: 0.3 }, BODY_Z + 2.4, 4.4, P, 1), { tone: "mid" }));
  // the spider and the pan
  out.push(S(k.cylinder(CARTON.cx, CARTON.cy, 7, BZ, PAN_Z - BZ, P, 28), { tone: "lo" }));
  out.push(S(k.slabOf(PAN, PAN_Z, PAN_H, P, 6, 0.5), { tone: "hi", inner: L(k.planOutline(k.insetPlan(PAN, 2.2), PAN_Z + PAN_H, P, 6), { tone: "faint" }) }));
  return out.join("");
}

// ---------- the label check ----------
function rail() {
  const out = [S(k.slabOf(RAIL.base, 0, 2.6, P, 4, 0.4), { tone: "mid" })];
  out.push(screws(k.corners(RAIL.base, 2), 2.6, 0.35));
  const post = (x) => S(k.slabOf(box(x, RAIL.y, 3, 3, 0.5), 2.6, RAIL.z - 2.6, P, 2, 0.2), { tone: "mid" });
  out.push(post(RAIL.x0));
  out.push(`<g data-tickets></g>`);
  out.push(post(RAIL.x1));
  out.push(S(k.slabOf({ x: RAIL.x0 - 2.5, y: RAIL.y - 1.5, w: RAIL.x1 - RAIL.x0 + 5, d: 3, r: 0.6 }, RAIL.z, 2.6, P, 2, 0.3), { tone: "mid" }));
  out.push(frontText(RAIL.base.x + 3, RAIL.base.y + RAIL.base.d, 1.9, "LABELS · HAND COUNTS, 2 WEEKS LATE", 1.4, "lo"));
  return out.join("");
}
function tray() {
  const out = [S(k.slabOf(TRAY, 0, 2.4, P, 4, 0.4), { tone: "mid" })];
  const inner = { x: TRAY.x + 1.6, y: TRAY.y + 1.6, w: TRAY.w - 18, d: TRAY.d - 3.2, r: 0.6 };
  out.push(S(k.slabOf(inner, 2.4, 0.1, P, 2), { tone: "lo", crease: "none" }));
  // counted in fives: ten groups of five pieces, the way a pharmacist's tray is used
  const dots = [];
  for (let g = 0; g < 10; g++) for (let p = 0; p < 5; p++) dots.push(at([inner.x + 2.4 + g * 4.2 + (p % 3) * 1.1, inner.y + 2 + Math.floor(p / 3) * 1.6 + (p % 3 === 1 ? 0.8 : 0), 2.5]));
  out.push(Dt(dots, { size: 0.55, tone: "hi" }));
  // the counting channel and its spatula
  const ch = { x: TRAY.x + TRAY.w - 15, y: TRAY.y + 1.6, w: 13.4, d: TRAY.d - 3.2, r: 0.6 };
  out.push(S(k.slabOf(ch, 2.4, 0.1, P, 2), { tone: "lo", crease: "none" }));
  out.push(S(k.slabOf({ x: ch.x + 3, y: ch.y + 2.2, w: 9, d: 2.4, r: 0.6 }, 2.5, 0.6, P, 2), { tone: "hi" }));
  return out.join("");
}
function pedestal() {
  const out = [S(k.slabOf(PED, 0, PED_H, P, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(PED, 2.4, P, 4), { tone: "faint" }) })];
  out.push(dial(DIAL_R, "error", [[0, "0"], [5, "5"], [10, "10"]]));
  out.push(window(WIN_R.x, WIN_R.y, WIN_R.w, WIN_R.d, PED_H, "error"));
  out.push(topText(WIN_R.x, WIN_R.y + WIN_R.d + 2.6, PED_H, "ERROR, PCS", 1.5, "lo"));
  out.push(topText(WIN_R.x, WIN_R.y + WIN_R.d + 5, PED_H, "ALERT ABOVE 2", 1.5, "lo"));
  out.push(topText(WIN_R.x, WIN_R.y - 1.4, PED_H, "", 1.5, "lo", "start", " data-labelweek"));
  out.push(lamp(LAMP_R.x, LAMP_R.y, PED_H, "error"));
  out.push(topText(LAMP_R.x, LAMP_R.y + 6, PED_H, "ANSWERS", 1.5, "lo", "middle"));
  out.push(topText(LAMP_R.x, LAMP_R.y + 8.2, PED_H, "WRONG", 1.5, "lo", "middle"));
  out.push(frontText(PED.x + 4, PED.y + PED.d, 4.4, "LABEL CHECK · COUNT vs HAND COUNT", 1.9, "lo"));
  out.push(screws(k.corners(PED, 2.4), PED_H, 0.4));
  out.push(S(k.slabOf({ x: PED.x + 2, y: PED.y + 1.4, w: 5, d: 2.6, r: 0.3 }, PED_H, 1.6, P, 1), { tone: "mid" }));
  return out.join("");
}

// ---------- the cables ----------
// the load reaches the drift report; the count and the labels reach the label check
const cableL = () => k.wireSvg(at([BODY.x + 4.5, BODY.y + 1.9, BZ + 1.6]), at([RACK.x + RACK.w + 1.8, -29, 3.5]), { tone: "lo", size: 1.1, via: [at([BODY.x - 2, BODY.y + 1.9, 0.6]), at([RACK.x + RACK.w + 5, -29, 0.6])] });
const cableR = () => k.wireSvg(at([BODY.x + BODY.w + 1.8, -9, BODY_Z + 4.6]), at([PED.x + 4.5, PED.y + 2.7, PED_H + 1.6]), { tone: "lo", size: 1.1, via: [at([BODY.x + BODY.w + 3.5, -9, 0.6]), at([PED.x - 2.5, PED.y + 2.7, 0.6]), at([PED.x - 2.5, PED.y + 2.7, PED_H + 1.6])] });

// ---------- the panel ----------
function panel() {
  const out = [S(k.slabOf(PANEL, 0, PANEL_H, P, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(PANEL, 2, P, 4), { tone: "faint" }) })];
  const z = PANEL_H;
  const small = (x, key, l1, l2) => {
    out.push(L(k.ring(x, ROW_Y, 2.5, z, P, 16), { tone: "faint" }));
    out.push(`<g ${key}>${S(k.cylinder(x, ROW_Y, 1.7, z, 0.9, P, 16), { tone: "mid" })}</g>`);
    out.push(topText(x, ROW_Y + 5.6, z, l1, 1.5, "lo", "middle"));
    if (l2) out.push(topText(x, ROW_Y + 7.9, z, l2, 1.4, "lo", "middle"));
  };
  out.push(topText(WEEK_X(0) - 3, ROW_Y - 5.2, z, "WEEK", 1.8, "lo"));
  small(WEEK_X(0), `data-week="0"`, "TRAIN", "");
  for (let i = 1; i <= WEEKS; i++) small(WEEK_X(i), `data-week="${i}"`, String(i), i === START ? "DRIFT" : "");
  out.push(L(k.lineOnTop([WEEK_X(START) - 5.25, ROW_Y - 3.4], [WEEK_X(WEEKS) + 2.5, ROW_Y - 3.4], z, P), { tone: "lo" }) + screws([[WEEK_X(START) - 5.25, ROW_Y - 3.4], [WEEK_X(WEEKS) + 2.5, ROW_Y - 3.4]], z, 0.35));
  out.push(topText(KIND_X(0) - 3, ROW_Y - 5.2, z, "WHAT DRIFTS", 1.8, "lo"));
  KINDS.forEach((d, j) => small(KIND_X(j), `data-kind="${j}"`, d.label, ""));
  out.push(topText(THR_X(0) - 3, ROW_Y - 5.2, z, "DRIFT ALERT ABOVE", 1.8, "lo"));
  THRESHOLDS.forEach((t, j) => small(THR_X(j), `data-thr="${j}"`, t.toFixed(2), ""));
  // a label plate on the right
  const plateAt = box(98, ROW_Y + 1.5, 40, 12, 0.8);
  out.push(S(k.slabOf(plateAt, z, 0.6, P, 2), { tone: "mid", crease: "none" }));
  out.push(topText(plateAt.x + 2.4, plateAt.y + 4.4, z + 0.6, "DRIFT MONITOR · AI 430 M3", 1.8, "mid"));
  out.push(L([0, 1].map((r) => k.lineOnTop([plateAt.x + 2.4, plateAt.y + 7 + r * 2.4], [plateAt.x + plateAt.w - 2.4, plateAt.y + 7 + r * 2.4], z + 0.6, P)).join(""), { tone: "faint", free: true }));
  out.push(screws(k.corners(plateAt, 1.2), z + 0.6, 0.3));
  out.push(frontText(PANEL.x + 4, PANEL.y + PANEL.d, 3.2, "INPUTS ARE WATCHED ON THE LEFT · ANSWERS ON THE RIGHT, ONCE LABELS ARRIVE", 1.9, "lo"));
  out.push(screws(k.corners(PANEL, 2.6), z, 0.4));
  return out.join("");
}

// ---------- assemble ----------
const part = (id, svg) => `<g data-part="${id}">${svg}</g>`;
const FIGURE_LABEL = `A bench counting scale stands for the model: a box of parts on its pan is the input, the reference piece weight it learned in training is REF, and the COUNT window is its prediction. On the left, a drift report: eight glass tubes, one per weight bin, fill with this week's loads as balls, and a ring on each tube marks the training data's level; a dial reads the drift score against the alert threshold and a lamp lights when inputs move. On the right, a label check: hand counts arrive on tickets two weeks late, and a dial reads the error between the scale's count and the hand count, with a lamp for wrong answers. A panel in front steps through eight weeks, chooses what drifts (nothing, the data, the concept or both) and the drift alert threshold.`;
const BODY_SVG = [
  plate(),
  part("labels", rail()),
  part("report", rack()),
  part("report", cableL()),
  part("check", cableR()),
  part("scale", scale() + `<g data-carton></g>`),
  part("labels", tray()),
  part("check", pedestal()),
  part("panel", panel()),
];
const svg = k.figureSvg({ width: W, height: H, label: FIGURE_LABEL, body: BODY_SVG });

// ---------- parts ----------
const PARTS = [
  { id: "scale", act: "scale", title: "The counting scale (the model)", fact: "COUNT = weight ÷ REF · REF learned in training", text: "The scale learned one thing in training: a piece weighs 50 g. It turns each load into a count with that number. It never sees the right answer, only the load, which is why it can be wrong without any error showing." },
  { id: "report", act: "report", title: "The drift report: inputs only", fact: "PSI per feature · this week vs training", text: "It compares this week's loads with the training data, bin by bin, and scores the difference with PSI, as Evidently does for a feature. The training data is the reference, not last week, so slow drift can't hide. It needs no labels, so it warns early, but it can only see inputs that move." },
  { id: "labels", act: "labels", title: "Labels, arriving late", fact: "true answers arrive 2 weeks late (illustrative)", text: "The right answer for a box is its hand count, and it comes later than the prediction. In the lesson's demand model, the actual orders arrive after the day is over. Until the labels arrive, accuracy can't be computed at all." },
  { id: "check", act: "check", title: "The label check: answers against labels", fact: "error = |count − hand count| · alert above 2 pcs", text: "It compares what the scale said with what the boxes really held. It's the only signal that catches concept drift, where the inputs look just like training but the right answer has changed. It's certain, but it's late." },
  { id: "panel", act: "panel", title: "The panel: weeks, drift and threshold", fact: "drift from week 5 · threshold 0.04 / 0.10 / 0.20 / 0.40", text: "Step through eight weeks with drift from week 5, like the module's simulator. Choose what drifts and where the drift alert sits: too tight and normal weeks alert; too loose and real drift hides." },
];

const DATA = {
  P, W, H, RUNS, KINDS, THRESHOLDS, START, LAG, ERR_ALERT, REF_BALLS, PIECE, BALL_R,
  TUBE: { y: TUBE.y, z0: TUBE.z0 + 1.6, z1: TUBE.z1, xs: Array.from({ length: 8 }, (_, i) => TUBE.x(i)) },
  DIALS: { drift: DIAL_L, error: DIAL_R }, CARTON, PAN_TOP: PAN_Z + PAN_H, RAIL, TICKET: { ...TICKET, xs: [0, 1, 2, 3].map(TICKET.x) },
  parts: Object.fromEntries(PARTS.map(({ id, act, fact }) => [id, { act, fact }])),
  callAt: {
    report: at([TUBE.x(5), TUBE.y, TUBE.z1 + HEADER_H]), score: at([WIN_L.x + 8, WIN_L.y + 3, RACK_H + 0.5]),
    count: at([WINS.count.x + 11, WIN_Y + 3, BZ + 0.5]), carton: at([CARTON.cx + 15, CARTON.cy, PAN_Z + 10]),
    ticket: at([TICKET.x(3), RAIL.y, RAIL.z]), error: at([WIN_R.x + 8, WIN_R.y + 3, PED_H + 0.5]),
    week8: at([WEEK_X(8), ROW_Y, PANEL_H + 0.9]), lampL: at([LAMP_L.x, LAMP_L.y, RACK_H + 1.1]), lampR: at([LAMP_R.x, LAMP_R.y, PED_H + 1.1]),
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
const prev = btn("prev"), next = btn("next"), kindBtn = btn("kindbtn"), thrBtn = btn("thrbtn");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const q = (s) => stage.querySelector(s);
const all = (s, key) => Object.fromEntries([...stage.querySelectorAll(s)].map((e) => [e.dataset[key], e]));
const ballEls = all("[data-balls]", "balls"), wins = all("[data-win]", "win"), lamps = all("[data-lamp]", "lamp");
const weekLamps = all("[data-week]", "week"), kindLamps = all("[data-kind]", "kind"), thrLamps = all("[data-thr]", "thr");
const needles = all("[data-needle]", "needle"), indexes = all("[data-index]", "index");
const cartonEl = q("[data-carton]"), ticketsEl = q("[data-tickets]"), thrText = q("[data-thrtext]"), labelWeek = q("[data-labelweek]");
const groups = [...stage.querySelectorAll("[data-part]")];
const setLit = (el, on) => { const s = el.querySelector(".iso-solid") || el; if (on) s.setAttribute("data-lit", ""); else s.removeAttribute("data-lit"); };
const setText = (el, t) => { if (el.textContent !== t) el.textContent = t; };
const setD = (el, d) => { if (el.getAttribute("d") !== d) el.setAttribute("d", d); };
const follow = (x, target, rate, dt) => { const nx = target + (x - target) * Math.exp(-rate * dt); return Math.abs(nx - target) < 0.004 ? target : nx; };
const f1 = (v) => v.toFixed(1);
const P2 = (p) => { const s = iso(p, D.P); return s[0].toFixed(2) + " " + s[1].toFixed(2); };
function announce(text) { if (liveText.textContent !== text) liveText.textContent = text; }

// ---------- state ----------
let kindIx = 1, thrIx = 1, wk = 0, selected = null;
const run = () => D.RUNS[D.KINDS[kindIx].id];
const weekOf = (w) => (w >= 1 ? run()[w - 1] : null);
const thr = () => D.THRESHOLDS[thrIx];
const alertOf = (w) => { const x = weekOf(w); return !!x && x.score > thr() + 1e-9; };
const labelOf = (w) => weekOf(w - D.LAG); // the labels that have arrived by week w
const errAlert = (w) => { const l = labelOf(w); return !!l && l.err > D.ERR_ALERT; };
function firstAlert() { for (let w = 1; w <= 8; w++) if (alertOf(w)) return w; return 0; }
function firstErr() { for (let w = 1; w <= 8; w++) if (errAlert(w)) return w; return 0; }

// ---------- tubes: balls drain at the start of each week and fall in ----------
const tubes = D.TUBE.xs.map((x, i) => ({ i, x, level: 0, drain: 0, target: 0, key: "" }));
let shownWeek = -1, phase = "idle", clock = 0;
const BR = D.BALL_R, scaleR = BR * D.P.scale;
function ballsSvg(t) {
  const out = [], n = Math.floor(t.level + 1e-6), frac = t.level - n;
  const zAt = (j) => D.TUBE.z0 + BR + j * BR * 2 - t.drain;
  const circle = (z, j) => { const c = iso([t.x, D.TUBE.y, z], D.P); return '<circle class="db-ball" cx="' + c[0].toFixed(2) + '" cy="' + c[1].toFixed(2) + '" r="' + scaleR.toFixed(2) + '"/><circle class="db-glint" cx="' + (c[0] - scaleR * 0.35).toFixed(2) + '" cy="' + (c[1] - scaleR * 0.35).toFixed(2) + '" r="' + (scaleR * 0.28).toFixed(2) + '"/>'; };
  for (let j = 0; j < n; j++) { const z = zAt(j); if (z - BR > D.TUBE.z0 - 0.5) out.push(circle(z, j)); }
  if (frac > 0.02 && !t.drain) { const zt = zAt(n), z = zt + (1 - frac) * (D.TUBE.z1 - BR - zt); out.push(circle(z, n)); }
  return out.join("");
}
function tubesTick(dt, calm) {
  const want = weekOf(wk), targets = want ? want.balls : D.REF_BALLS.map(() => 0);
  let busy = false;
  if (calm) { for (const t of tubes) { t.level = targets[t.i]; t.drain = 0; } shownWeek = wk; phase = "idle"; }
  else if (shownWeek !== wk) {
    // a new batch: open the gates and let this week's balls drain into the base
    if (phase !== "drain") { phase = "drain"; clock = 0; }
    clock += dt;
    for (const t of tubes) t.drain = Math.min(t.level * BR * 2 + BR * 2, clock * clock * 60);
    if (tubes.every((t) => t.drain >= t.level * BR * 2 + BR * 2 - 1e-6)) { for (const t of tubes) { t.level = 0; t.drain = 0; } shownWeek = wk; phase = "fill"; clock = 0; }
    busy = true;
  } else {
    clock += dt;
    for (const t of tubes) {
      const goal = targets[t.i];
      if (t.level < goal) { t.level = Math.min(goal, t.level + dt * 9); busy = true; }
      else if (t.level > goal) { t.level = goal; }
    }
  }
  for (const t of tubes) {
    const key = t.level.toFixed(3) + "|" + t.drain.toFixed(2);
    if (t.key !== key) { t.key = key; ballsEl(t.i).innerHTML = ballsSvg(t); }
  }
  return busy;
}
const ballsEl = (i) => ballEls[i];

// ---------- the carton on the pan ----------
let cartonKey = "";
function cartonSvg(kg) {
  const c = D.CARTON, h = 7 + (kg - 2.2) * 10, z = D.PAN_TOP;
  const plan = { x: c.cx - c.w / 2, y: c.cy - c.d / 2, w: c.w, d: c.d, r: 0.6 };
  let s = solidSvg(slabOf(plan, z, h, D.P, 2, 0.4), { tone: "hi" });
  // the tape along the top, wrapping both ends
  const zt = z + h;
  s += solidSvg(slabOf({ x: plan.x - 0.1, y: c.cy - 1.6, w: c.w + 0.2, d: 3.2, r: 0 }, zt, 0.12, D.P, 1), { tone: "mid", crease: "none" });
  s += solidSvg(slabOf({ x: plan.x + c.w - 0.2, y: c.cy - 1.6, w: 0.32, d: 3.2, r: 0 }, zt - 3, 3.12, D.P, 1), { tone: "mid", crease: "none" });
  // a shipping label on the front with the box's weight
  const lx = plan.x + 4, ly = plan.y + c.d;
  s += solidSvg(slabOf({ x: lx, y: ly, w: 12, d: 0.3, r: 0.2 }, z + h / 2 - 2.6, 5.2, D.P, 1), { tone: "mid", crease: "none" });
  s += faceTextSvg(sideMatrix([lx + 1.2, ly + 0.3], z + h / 2 + 0.9, D.P, "left"), kg.toFixed(2) + " kg", { size: 2, tone: "hi" });
  s += faceTextSvg(sideMatrix([lx + 1.2, ly + 0.3], z + h / 2 - 1.2, D.P, "left"), "PARTS", { size: 1.4, tone: "lo" });
  return s;
}
let cartonKg = 2.5;

// ---------- tickets: hand counts, two weeks late ----------
let ticketKey = "", slide = 0;
function ticketsSvg(w, off) {
  const out = [], newest = w - D.LAG, R = D.RAIL, T = D.TICKET;
  for (let s = 0; s < 4; s++) {
    const lw = newest - (3 - s);
    if (lw < 1) continue;
    const l = weekOf(lw), x = T.xs[s] + (s === 3 ? off : 0), x0 = x - T.w / 2, y = R.y;
    out.push(solidSvg(slabOf({ x: x - 1.2, y: y - 1.9, w: 2.4, d: 3.8, r: 0.3 }, T.top, R.z - T.top, D.P, 1), { tone: "lo" }));
    const wrong = Math.abs(l.truth - l.said) > 0;
    out.push(solidSvg(slabOf({ x: x0, y: y - 0.3, w: T.w, d: 0.6, r: 0.2 }, T.top - T.h, T.h, D.P, 1), { tone: "hi", lit: wrong && s === 3 }));
    const tm = (zz) => sideMatrix([x0 + 1.3, y + 0.3], zz, D.P, "left");
    out.push(faceTextSvg(tm(T.top - 3), "WEEK " + lw, { size: 2, tone: "mid" }));
    out.push(faceTextSvg(tm(T.top - 6.6), l.truth + " pcs", { size: 2.8, tone: "hi" }));
    out.push(faceTextSvg(tm(T.top - 9.4), "scale: " + l.said, { size: 1.7, tone: wrong ? "hi" : "lo" }));
    out.push(faceTextSvg(tm(T.top - 11.6), "HAND COUNT", { size: 1.3, tone: "lo" }));
  }
  return out.join("");
}

// ---------- dials ----------
const dialNow = { drift: 0, error: 0 };
function needleD(key, v) {
  const d = D.DIALS[key], a = -2.15 + 4.3 * Math.max(0, Math.min(1, v / d.max)), z = d.z + 1.75;
  const tip = [d.x + Math.sin(a) * (d.r - 1.3), d.y - Math.cos(a) * (d.r - 1.3), z], tail = [d.x - Math.sin(a) * 2.4, d.y + Math.cos(a) * 2.4, z];
  return "M" + P2(tail) + "L" + P2(tip);
}
function indexD(key, v) {
  const d = D.DIALS[key], a = -2.15 + 4.3 * Math.max(0, Math.min(1, v / d.max)), z = d.z + 1.1;
  const r0 = d.r - 0.6, r1 = d.r + 1.2;
  return "M" + P2([d.x + Math.sin(a) * r0, d.y - Math.cos(a) * r0, z]) + "L" + P2([d.x + Math.sin(a) * r1, d.y - Math.cos(a) * r1, z + 0.9]);
}

// ---------- update ----------
function update(dt, calm) {
  let busy = tubesTick(dt, calm);
  const x = weekOf(wk), l = labelOf(wk);
  // the carton: this week's typical box
  const kg = x ? x.kg : 2.5;
  cartonKg = calm ? kg : follow(cartonKg, kg, 5, dt);
  if (cartonKg !== kg) busy = true;
  const ck = cartonKg.toFixed(3);
  if (ck !== cartonKey) { cartonKey = ck; cartonEl.innerHTML = cartonSvg(cartonKg); }
  setText(wins.weight, x ? x.kg.toFixed(2) : "—");
  setText(wins.ref, D.PIECE.trained.toFixed(1));
  setText(wins.count, x ? String(x.said) : "—");
  // the dials
  for (const [key, v] of [["drift", x ? x.score : 0], ["error", l ? l.err : 0]]) {
    dialNow[key] = calm ? v : follow(dialNow[key], v, 4, dt);
    if (dialNow[key] !== v) busy = true;
    setD(needles[key], needleD(key, dialNow[key]));
  }
  setD(indexes.drift, indexD("drift", thr()));
  setD(indexes.error, indexD("error", D.ERR_ALERT));
  setText(wins.score, x ? x.score.toFixed(2) : "—");
  setText(wins.error, l ? l.err.toFixed(1) : "—");
  setText(thrText, thr().toFixed(2));
  setText(labelWeek, l ? "LABELS: WEEK " + l.w : "NO LABELS YET");
  // the tickets: the newest slides in from the right
  const tk = wk + "|" + kindIx;
  if (tk !== ticketKey) { ticketKey = tk; slide = calm ? 0 : 14; }
  if (slide) { slide = calm ? 0 : follow(slide, 0, 5, dt); busy = true; }
  const sk = tk + "|" + slide.toFixed(2);
  if (ticketsEl._k !== sk) { ticketsEl._k = sk; ticketsEl.innerHTML = ticketsSvg(wk, slide); }
  // lamps
  setLit(lamps.drift, alertOf(wk));
  setLit(lamps.error, errAlert(wk));
  for (let i = 0; i <= 8; i++) setLit(weekLamps[i], i === wk);
  D.KINDS.forEach((d, j) => setLit(kindLamps[j], j === kindIx));
  D.THRESHOLDS.forEach((t, j) => setLit(thrLamps[j], j === thrIx));
  return busy;
}

// ---------- words ----------
const kindName = () => D.KINDS[kindIx].short;
function verdict() {
  const fa = firstAlert(), fe = firstErr(), id = D.KINDS[kindIx].id;
  if (id === "none") return fa ? "false alarm: week " + fa + " is normal noise above " + thr().toFixed(2) : "no drift: every week under " + thr().toFixed(2) + ", count right";
  if (id === "data") return fa ? "drift alert in week " + fa + " · the count is still right: check before retraining" : "the drift is real, but " + thr().toFixed(2) + " hides it";
  if (id === "concept") return "inputs look like training · labels show it in week " + fe;
  return (fa ? "inputs flagged in week " + fa : "inputs hidden by " + thr().toFixed(2)) + " · labels show wrong counts in week " + fe;
}
function short() {
  const fa = firstAlert(), fe = firstErr(), id = D.KINDS[kindIx].id;
  if (id === "none") return fa ? "false alarm, week " + fa : "no drift, no alerts";
  if (id === "data") return fa ? "alert wk " + fa + " · count right" : "drift hidden by " + thr().toFixed(2);
  if (id === "concept") return "only labels catch it: week " + fe;
  return (fa ? "inputs wk " + fa : "inputs hidden") + " · labels wk " + fe;
}
function weekText() {
  const x = weekOf(wk), l = labelOf(wk);
  if (!x) return kindName() + " from week " + D.START + " · alert above " + thr().toFixed(2) + " · press → to run";
  return "week " + wk + " · drift score " + x.score.toFixed(2) + (alertOf(wk) ? " > " : " ≤ ") + thr().toFixed(2) + " · " + (l ? "error on week " + l.w + ": " + l.err.toFixed(1) + " pcs" : "no labels yet");
}
function readoutText() {
  if (selected) return D.parts[selected].fact;
  const x = weekOf(wk), l = labelOf(wk);
  if (!x) return kindName() + " · alert > " + thr().toFixed(2);
  return "wk " + wk + " · PSI " + x.score.toFixed(2) + " · error " + (l ? l.err.toFixed(1) : "—");
}
function labels() {
  const A = D.callAt, x = weekOf(wk), l = labelOf(wk), narrow = stage.clientWidth < 520;
  const put = (id, at, [lx, ly], side, text, more) => co.put(id, { at, dx: lx - at[0], dy: ly - at[1], side, text, ...more });
  co.begin();
  if (!x) {
    put("ref", A.report, [14, 30], "right", "rings: the training data, bin by bin", {});
    put("model", A.count, [250, 196], "left", narrow ? "REF = 50 g" : "the scale learned REF = 50 g per piece", {});
  } else {
    put("score", A.score, [14, 30], "right", "inputs vs training: PSI " + x.score.toFixed(2) + (alertOf(wk) ? " > " : " ≤ ") + thr().toFixed(2), { strong: alertOf(wk) });
    put("count", A.count, [250, 196], "left", narrow ? "count " + x.said : x.kg.toFixed(2) + " kg ÷ 50 g = " + x.said + " pcs" + (x.truth !== x.said ? " (really " + x.truth + ", unknown yet)" : ""), { strong: x.truth !== x.said });
    put("labels", A.ticket, [626, 30], "left", l ? "hand count, week " + l.w + ": " + l.truth + " pcs" : "labels for week " + wk + " arrive in week " + (wk + D.LAG), { minor: true });
    if (l) put("error", A.error, [626, 352], "left", "error on week " + l.w + ": " + l.err.toFixed(1) + " pcs" + (errAlert(wk) ? " > 2" : ""), { strong: errAlert(wk) });
    if (wk === 8) put("verdict", A.week8, [14, 398], "right", narrow ? short() : verdict(), { strong: true });
  }
  co.end();
}
function place() { setText(readout, readoutText()); labels(); }

function controls() {
  prev.disabled = wk === 0;
  next.querySelector("span").textContent = wk === 8 ? "Next run" : wk === 0 ? "Run" : "Week";
  kindBtn.querySelector("span").textContent = D.KINDS[kindIx].label.toLowerCase();
  thrBtn.querySelector("span").textContent = thr().toFixed(2);
  stage.setAttribute("aria-valuenow", String(wk));
  stage.setAttribute("aria-valuetext", weekText());
}
function setWeek(n, quiet) {
  wk = Math.max(0, Math.min(8, n));
  controls();
  if (!quiet && !touring) announce(weekText() + (wk === 8 ? " · " + verdict() : ""));
  go();
}
function setRun(kind, t, n = 0) { kindIx = kind; thrIx = t; shownWeek = -1; setWeek(n, true); }

function select(id) {
  if (selected === id) return;
  selected = id;
  for (const g of groups) { if (id && g.dataset.part === id) g.setAttribute("data-on", ""); else g.removeAttribute("data-on"); }
  if (id) stage.setAttribute("data-focus", ""); else stage.removeAttribute("data-focus");
  for (const item of items) { if (item.dataset.select === id) item.setAttribute("data-on", ""); else item.removeAttribute("data-on"); }
  if (id) announce(D.parts[id].fact);
}

// ---------- loop, tour and input ----------
// the tour: data drift, concept drift, both, then the same data drift under a loose threshold,
// and no drift under a tight one
const TOUR = [[1, 1], [2, 1], [3, 1], [1, 3], [0, 0]];
let touring = !still.matches, tourIx = 0, tourClock = 0, idleTimer = 0, visible = false, frame = 0, lastT = 0, busyNow = false;
function tourTick(dt) {
  tourClock += dt;
  const hold = wk === 0 ? 1.8 : wk === 8 ? 5 : 2.2;
  if (!busyNow && tourClock > hold) {
    tourClock = 0;
    if (wk < 8) setWeek(wk + 1, true);
    else { tourIx = (tourIx + 1) % TOUR.length; setRun(...TOUR[tourIx]); }
  }
}
function tick(now) {
  const dt = lastT ? Math.min((now - lastT) / 1000, 1 / 30) : 1 / 60;
  lastT = now;
  if (touring) tourTick(dt);
  busyNow = update(dt, still.matches);
  place();
  frame = visible && (busyNow || touring) ? requestAnimationFrame(tick) : 0;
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
const forward = () => { hold(); if (wk === 8) { const ix = TOUR.findIndex(([a, b]) => a === kindIx && b === thrIx); setRun(...TOUR[(ix + 1) % TOUR.length]); announce(weekText()); } else setWeek(wk + 1); };
const back = () => { hold(); setWeek(wk - 1); };
const toEnd = () => { hold(); setWeek(8); };
const nextKind = () => { hold(); select(null); kindIx = (kindIx + 1) % D.KINDS.length; shownWeek = -1; controls(); announce(kindName() + " from week " + D.START); go(); };
const nextThr = () => { hold(); thrIx = (thrIx + 1) % D.THRESHOLDS.length; controls(); announce("drift alert above " + thr().toFixed(2)); go(); };

new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) go(); }, { rootMargin: "120px 0px" }).observe(stage);
const partAt = (t) => t.closest && t.closest("[data-part]");
stage.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; const g = partAt(e.target); select(g ? g.dataset.part : null); place(); });
stage.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { select(null); place(); } });
stage.addEventListener("click", (e) => { hold(); const g = partAt(e.target); if (!g) { select(null); return place(); } if (e.pointerType !== "mouse") select(selected === g.dataset.part ? null : g.dataset.part); place(); });
stage.addEventListener("keydown", (e) => {
  const keys = { ArrowRight: forward, ArrowDown: forward, " ": forward, Enter: forward, ArrowLeft: back, ArrowUp: back, Home: () => { hold(); setWeek(0); }, End: toEnd, d: nextKind, D: nextKind, t: nextThr, T: nextThr, Escape: () => { hold(); select(null); place(); } };
  if (!keys[e.key] || e.metaKey || e.ctrlKey || e.altKey) return;
  e.preventDefault(); keys[e.key]();
});
prev.addEventListener("click", back);
next.addEventListener("click", forward);
kindBtn.addEventListener("click", nextKind);
thrBtn.addEventListener("click", nextThr);
btn("end").addEventListener("click", toEnd);
const ACTS = {
  scale: () => setRun(2, 1, 6),
  report: () => setRun(1, 1, 6),
  labels: () => setRun(2, 1, 7),
  check: () => setRun(2, 1, 8),
  panel: () => setRun(1, 3, 8),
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
setRun(TOUR[0][0], TOUR[0][1]);
if (still.matches) setWeek(8, true);
update(0, true);
place();
`;

const EXTRA_CSS = `
.anatomy-embed .db-ball{fill:var(--anatomy-top);stroke:var(--anatomy-hi);stroke-width:.45}
.anatomy-embed .db-glint{fill:var(--anatomy-lit);opacity:.55}
.anatomy-embed .db-glass>.iso-top{fill:var(--anatomy-face)}
.anatomy-embed .iso-line.db-ref{stroke-width:.9}
.anatomy-embed .iso-line.db-needle{stroke-width:.9;stroke-linecap:round}
`;

const plateBody = k.plateHtml({
  fig: "Fig 25",
  title: "Model drift · which signal sees it",
  hint: "← → week · D drift · T threshold",
  readout: "press → to run",
  keys: [
    { mark: "lit", label: "Lit: the week, the choices, the training rings, and a lamp when its alert fires" },
    { mark: "raised", label: "Left: inputs against training, no labels needed · Right: answers against labels, two weeks late" },
  ],
  caption: `Data drift moves the inputs: bigger boxes fill the tubes past their training rings, and the drift report sees it at once, though here the count is still right. Concept drift changes the right answer for the same input: the pieces get lighter, the tubes look like training, and only the late labels show the scale under-counting. The weekly drift scores are the AI 430 Module 3 simulator's (temp_c, 50% drift from week 5), and each week's tubes are solved so their PSI against the training bins is that score. The scale, the 50 g and 45 g pieces, the error in pieces, its alert at 2 and the two-week label lag are illustrative.`,
  body: `<div class="iso-stage" tabindex="0" role="slider" aria-label="Drift monitor. Arrow keys step through eight weeks; End runs to week 8; D chooses what drifts; T changes the drift alert threshold; hover or tap a part to read about it." aria-valuemin="0" aria-valuemax="8" aria-valuenow="0" aria-valuetext="ready">${svg}${calloutLayer(W, H)}</div>
<div class="pc-controls"><button type="button" class="pc-btn" data-prev aria-label="Back one week" disabled>←</button><button type="button" class="pc-btn pc-next" data-next><span>Run</span> →</button><button type="button" class="pc-btn" data-end aria-keyshortcuts="End">To week 8</button><span class="pc-right"></span><button type="button" class="pc-btn" data-kindbtn aria-keyshortcuts="D">Drift: <span>data</span></button><button type="button" class="pc-btn" data-thrbtn aria-keyshortcuts="T">Alert &gt; <span>0.10</span></button>${LABELS_BUTTON}${EXPAND_BUTTON}<span class="pc-live" aria-live="polite" data-live></span></div>`,
});

const html = embedHtml({
  slug: "drift-scale",
  plate: plateBody,
  parts: partsHtml(PARTS, { tip: "Point at a part, or focus it, to find it in the figure. Click or press Enter to set up a run that shows it." }),
  css: CALLOUT_CSS + EXTRA_CSS,
  task: "Run data drift to week 8 and note when the drift lamp lights. Switch to concept drift and run it again: what does the drift report show now, and in which week do you find out?",
  live,
});
page("drift-scale", html, {
  title: "Anatomy of model drift",
  lede: "A counting scale watched two ways: a drift report that compares this week's inputs with the training data, and a label check that compares its answers with hand counts that arrive late. Data drift shows on the first; concept drift only on the second.",
  credit: `From AI 430 Module 3, Observability (City University of Seattle, CC BY 4.0). The weekly drift scores are the module simulator's Panel A.`,
});
