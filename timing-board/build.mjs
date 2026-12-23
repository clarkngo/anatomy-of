// Anatomy of an agent eval report, for AI 420 Module 4 (Multi-Agent Orchestration & Evaluation),
// with the p50/p95 latency of AI 430 Module 3.
//
// A timing bench. Every reply the agent gives in a scenario is timed: a stopwatch's hand sweeps
// and a shuttle runs along a seconds ruler for as long as the reply took, then drops a token into
// that 0.25 s bin of a histogram tray. Two cursors on a rail in front mark p50 and p95 of every
// reply so far (nearest rank, as the course computes them). A panel in front has one column of
// lamps per scenario: TRUE (did the agent really succeed) and JUDGE (did the LLM judge pass it),
// and counters for the success rate you would report, the true one, judge agreement and cost per
// task. The teaching moves: one slow hand-off reply moves p95 and leaves p50 where it was, and a
// lenient judge reports a higher success rate than the true one.
//
// The runs are the Multi-Agent Eval Lab's own model (AI 420 Module 4 simulator.html), copied
// exactly: the 12 scenarios, the seeded random numbers, the call counts, reply times, verdicts and
// prices, with the simulator's default accuracies (82 / 92 / 95 %) and a simulated customer that
// stops 90 % of the time. Single agent runs use the seed, the team seed + 1, as in the simulator.
import { k, EXPAND_BUTTON, embedHtml, partsHtml, page } from "../tools/embed.mjs";
import { calloutLayer, CALLOUT_CSS, CALLOUT_JS, LABELS_BUTTON } from "../tools/callouts.mjs";

// ---------- the model (the simulator's, verbatim in behaviour) ----------
const SCEN = ["order-status", "refund-cancelled", "where-is-it", "vhf-price", "safety-list", "monthly-total", "two-part", "wrong-number", "restock", "hashtag-order", "price-and-order", "polite-chitchat"];
const TWO = ["two-part", "price-and-order"];
const JUDGES = [
  { id: "strict", len: -0.3, label: "STRICT" },
  { id: "fair", len: 0, label: "FAIR" },
  { id: "lenient", len: 0.3, label: "LENIENT" },
];
const SYSTEMS = [{ id: "single", label: "SINGLE" }, { id: "team", label: "TEAM" }];
const ACC = { sA: 0.82, rA: 0.92, tA: 0.95, stop: 0.9 }, PRICE = { in: 0.3, out: 2.5 };
const MODEL_SRC = `
function rng(seed) { let s = seed; return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
function pct(v, p) { const o = v.slice().sort(function (a, b) { return a - b; }); return o[Math.max(0, Math.ceil(p / 100 * o.length) - 1)]; }
function simulate(system, seed, len) {
  const R = rng(system === "single" ? seed : seed + 1), A = D.ACC, rows = [];
  for (const id of D.SCEN) {
    const two = D.TWO.includes(id), turns = 1 + (two ? 1 : 0) + (R() > A.stop ? 2 : 0);
    let inTok = 0, outTok = 0, ok = true; const lat = [], hand = [];
    for (let t = 0; t < turns; t++) {
      if (system === "single") {
        const calls = 2 + (R() < 0.3 ? 1 : 0); inTok += calls * 900; outTok += calls * 90;
        lat.push(+(calls * 0.9 + R() * 0.6).toFixed(2)); hand.push(0);
        if (t < 1 + (two ? 1 : 0) && R() > A.sA) ok = false;
      } else {
        const h = (two && t === 1) ? 2 : 1, calls = 1 + h + 2; inTok += calls * 800; outTok += calls * 80;
        lat.push(+(calls * 0.85 + R() * 0.8).toFixed(2)); hand.push(h);
        if (t < 1 + (two ? 1 : 0)) { if (R() > A.rA) ok = false; else if (R() > A.tA) ok = false; }
      }
    }
    const judged = ok ? (len < 0 && R() < -len ? false : true) : (len > 0 && R() < len ? true : false);
    rows.push({ id, ok, judged, turns, inTok, outTok, lat, hand });
  }
  const replies = [], cum = [0];
  rows.forEach(function (r, s) { r.lat.forEach(function (t, j) { replies.push({ s, j, t, hand: r.hand[j] }); }); cum.push(replies.length); });
  return { rows, replies, cum };
}
`;

// ---------- world ----------
const W = 640, H = 420;
const TPS = 24, TMAX = 6, BIN = 0.25, NB = TMAX / BIN, BW = BIN * TPS; // 24 units a second, 24 bins of 6
const X = (t) => t * TPS;
const PLATE = { x: -62, y: -42, w: 228, d: 96, r: 7 }, PLATE_H = 8, FOOT_H = 5;
const box = (cx, cy, w, d, r = 0.6) => ({ x: cx - w / 2, y: cy - d / 2, w, d, r });
const TRAY = { x: -6, y: -21, w: 156, d: 25, r: 1.2 }, TRAY_H = 3;
const BIN_Y = -13, TOKEN = { r: 2.6, h: 1.5 };
const WALL = { x: -6, y: -23.6, w: 156, d: 2.6, r: 0.5 }, WALL_H = 13;
const RULER = { x: -4, y: -4.6, w: 152, d: 7.6, r: 0.5 }, RULER_Z = TRAY_H + 0.8, EDGE = 3;
const RAIL = { y1: -32.8, y2: -28.4, z: 9, x0: -8, x1: 152 };
const CAR = { w: 9, y: -34.4, d: 8, z0: 10.6, z1: 15 }, POST = { z1: 31 }, HOP = { r: 2.8, z0: 24, z1: 29 };
const TRACK = { y: 7.6, d: 1.8, z0: 1.6, z1: 3.4, x0: -12, x1: 156 };
const SW = { x: -36, y: -4, r: 14, z0: 3, z1: 9 }, DIAL_Z = SW.z1 + 1.2;
const PANEL = { x: -58, y: 17, w: 218, d: 31, r: 2 }, PANEL_H = 5;
const COL_X = (i) => 8 + i * 8, ROW = { num: 21.4, ok: 26, judged: 33, ne: 38.6 };
const WIN = { rep: { x: 104, y: 21 }, tru: { x: 132, y: 21 }, agree: { x: 104, y: 34 }, cost: { x: 132, y: 34 } }, WIN_W = 24, WIN_D = 6;
const SEL = { single: -50, team: -42, strict: -30, fair: -22, lenient: -14, y: 25 };

const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), [0, -31, POST.z1 + 2], [X(TMAX), -31, POST.z1 + 2]],
  W, H, { pad: 14, azimuth: 60, elevation: 40 },
);

const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const Dt = (points, style) => k.dotsSvg(points, style);
const screws = (list, z, size = 0.45) => Dt(list.map(([x, y]) => at([x, y, z])), { size });
const topText = (x, y, z, text, size, tone = "mid", anchor = "start", extra = "") => k.faceTextSvg(k.topMatrix([x, y], z, P, "x"), text, { size, tone, anchor }).replace("<text", `<text${extra}`);
const frontText = (x, y, z, text, size, tone = "mid", anchor = "start", extra = "") => k.faceTextSvg(k.sideMatrix([x, y], z, P, "left"), text, { size, tone, anchor }).replace("<text", `<text${extra}`);

// ---------- bench ----------
function plate() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
  const byDepth = (pts) => [...pts].sort((a, b) => k.depthOf([...a, 0], P) - k.depthOf([...b, 0], P));
  for (const [x, y] of byDepth(k.corners(PLATE, 20))) {
    out.push(S(k.cylinder(x, y, 8, -PLATE_H - FOOT_H, 1.6, P, 28), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 6, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, P, 28), { tone: "mid" }));
  }
  out.push(S(k.slabOf(PLATE, -PLATE_H, PLATE_H, P, 8, 1.4), { tone: "mid" }));
  out.push(L(k.planOutline(k.insetPlan(PLATE, 4.5), 0, P), { tone: "lo" }));
  const corners = k.corners(PLATE, 10);
  out.push(L(corners.map(([x, y]) => k.ring(x, y, 2.3, 0, P, 16)).join(""), { tone: "lo" }));
  out.push(Dt(corners.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
  return out.join("");
}

// ---------- the shuttle's rail, behind the tray ----------
const railBlock = (x) => {
  const b = { x, y: -35, w: 6, d: 10, r: 0.6 };
  return S(k.slabOf(b, 0, 14, P, 2, 0.4), { tone: "mid", inner: L(k.sideSeam(b, 3, P, 2), { tone: "faint" }) }) + screws([[x + 3, -32.8], [x + 3, -28.4]], 14, 0.4);
};
function rods() {
  return [RAIL.y1, RAIL.y2].map((y) => S(k.slabOf({ x: RAIL.x0, y: y - 0.8, w: RAIL.x1 - RAIL.x0, d: 1.6, r: 0.6 }, RAIL.z, 1.6, P, 2, 0.3), { tone: "mid" })).join("");
}
// the carriage and its post, at 0 s; the page slides them along x
const carriage = () => {
  const c = box(0, CAR.y + CAR.d / 2, CAR.w, CAR.d, 0.8);
  return S(k.slabOf(c, CAR.z0, CAR.z1 - CAR.z0, P, 2, 0.4), { tone: "mid", inner: L(k.sideSeam(c, CAR.z0 + 1.6, P, 2), { tone: "faint" }) }) +
    screws(k.corners(c, 1.4), CAR.z1, 0.35) +
    S(k.slabOf(box(0, -30.6, 2.4, 2.4, 0.4), CAR.z1, POST.z1 - CAR.z1, P, 2, 0.2), { tone: "mid" });
};
// the arm, the hopper that holds the next token, and the drop gate under it
const arm = () => {
  const out = [];
  out.push(S(k.cylinder(0, BIN_Y, HOP.r, HOP.z0, HOP.z1 - HOP.z0, P, 28, 0.3), { tone: "mid" }));
  out.push(L(k.sideArc(0, BIN_Y, HOP.r, HOP.z0 + 1.3, P, 20), { tone: "faint" }));
  out.push(L(k.ring(0, BIN_Y, HOP.r - 0.9, HOP.z1, P, 24), { tone: "lo" }));
  out.push(S(k.slabOf({ x: -1.2, y: -31.8, w: 2.4, d: 31.8 + BIN_Y - HOP.r + 1.2, r: 0.3 }, POST.z1 - 2, 2, P, 2, 0.2), { tone: "mid" }));
  out.push(S(k.slabOf(box(0, -30.6, 3.4, 3.4, 0.5), POST.z1, 0.8, P, 2), { tone: "mid" }));
  out.push(Dt([at([0, -30.6, POST.z1 + 0.8])], { size: 0.4 }));
  return out.join("");
};

// ---------- the stopwatch on its cradle ----------
function stopwatch() {
  const out = [];
  const cradle = { x: SW.x - 18, y: SW.y - 19, w: 36, d: 38, r: 2 };
  out.push(S(k.slabOf(cradle, 0, SW.z0, P, 4, 0.5), { tone: "lo" }));
  out.push(screws(k.corners(cradle, 2.4), SW.z0, 0.4));
  // the back jaw, the case, the bezel and the dial
  out.push(S(k.slabOf(box(SW.x, SW.y - SW.r - 1.6, 12, 3.2, 0.6), SW.z0, 5, P, 2, 0.3), { tone: "mid" }));
  // the crown and its two pushers, on the right
  const crownAt = SW.x + SW.r;
  for (const a of [-0.62, 0.62]) {
    const px = SW.x + Math.cos(a) * (SW.r + 1.2), py = SW.y + Math.sin(a) * (SW.r + 1.2);
    out.push(S(k.slabOf(box(px, py, 2.4, 2.4, 0.5), SW.z0 + 1.8, 2.6, P, 2, 0.2), { tone: "mid" }));
  }
  out.push(S(k.cylinder(SW.x, SW.y, SW.r, SW.z0, SW.z1 - SW.z0, P, 56, 0.6), { tone: "mid" }));
  out.push(L(k.sideArc(SW.x, SW.y, SW.r, SW.z0 + 2.2, P, 40), { tone: "faint" }));
  out.push(S(k.slabOf({ x: crownAt - 0.4, y: SW.y - 1, w: 2.6, d: 2, r: 0.3 }, SW.z0 + 2.2, 2, P, 1), { tone: "mid" }));
  const crown = { x: crownAt + 2.2, y: SW.y - 2.6, w: 1.8, d: 5.2, r: 0.6 };
  out.push(S(k.slabOf(crown, SW.z0 + 0.8, 4.8, P, 2, 0.2), { tone: "mid", inner: L([0.8, 1.9, 3, 4.1].map((dy) => k.segment([crown.x + crown.w, crown.y + dy + 0.15, SW.z0 + 1.3], [crown.x + crown.w, crown.y + dy + 0.15, SW.z0 + 5.1], P)).join(""), { tone: "faint" }) }));
  out.push(S(k.cylinder(SW.x, SW.y, SW.r - 0.4, SW.z1, 1.2, P, 56, 0.4), { tone: "mid" }));
  out.push(L(k.ring(SW.x, SW.y, SW.r - 1.8, DIAL_Z, P, 56), { tone: "lo" }));
  const ticks = k.radialTicks(SW.x, SW.y, SW.r - 1.8, 30, 5, DIAL_Z, [1, 2.2], P);
  out.push(L(ticks.minor, { tone: "lo" }) + L(ticks.major, { tone: "mid" }));
  for (let s = 0; s < 6; s++) {
    const a = (s / 6) * Math.PI * 2, r = SW.r - 6;
    out.push(topText(SW.x + Math.sin(a) * r, SW.y - Math.cos(a) * r + 1, DIAL_Z, String(s), 2.4, s === 0 ? "hi" : "mid", "middle"));
  }
  out.push(topText(SW.x, SW.y + 5.6, DIAL_Z, "SECONDS", 1.4, "lo", "middle"));
  // the hand is live; its hub is static
  out.push(`<g data-hand></g>`);
  out.push(S(k.cylinder(SW.x, SW.y, 1.1, DIAL_Z, 0.6, P, 18), { tone: "hi" }));
  // the front jaw, in front of the case
  out.push(S(k.slabOf(box(SW.x, SW.y + SW.r + 1.6, 12, 3.2, 0.6), SW.z0, 5, P, 2, 0.3), { tone: "mid" }));
  out.push(screws([[SW.x - 4, SW.y + SW.r + 1.6], [SW.x + 4, SW.y + SW.r + 1.6]], SW.z0 + 5, 0.35));
  // the start cable to the rail
  out.push(S(k.slabOf(box(SW.x + 12, SW.y - 16.4, 4, 3, 0.4), SW.z0, 2.4, P, 1), { tone: "mid" }));
  out.push(k.wireSvg(at([SW.x + 12, SW.y - 17.9, SW.z0 + 1.2]), at([-11, -25, 7]), { tone: "lo", size: 1 }));
  return out.join("");
}

// ---------- the histogram tray ----------
const rib = (i) => S(k.slabOf({ x: i * BW - 0.3, y: BIN_Y - 3.6, w: 0.6, d: 7.2, r: 0.2 }, TRAY_H, 1.2, P, 1), { tone: "mid", crease: "none" });
function trayBack() {
  const out = [];
  out.push(S(k.slabOf(WALL, 0, WALL_H, P, 2, 0.4), { tone: "mid", inner: L(k.sideSeam(WALL, 3, P, 2), { tone: "faint" }) }));
  out.push(screws([[-3, WALL.y + 1.3], [WALL.x + WALL.w - 3, WALL.y + 1.3]], WALL_H, 0.4));
  const wt = k.sideTicks(0, X(TMAX), BW, 4, WALL.y + WALL.d, WALL_H - 0.6, [1.2, 2.6], P);
  out.push(L(k.segment([0, WALL.y + WALL.d, WALL_H - 0.6], [X(TMAX), WALL.y + WALL.d, WALL_H - 0.6], P), { tone: "faint" }) + L(wt.minor, { tone: "faint" }) + L(wt.major, { tone: "lo" }));
  out.push(frontText(X(TMAX) / 2, WALL.y + WALL.d, WALL_H - 5, "ONE TOKEN PER AGENT REPLY · 0.25 s BINS", 1.8, "lo", "middle"));
  out.push(S(k.slabOf(TRAY, 0, TRAY_H, P, 4, 0.5), { tone: "mid", inner: L(k.sideSeam(TRAY, 1.2, P, 4), { tone: "faint" }) }));
  // the bin floor, a shallow groove the tokens sit in
  out.push(L(k.planOutline({ x: 0, y: BIN_Y - 4.2, w: X(TMAX), d: 8.4, r: 0.6 }, TRAY_H, P, 2), { tone: "lo" }));
  return out.join("");
}
function ruler() {
  const out = [S(k.slabOf(RULER, TRAY_H, RULER_Z - TRAY_H, P, 2), { tone: "hi", crease: "none" })];
  const t = k.topTicks(0, X(TMAX), BW, 4, EDGE, RULER_Z, [-1.6, -3], P);
  const fine = k.topTicks(0, X(TMAX), BW / 5, 5, EDGE, RULER_Z, [-0.8, -0.8], P);
  out.push(L(fine.minor, { tone: "faint" }) + L(t.minor, { tone: "lo" }) + L(t.major, { tone: "mid" }));
  out.push(L(k.lineOnTop([0, EDGE], [X(TMAX), EDGE], RULER_Z, P), { tone: "lo" }));
  for (let s = 0; s <= TMAX; s++) out.push(topText(X(s), -1.2, RULER_Z, String(s), 2.4, "mid", "middle"));
  out.push(topText(X(TMAX) + 2, -1.2, RULER_Z, "s", 1.8, "lo"));
  out.push(topText(-2.6, -3.2, RULER_Z, "REPLY TIME", 1.3, "lo"));
  return out.join("");
}

// ---------- the cursor track ----------
function track() {
  const out = [];
  for (const x of [TRACK.x0 - 2, TRACK.x1]) out.push(S(k.slabOf({ x, y: TRACK.y - 1.4, w: 2.4, d: 4.6, r: 0.4 }, 0, 4.6, P, 1, 0.2), { tone: "mid" }));
  out.push(S(k.slabOf({ x: TRACK.x0, y: TRACK.y, w: TRACK.x1 - TRACK.x0, d: TRACK.d, r: 0.5 }, TRACK.z0, TRACK.z1 - TRACK.z0, P, 2, 0.3), { tone: "mid" }));
  return out.join("");
}
const BLADE_Z = RULER_Z + 0.5;
// a cursor at 0 s: a block on the track, a blade whose straight edge points at the time, and a flag
function cursor(name, side) {
  const s = side, bx = s < 0 ? -5 : 0, out = [];
  const block = { x: bx, y: TRACK.y - 1.2, w: 5, d: 4.2, r: 0.5 };
  out.push(S(k.slabOf(block, 1.2, 3.6, P, 2, 0.3), { tone: "mid" }));
  const blade = s < 0 ? [[-2.2, TRACK.y - 1.2], [0, TRACK.y - 1.2], [0, EDGE - 3.4]] : [[0, EDGE - 3.4], [0, TRACK.y - 1.2], [2.2, TRACK.y - 1.2]];
  out.push(S(k.extrude(blade, BLADE_Z, 0.4, P, { convex: true }), { tone: "hi", crease: "none" }));
  const flag = { x: s < 0 ? -4.6 : 0.4, y: TRACK.y + 2.1, w: 4.2, d: 0.8, r: 0.2 };
  out.push(S(k.slabOf(flag, 4.8, 6, P, 1), { tone: "hi", crease: "none" }));
  out.push(frontText(flag.x + flag.w / 2, flag.y + flag.d, 9.2, name, 2, "mid", "middle"));
  out.push(screws([[bx + 2.5, TRACK.y + 0.9]], 4.8, 0.35));
  return out.join("");
}

// ---------- the panel ----------
function panel() {
  const out = [S(k.slabOf(PANEL, 0, PANEL_H, P, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(PANEL, 2, P, 4), { tone: "faint" }) })];
  const z = PANEL_H;
  out.push(frontText(PANEL.x + 4, PANEL.y + PANEL.d, 3.3, "12 SCENARIOS · SIMULATED CUSTOMER · LLM JUDGE", 1.9, "lo"));
  // selectors
  out.push(topText(SEL.single - 3, SEL.y - 4.6, z, "SYSTEM", 1.6, "lo"));
  out.push(topText(SEL.strict - 3, SEL.y - 4.6, z, "JUDGE", 1.6, "lo"));
  for (const s of [...SYSTEMS, ...JUDGES]) {
    const x = SEL[s.id];
    out.push(L(k.ring(x, SEL.y, 2.4, z, P, 16), { tone: "faint" }));
    out.push(`<g data-sel="${s.id}"></g>`);
    out.push(topText(x, SEL.y + 5.2, z, s.label, 1.3, "lo", "middle"));
  }
  const seed = { x: -52, y: 34, w: 12, d: WIN_D, r: 0.6 };
  out.push(S(k.slabOf(seed, z, 0.5, P, 2), { tone: "lo", crease: "none" }));
  out.push(topText(seed.x + seed.w / 2, seed.y + 4.2, z + 0.5, "3", 2.6, "hi", "middle", ' data-win="seed"'));
  out.push(topText(seed.x + seed.w / 2, seed.y + WIN_D + 3, z, "SEED", 1.4, "lo", "middle"));
  out.push(screws([[seed.x - 1.4, seed.y + 3], [seed.x + seed.w + 1.4, seed.y + 3]], z, 0.3));
  // a label plate
  const lp = { x: -36, y: 34, w: 26, d: 9, r: 0.6 };
  out.push(S(k.slabOf(lp, z, 0.5, P, 2), { tone: "mid", crease: "none" }));
  out.push(topText(lp.x + 2, lp.y + 3.4, z + 0.5, "AIC 4 HARNESS", 1.7, "mid"));
  out.push(L([0, 1].map((r) => k.lineOnTop([lp.x + 2, lp.y + 5.4 + r * 1.9], [lp.x + lp.w - 2, lp.y + 5.4 + r * 1.9], z + 0.5, P)).join(""), { tone: "faint", free: true }));
  out.push(screws(k.corners(lp, 1), z + 0.5, 0.28));
  // the scenario grid: one column per scenario, TRUE above JUDGE
  out.push(topText(COL_X(0) - 4.2, ROW.ok + 0.8, z, "TRUE", 1.5, "lo", "end"));
  out.push(topText(COL_X(0) - 4.2, ROW.judged + 0.8, z, "JUDGE", 1.5, "lo", "end"));
  const grid = { x: COL_X(0) - 3.4, y: ROW.ok - 3.4, w: COL_X(11) - COL_X(0) + 6.8, d: ROW.judged - ROW.ok + 6.8, r: 1 };
  out.push(L(k.planOutline(grid, z, P, 2), { tone: "faint" }));
  out.push(L(k.lineOnTop([grid.x, (ROW.ok + ROW.judged) / 2], [grid.x + grid.w, (ROW.ok + ROW.judged) / 2], z, P), { tone: "faint" }));
  for (let i = 0; i < 12; i++) {
    const x = COL_X(i);
    out.push(topText(x, ROW.num, z, String(i + 1), 1.6, "lo", "middle", ` data-num="${i}"`));
    for (const row of ["ok", "judged"]) {
      out.push(L(k.ring(x, ROW[row], 2.3, z, P, 16), { tone: "faint" }));
      out.push(`<g data-lamp="${row}${i}"></g>`);
    }
    out.push(topText(x, ROW.ne + 0.6, z, "", 2, "hi", "middle", ` data-ne="${i}"`));
  }
  // the counters
  const names = { rep: "REPORTED", tru: "TRUE SUCCESS", agree: "JUDGE AGREES", cost: "COST / TASK" };
  for (const [key, w] of Object.entries(WIN)) {
    const win = { x: w.x, y: w.y, w: WIN_W, d: WIN_D, r: 0.6 };
    out.push(S(k.slabOf(win, z, 0.5, P, 2), { tone: "lo", crease: "none" }));
    out.push(topText(w.x + WIN_W / 2, w.y + 4.2, z + 0.5, "—", 2.4, "hi", "middle", ` data-win="${key}"`));
    out.push(topText(w.x + WIN_W / 2, w.y + WIN_D + 3, z, names[key], 1.4, "lo", "middle"));
    out.push(screws([[w.x - 1.4, w.y + 3], [w.x + WIN_W + 1.4, w.y + 3]], z, 0.3));
  }
  out.push(L(k.lineOnTop([100, PANEL.y], [100, PANEL.y + PANEL.d], z, P), { tone: "faint" }));
  out.push(screws(k.corners(PANEL, 2.6), z, 0.4));
  return out.join("");
}

// ---------- assemble ----------
const part = (id, svg) => `<g data-part="${id}">${svg}</g>`;
const FIGURE_LABEL = `A timing bench for an agent evaluation. On the left a stopwatch lies on a cradle. Behind a long tray, a shuttle rides a rail: for each reply the agent gives, it runs along a seconds ruler from 0 to 6 s for as long as the reply took and drops a token into that quarter-second bin, so the tokens stack into a histogram of reply times. Two cursors on a track in front of the ruler mark p50 and p95 of every reply so far. A panel in front has a column of two lamps for each of 12 scenarios, TRUE for whether the agent really succeeded and JUDGE for whether the LLM judge passed it, selectors for the system, the judge and the seed, and counters for the reported success rate, the true success rate, how often the judge agrees, and cost per task.`;

const BODY = [
  plate(),
  part("shuttle", railBlock(RAIL.x0 - 6) + rods() + `<g data-carriage>${carriage()}</g>` + railBlock(RAIL.x1)),
  part("stopwatch", stopwatch()),
  part("tray", trayBack() + Array.from({ length: NB }, (_, i) => rib(i) + `<g data-bin="${i}"></g>`).join("") + rib(NB)),
  part("shuttle", `<g data-arm>${arm()}</g>`),
  part("tray", ruler()),
  part("p50", track()),
  part("p50", `<g data-cursor="p50">${cursor("p50", -1)}</g>`),
  part("p95", `<g data-cursor="p95">${cursor("p95", 1)}</g>`),
  part("lamps", panel()),
];
const svg = k.figureSvg({ width: W, height: H, label: FIGURE_LABEL, body: BODY });

// ---------- parts ----------
const PARTS = [
  { id: "stopwatch", act: "start", title: "Stopwatch", fact: "latency per agent reply, not per scenario", text: "Every reply the agent gives is timed on its own: a scenario with two questions, or a simulated customer who keeps talking, gives two or more replies. The course reports latency per agent reply, and AI 430 also per span, so a slow step can't hide inside a total." },
  { id: "shuttle", act: "start", title: "Shuttle", fact: "runs for as long as the reply took · 1 s = one ruler second", text: "The shuttle leaves 0 s as the reply starts and stops when it ends, so where it stops is the reply time. It drops one token there. In the team, each reply is the coordinator's routing call, one or two hand-offs and the specialist's own calls, which is why its tokens land about 1.6 s to the right of the single agent's." },
  { id: "tray", act: "end", title: "Histogram tray", fact: "24 bins of 0.25 s · one token per reply", text: "The stacks are the distribution of reply times. Most replies bunch in a few bins; the two-part scenarios' second replies, which need two hand-offs in the team, sit alone on the right. That lonely tail is what p95 measures and an average blurs." },
  { id: "p50", act: "tail", title: "p50 cursor", fact: "p50 = the middle reply (nearest rank)", text: "Half the replies are at or under p50: the typical case. Sort the reply times and take the one ceil(0.5 n) places along. One more reply, however slow, moves it at most one place." },
  { id: "p95", act: "tail", title: "p95 cursor", fact: "p95 = the reply ceil(0.95 n) places along · with under 20 replies, the slowest", text: "95% of replies are at or under p95: the slow case users remember. With 12 scenarios there are only 14 to 18 replies, so p95 is the single slowest one. One slow hand-off moves it by most of a second while p50 stays put." },
  { id: "lamps", act: "judge", title: "TRUE and JUDGE lamps", fact: "success rate = scenarios the judge passed ÷ scenarios run", text: "The top row is what really happened; the bottom row is the LLM judge's verdict on the transcript. The success rate you report is the bottom row. Where the rows differ (≠), a lenient judge passed a failure or a strict one failed a success, and only grading transcripts yourself shows it." },
];

const DATA = {
  P, W, H, SCEN, TWO, JUDGES, SYSTEMS, ACC, PRICE, TPS, BW, NB, BIN_Y, TOKEN, TRAY_H, HOP, SW, DIAL_Z, SEL, COL_X: SCEN.map((_, i) => COL_X(i)), ROW,
  parts: Object.fromEntries(PARTS.map(({ id, act, fact }) => [id, { act, fact }])),
  callAt: {
    rep: at([WIN.rep.x + 2, WIN.rep.y + WIN_D, PANEL_H + 0.5]),
    tru: at([WIN.tru.x + WIN_W / 2, WIN.tru.y + 3, PANEL_H + 0.5]),
  },
};

const live = `
${CALLOUT_JS}
const D = ${JSON.stringify(DATA)};
${MODEL_SRC}
const stage = ROOT.querySelector(".iso-stage");
const co = Callouts(stage, D.W, D.H);
const readout = ROOT.querySelector("[data-readout]");
const liveText = ROOT.querySelector("[data-live]");
const items = [...ROOT.querySelectorAll("[data-select]")];
const btn = (n) => ROOT.querySelector("[data-" + n + "]");
const prev = btn("prev"), next = btn("next"), sysBtn = btn("sysbtn"), judgeBtn = btn("judgebtn"), seedBtn = btn("seedbtn");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const q = (s) => stage.querySelector(s);
const all = (s, key) => Object.fromEntries([...stage.querySelectorAll(s)].map((e) => [e.dataset[key], e]));
const bins = all("[data-bin]", "bin"), lampEls = all("[data-lamp]", "lamp"), wins = all("[data-win]", "win"), neEls = all("[data-ne]", "ne"), nums = all("[data-num]", "num"), sels = all("[data-sel]", "sel");
const carriageEl = q("[data-carriage]"), armEl = q("[data-arm]"), handEl = q("[data-hand]"), cursors = all("[data-cursor]", "cursor");
const groups = [...stage.querySelectorAll("[data-part]")];
const E = { x: iso([1, 0, 0], D.P), o: iso([0, 0, 0], D.P), z: iso([0, 0, 1], D.P) };
const setT = (el, x, z) => { z = z || 0; const dx = (E.x[0] - E.o[0]) * x + (E.z[0] - E.o[0]) * z, dy = (E.x[1] - E.o[1]) * x + (E.z[1] - E.o[1]) * z; const t = Math.abs(x) < 0.005 && Math.abs(z) < 0.005 ? "" : "translate(" + dx.toFixed(2) + " " + dy.toFixed(2) + ")"; if (el._t !== t) { el._t = t; t ? el.setAttribute("transform", t) : el.removeAttribute("transform"); } };
const setHtml = (el, h) => { if (el._h !== h) { el._h = h; el.innerHTML = h; } };
const setText = (el, t) => { if (el.textContent !== t) el.textContent = t; };
const setTone = (el, t) => { if (el.getAttribute("data-tone") !== t) el.setAttribute("data-tone", t); };
const follow = (x, target, rate, dt) => { const nx = target + (x - target) * Math.exp(-rate * dt); return Math.abs(nx - target) < 0.003 ? target : nx; };
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
function announce(text) { if (liveText.textContent !== text) liveText.textContent = text; }
const fmt = (v) => v.toFixed(2) + " s";
const pc = (a, b) => Math.round(100 * a / b) + "%";

// ---------- the run ----------
let sys = 1, judge = 1, seed = 3, run = simulate("team", 3, 0), target = 0, landed = 0, anim = null, newest = -1, selected = null;
let shuttle = 0, hand = 0, m50 = 0, m95 = 0, tail = null;
const doneCount = () => { let n = 0; while (n < 12 && run.cum[n + 1] <= landed) n++; return n; };
const times = (n) => run.replies.slice(0, n).map((r) => r.t);
const binOf = (t) => Math.min(D.NB - 1, Math.floor(t / 0.25));
function stats(nDone, nLanded) {
  const rows = run.rows.slice(0, nDone), L = times(nLanded);
  const tin = rows.reduce((a, r) => a + r.inTok, 0), tout = rows.reduce((a, r) => a + r.outTok, 0);
  return { n: nDone, rep: rows.filter((r) => r.judged).length, tru: rows.filter((r) => r.ok).length, agree: rows.filter((r) => r.ok === r.judged).length,
    cost: nDone ? (tin / 1e6 * D.PRICE.in + tout / 1e6 * D.PRICE.out) / nDone : 0, p50: L.length ? pct(L, 50) : null, p95: L.length ? pct(L, 95) : null, count: L.length };
}

// ---------- parts rebuilt in the page ----------
function tokenSvg(x, z, lit) {
  return solidSvg(cylinder(x, D.BIN_Y, D.TOKEN.r, z, D.TOKEN.h, D.P, 24, 0.25), { tone: "hi", lit }) +
    lineSvg(ring(x, D.BIN_Y, D.TOKEN.r - 0.9, z + D.TOKEN.h, D.P, 20), { tone: "faint" });
}
function binSvg(i, count, litTop, fallZ) {
  const x = i * D.BW + D.BW / 2;
  let s = "";
  for (let c = 0; c < count; c++) s += tokenSvg(x, D.TRAY_H + c * D.TOKEN.h, litTop && c === count - 1);
  if (fallZ != null) s += tokenSvg(x, fallZ, true);
  return s;
}
function lampSvg(x, y, state) {
  // state: "pass" lit, "fail" dark, "wait" plain
  return solidSvg(cylinder(x, y, 1.6, 5, state === "wait" ? 0.5 : 0.9, D.P, 18), { tone: state === "fail" ? "lo" : "mid", lit: state === "pass" });
}
function handSvg(t) {
  const a = (t / 6) * Math.PI * 2, r = D.SW.r - 2.6, x = D.SW.x, y = D.SW.y, z = D.DIAL_Z + 0.3;
  const tip = [x + Math.sin(a) * r, y - Math.cos(a) * r], tail = [x - Math.sin(a) * 3, y + Math.cos(a) * 3];
  return lineSvg(pathOf([iso([tail[0], tail[1], z], D.P), iso([tip[0], tip[1], z], D.P)]), { tone: "hi" }) +
    dotsSvg([iso([tip[0], tip[1], z], D.P), iso([tail[0], tail[1], z], D.P)], { size: 0.45, tone: "hi" });
}

// ---------- update ----------
const RUN_RATE = 0.34, DROP = 0.42, BACK = 0.7; // real seconds per reply second, fall, return
function update(dt, calm) {
  let busy = false;
  const goal = run.cum[target];
  if (landed > goal || calm) { landed = goal; anim = null; newest = goal - 1; shuttle = 0; hand = 0; tail = null; }
  if (!anim && landed < goal) anim = { k: landed, phase: "run", c: 0 };
  let fall = null;
  if (anim) {
    busy = true;
    const r = run.replies[anim.k];
    anim.c += dt;
    if (anim.phase === "run") {
      const tt = Math.min(anim.c / RUN_RATE, r.t);
      shuttle = tt; hand = tt;
      if (tt >= r.t) { anim.phase = "drop"; anim.c = 0; }
    }
    if (anim.phase === "drop") {
      const u = Math.min(1, anim.c / DROP), b = binOf(r.t), below = run.replies.slice(0, anim.k).filter((x) => binOf(x.t) === b).length;
      const z0 = D.HOP.z0, z1 = D.TRAY_H + below * D.TOKEN.h;
      fall = { b, z: z0 - (z0 - z1) * u * u };
      if (u >= 1) {
        const before = stats(0, anim.k), after = stats(0, anim.k + 1);
        tail = anim.k >= 2 && after.p95 - before.p95 >= 0.25 && Math.abs(after.p50 - before.p50) <= 0.05 ? { from: before.p95, to: after.p95, p50: after.p50, k: anim.k } : null;
        landed = anim.k + 1; newest = anim.k; fall = null;
        anim.phase = "back"; anim.c = 0; anim.from = r.t;
      }
    } else if (anim.phase === "back") {
      const u = ease(anim.c / BACK);
      shuttle = anim.from * (1 - u); hand = shuttle;
      if (anim.c >= BACK) { shuttle = 0; hand = 0; anim = null; }
    }
  }
  // tokens
  const counts = new Array(D.NB).fill(0);
  for (let i = 0; i < landed; i++) counts[binOf(run.replies[i].t)]++;
  const litBin = newest >= 0 && newest < landed && !fall ? binOf(run.replies[newest].t) : -1;
  for (let i = 0; i < D.NB; i++) setHtml(bins[i], binSvg(i, counts[i], i === litBin, fall && fall.b === i ? fall.z : null));
  setT(carriageEl, shuttle * D.TPS); setT(armEl, shuttle * D.TPS);
  setHtml(handEl, handSvg(hand));
  // cursors
  const st = stats(doneCount(), landed);
  const g50 = st.p50 == null ? 0 : st.p50, g95 = st.p95 == null ? 0 : st.p95;
  m50 = calm ? g50 : follow(m50, g50, 5, dt); m95 = calm ? g95 : follow(m95, g95, 5, dt);
  if (m50 !== g50 || m95 !== g95) busy = true;
  setT(cursors.p50, m50 * D.TPS); setT(cursors.p95, m95 * D.TPS);
  // lamps and counters
  const n = st.n;
  run.rows.forEach((r, i) => {
    const done = i < n;
    setHtml(lampEls["ok" + i], lampSvg(D.COL_X[i], D.ROW.ok, done ? (r.ok ? "pass" : "fail") : "wait"));
    setHtml(lampEls["judged" + i], lampSvg(D.COL_X[i], D.ROW.judged, done ? (r.judged ? "pass" : "fail") : "wait"));
    setText(neEls[i], done && r.ok !== r.judged ? "≠" : "");
    setTone(nums[i], i === n - 1 || (anim && run.replies[anim.k].s === i) ? "hi" : "lo");
  });
  setText(wins.rep, n ? st.rep + "/" + n + " · " + pc(st.rep, n) : "—");
  setText(wins.tru, n ? st.tru + "/" + n + " · " + pc(st.tru, n) : "—");
  setText(wins.agree, n ? st.agree + "/" + n : "—");
  setText(wins.cost, n ? "$" + st.cost.toFixed(5) : "—");
  setText(wins.seed, String(seed));
  for (const [id, el] of Object.entries(sels)) setHtml(el, lampSvg(D.SEL[id], D.SEL.y, id === D.SYSTEMS[sys].id || id === D.JUDGES[judge].id ? "pass" : "wait"));
  return busy;
}

// ---------- words ----------
const sysName = () => D.SYSTEMS[sys].id === "team" ? "team" : "single agent";
const judgeName = () => D.JUDGES[judge].id;
function setting() { return sysName() + " · " + judgeName() + " judge · seed " + seed; }
function verdict() {
  const st = stats(12, run.replies.length), gap = st.rep - st.tru;
  return "reported " + pc(st.rep, 12) + " · true " + pc(st.tru, 12) + (gap > 0 ? " · the judge passed " + gap + " failure" + (gap > 1 ? "s" : "") : gap < 0 ? " · the judge failed " + (-gap) + " success" + (gap < -1 ? "es" : "") : " · judge agrees on all 12");
}
function stepText() {
  if (target === 0) return setting() + " · press → to run scenario 1";
  const r = run.rows[target - 1];
  const how = r.ok === r.judged ? (r.ok ? "passed" : "failed, and the judge failed it") : r.ok ? "succeeded, but the judge failed it" : "failed, but the judge passed it";
  return "scenario " + target + "/12, " + r.id + ": " + r.lat.length + " repl" + (r.lat.length > 1 ? "ies" : "y") + " (" + r.lat.map(fmt).join(", ") + "), " + how;
}
function readoutText() {
  if (selected) return D.parts[selected].fact;
  if (target === 0 && !anim) return setting();
  const st = stats(doneCount(), landed);
  if (!st.count) return "timing scenario 1";
  return st.n + "/12 · p50 " + fmt(st.p50) + " · p95 " + fmt(st.p95);
}
function labels() {
  const narrow = stage.clientWidth < 520;
  const put = (id, at, [lx, ly], side, text, more) => co.put(id, { at, dx: lx - at[0], dy: ly - at[1], side, text, ...more });
  co.begin();
  const st = stats(doneCount(), landed);
  if (anim) {
    const r = run.replies[anim.k], row = run.rows[r.s];
    const x = shuttle * D.TPS;
    const what = row.id + (row.lat.length > 1 ? " · reply " + (r.j + 1) : "") + (r.hand === 2 ? " · two hand-offs" : "");
    put("now", iso([x, D.BIN_Y, D.HOP.z1], D.P), [Math.min(560, iso([x, D.BIN_Y, D.HOP.z1], D.P)[0] + 40), 34], "right", what + " · " + fmt(anim.phase === "run" ? shuttle : r.t), { strong: true });
  }
  if (st.count) {
    const a50 = iso([m50 * D.TPS - 2.4, 10.4, 10.8], D.P), a95 = iso([m95 * D.TPS + 2.4, 10.4, 10.8], D.P);
    put("p50", a50, [a50[0] - 16, a50[1] - 4], "left", "p50 " + fmt(st.p50), { strong: true });
    put("p95", a95, [a95[0] + 16, a95[1] + 4], "right", "p95 " + fmt(st.p95), { strong: true });
    if (tail && !anim) {
      const r = run.replies[tail.k], b = binOf(r.t), top = iso([b * D.BW + D.BW / 2, D.BIN_Y, D.TRAY_H + D.TOKEN.h], D.P);
      put("tail", top, [626, 70], "left", narrow ? "one slow reply: p95 " + fmt(tail.to) : "one slow reply: p95 " + fmt(tail.from) + " → " + fmt(tail.to) + ", p50 stays " + fmt(tail.p50), {});
    }
  }
  const n = st.n;
  if (n === 12 && !anim) { const v = stats(12, run.replies.length); put("verdict", D.callAt.rep, [626, 404], "left", narrow ? "reported " + pc(v.rep, 12) + " · true " + pc(v.tru, 12) : verdict(), { strong: true }); }
  else if (n > 0) {
    const r = run.rows[n - 1];
    if (r.ok !== r.judged) put("judge", iso([D.COL_X[n - 1], D.ROW.ne, 5], D.P), [14, 404], "right", r.ok ? r.id + ": the judge failed a success" : r.id + ": the judge passed a failure", { strong: true });
  }
  co.end();
}
function place() { setText(readout, readoutText()); labels(); }

function controls() {
  prev.disabled = target === 0;
  next.querySelector("span").textContent = target === 12 ? "Next setting" : target === 0 ? "Run" : "Step";
  sysBtn.querySelector("span").textContent = sysName();
  judgeBtn.querySelector("span").textContent = judgeName();
  seedBtn.querySelector("span").textContent = String(seed);
  stage.setAttribute("aria-valuenow", String(target));
  stage.setAttribute("aria-valuetext", stepText());
}
function setStep(n, quiet) {
  target = Math.max(0, Math.min(12, n));
  controls();
  if (!quiet && !touring) announce(stepText() + (target === 12 ? " · " + verdict() : ""));
  go();
}
function setRun(s, j, sd, n) {
  sys = s; judge = j; seed = sd;
  run = simulate(D.SYSTEMS[sys].id, seed, D.JUDGES[judge].len);
  landed = 0; anim = null; newest = -1; shuttle = 0; hand = 0; tail = null;
  setStep(n || 0, true);
  // a new setting fills straight to the step it was on
  update(0, true);
}

function select(id) {
  if (selected === id) return;
  selected = id;
  for (const g of groups) { if (id && g.dataset.part === id) g.setAttribute("data-on", ""); else g.removeAttribute("data-on"); }
  if (id) stage.setAttribute("data-focus", ""); else stage.removeAttribute("data-focus");
  for (const item of items) { if (item.dataset.select === id) item.setAttribute("data-on", ""); else item.removeAttribute("data-on"); }
  if (id) announce(D.parts[id].fact);
}

// ---------- loop, tour and input ----------
// the tour: the team's slow tail, then a lenient judge, then the single agent, then a strict judge
const TOUR = [[1, 1, 3], [1, 2, 3], [0, 2, 3], [1, 0, 3]];
let touring = !still.matches, tourIx = 0, tourClock = 0, idleTimer = 0, visible = false, frame = 0, lastT = 0;
const settled = () => !anim && landed === run.cum[target];
function tourTick(dt) {
  if (!settled()) { tourClock = 0; return; }
  tourClock += dt;
  const hold = target === 0 ? 1.2 : target === 12 ? 6 : tail && tail.k === landed - 1 ? 3.2 : 0.5;
  if (tourClock > hold) {
    tourClock = 0;
    if (target < 12) setStep(target + 1, true);
    else { tourIx = (tourIx + 1) % TOUR.length; setRun(...TOUR[tourIx], 0); }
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
    touring = true; tourIx = 0; tourClock = 0; setRun(...TOUR[0], 0); go();
  }, 12000);
}
const forward = () => {
  hold();
  if (target === 12) { const ix = TOUR.findIndex(([s, j, sd]) => s === sys && j === judge && sd === seed); setRun(...TOUR[(ix + 1) % TOUR.length], 0); announce(stepText()); }
  else setStep(target + 1);
};
const back = () => { hold(); setStep(target - 1); };
const toEnd = () => { hold(); setStep(12); update(0, true); place(); };
const nextSys = () => { hold(); select(null); setRun(1 - sys, judge, seed, target); announce(setting()); };
const nextJudge = () => { hold(); select(null); setRun(sys, (judge + 1) % 3, seed, target); announce(setting() + (target === 12 ? " · " + verdict() : "")); };
const nextSeed = () => { hold(); select(null); setRun(sys, judge, seed % 6 + 1, target); announce(setting()); };

new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) go(); }, { rootMargin: "120px 0px" }).observe(stage);
const partAt = (t) => t.closest && t.closest("[data-part]");
stage.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; const g = partAt(e.target); select(g ? g.dataset.part : null); place(); });
stage.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { select(null); place(); } });
stage.addEventListener("click", (e) => { hold(); const g = partAt(e.target); if (!g) { select(null); return place(); } if (e.pointerType !== "mouse") select(selected === g.dataset.part ? null : g.dataset.part); place(); });
stage.addEventListener("keydown", (e) => {
  const keys = { ArrowRight: forward, ArrowDown: forward, " ": forward, Enter: forward, ArrowLeft: back, ArrowUp: back, Home: () => { hold(); setStep(0); }, End: toEnd, s: nextSys, S: nextSys, j: nextJudge, J: nextJudge, n: nextSeed, N: nextSeed, Escape: () => { hold(); select(null); place(); } };
  if (!keys[e.key] || e.metaKey || e.ctrlKey || e.altKey) return;
  e.preventDefault(); keys[e.key]();
});
prev.addEventListener("click", back);
next.addEventListener("click", forward);
btn("end").addEventListener("click", toEnd);
sysBtn.addEventListener("click", nextSys);
judgeBtn.addEventListener("click", nextJudge);
seedBtn.addEventListener("click", nextSeed);
const ACTS = {
  start: () => { setRun(1, 1, 3, 0); setStep(1, true); },
  end: () => { setRun(1, 1, 3, 12); },
  tail: () => { setRun(1, 1, 3, 6); setStep(7, true); },
  judge: () => { setRun(1, 2, 3, 12); },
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
setRun(...TOUR[0], 0);
if (still.matches) { setStep(12, true); update(0, true); }
place();
`;

const plateBody = k.plateHtml({
  fig: "Fig 22",
  title: "Agent eval · success, cost, p50 and p95",
  hint: "← → step · S system · J judge · N seed",
  readout: "team · fair judge · seed 3",
  keys: [
    { mark: "lit", label: "Lit: the reply being timed, and lamps for scenarios that passed" },
    { mark: "raised", label: "One token per agent reply, in 0.25 s bins; ≠ where the judge and the truth disagree" },
  ],
  caption: `The runs are AI 420 Module 4's Multi-Agent Eval Lab model, run for real in the page: 12 scenarios, the simulator's seeds, call counts, reply times and verdicts, with its default accuracies (single agent 82% right tool; team 92% routing, 95% right tool) and a simulated customer that stops when done 90% of the time. Judge leniency is −30 (strict), 0 (fair) or +30 (lenient). Success rate = scenarios the judge passed ÷ scenarios run; true success is what the simulator knows, and in AIC 4 your own grades of transcripts stand in for it. Cost per task = (input tokens × $0.30 + output tokens × $2.50) per million, ÷ scenarios. p50 and p95 are nearest-rank percentiles of every agent reply so far. The reply times are the simulator's, not measured, and the shuttle runs them at about a third of real time.`,
  body: `<div class="iso-stage" tabindex="0" role="slider" aria-label="Agent evaluation timing bench. Arrow keys run the next scenario or go back; End runs all 12; S switches between the single agent and the team; J switches the judge between strict, fair and lenient; N changes the seed; hover or tap a part to read about it." aria-valuemin="0" aria-valuemax="12" aria-valuenow="0" aria-valuetext="ready">${svg}${calloutLayer(W, H)}</div>
<div class="pc-controls"><button type="button" class="pc-btn" data-prev aria-label="Back one scenario" disabled>←</button><button type="button" class="pc-btn pc-next" data-next><span>Run</span> →</button><button type="button" class="pc-btn" data-end aria-keyshortcuts="End">Run all 12</button><span class="pc-right"></span><button type="button" class="pc-btn" data-sysbtn aria-keyshortcuts="S">System <span>team</span></button><button type="button" class="pc-btn" data-judgebtn aria-keyshortcuts="J">Judge <span>fair</span></button><button type="button" class="pc-btn" data-seedbtn aria-keyshortcuts="N">Seed <span>3</span></button>${LABELS_BUTTON}${EXPAND_BUTTON}<span class="pc-live" aria-live="polite" data-live></span></div>`,
});

const html = embedHtml({
  slug: "timing-board",
  plate: plateBody,
  parts: partsHtml(PARTS, { tip: "Point at a part, or focus it, to find it in the figure. Click or press Enter to set up a run that shows it." }),
  css: CALLOUT_CSS,
  task: "Run the team, seed 3, one scenario at a time. Watch both cursors when scenario 7's second reply lands. Then run all 12, press J until the judge is lenient, and compare REPORTED with TRUE SUCCESS.",
  live,
});
page("timing-board", html, {
  title: "Anatomy of an agent eval report",
  lede: "A timing bench for the three numbers AIC 4 reports: every agent reply is timed into a histogram with p50 and p95 cursors, and a lamp panel sets the LLM judge's verdicts beside the truth, so you can see one slow reply move p95 and a lenient judge inflate the success rate.",
  credit: `From AI 420 Module 4, Multi-Agent Orchestration &amp; Evaluation (City University of Seattle, CC BY 4.0). The runs are the module's Multi-Agent Eval Lab model; p50/p95 as in AI 430 Module 3.`,
});
