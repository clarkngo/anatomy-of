// Anatomy of a release gate: CI/CD/CT for models and agents, for AI 430 Module 2.
//
// An assembly line. Every change (a new model, a fix, a retrain) drops out of the intake hopper
// onto one conveyor and rides the same way: under the CI test portal (ci.yml: unit tests, data
// validation, a smoke-training run, a secret scan), to the eval gate (deploy.yml runs gates/check.py),
// and only then onto the serving turret of the Hugging Face Space (CD). The gate compares the
// candidate with what is deployed: MAE must beat production's by more than a 0.1 margin, and, once
// the latency condition is switched on, p95 must be 80 ms or less. A unit that fails is pushed off
// into a reject bin; when the gate fails, its drop bar comes down first. The turret holds the
// registered versions, and the pocket facing the belt is the one the Space serves: rollback is one
// notch back, moving the champion to the previous version and redeploying it, rebuilding nothing.
// CT is the loop in front: the weekly drift check sees temp_c drift, a data tote rides back to the
// retrain press, and the retrained model enters the same line as any other candidate.
//
// The changes and numbers are the module simulator's (made-up numbers): v1 MAE 11.8 / p95 45 ms,
// the better model 11.4 / 42, a broken feature function, the bigger model 10.9 / 140, and the drift
// retrain 11.6 / 44 with a drift score of 0.31 over a 0.10 threshold. Rolling v3 back is the
// lecture's rollback step, added to the run here; the machine itself is illustrative.
import { k, EXPAND_BUTTON, embedHtml, partsHtml, page } from "../tools/embed.mjs";
import { calloutLayer, CALLOUT_CSS, CALLOUT_JS, LABELS_BUTTON } from "../tools/callouts.mjs";

// ---------- world ----------
const W = 640, H = 420;
const PLATE = { x: -140, y: -54, w: 266, d: 112, r: 9 };
const PLATE_H = 9, FOOT_H = 5;
const box = (cx, cy, w, d, r = 0.8) => ({ x: cx - w / 2, y: cy - d / 2, w, d, r });
const X0 = -122, X1 = 70, BH = 7, ZB = 14;           // belt: x span, half width, top
const HX = -106, CX = -68, GX = -16, BX = -4, EX = 62; // hopper, CI, gate stop, gate bar, belt end
const TC = { x: 96, y: 0, r: 22, pr: 14 }, WX = TC.x - TC.pr; // turret centre, radius, pocket radius
const UNIT = { w: 13, d: 11, h: 8 };
const CAB = { x: GX - 16, y: -50, w: 44, d: 31, r: 1.5 }, CAB_H = 20; // the eval cabinet
const DIAL = { mae: [CAB.x + 8.5, -37], p95: [CAB.x + 23.5, -37], r: 6.2 };
const BIN = { y: 14, d: 18, h: 9 };
const CIBIN = { x: CX - 12, w: 24 }, GBIN = { x: GX - 17, w: 34 };
const PRESS = { x: HX - 13, y: 30, w: 26, d: 16 }, PRESS_H = ZB;
const FEED = { x: HX - 7.5, y: 10, w: 15, d: 20, r: 0.6 };
const RAIL = { x: HX + 15, x1: 118, y: 43.5, d: 3, h: 2.5 };
const LEVER = { x: 76, y: 26, w: 28, d: 10, h: 6, rest: 97, pulled: 81 };
const DRIFT = { x: 116, y: 33, r: 5 };

const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), [HX, 0, 44], [CX, 0, 50]],
  W, H, { pad: 12, azimuth: 68, elevation: 41 },
);
const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const Dt = (points, style) => k.dotsSvg(points, style);
const screws = (list, z, size = 0.45) => Dt(list.map(([x, y]) => at([x, y, z])), { size });
const topText = (x, y, z, text, size, tone = "mid", anchor = "start", along = "x") => k.faceTextSvg(k.topMatrix([x, y], z, P, along), text, { size, tone, anchor });
const frontText = (x, y, z, text, size, tone = "mid", anchor = "start") => k.faceTextSvg(k.sideMatrix([x, y], z, P, "left"), text, { size, tone, anchor });
const post = (x, y, z0, z1, r = 1.3, tone = "mid") => S(k.cylinder(x, y, r, z0, z1 - z0, P, 18), { tone });
const lamp = (x, y, z, key, r = 1.5) => L(k.ring(x, y, r + 0.8, z, P, 16), { tone: "lo" }) + `<g data-lamp="${key}">${S(k.cylinder(x, y, r, z, 0.9, P, 16), { tone: "mid" })}</g>`;
const plateRules = (p, z, rows, from = 7) => L(Array.from({ length: rows }, (_, r) => k.lineOnTop([p.x + 2, p.y + from + r * 2.2], [p.x + p.w - 2, p.y + from + r * 2.2], z, P)).join(""), { tone: "faint", free: true });

// ---------- the bench ----------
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
  // the engraved name plate on the bench's front edge
  out.push(frontText(PLATE.x + 14, PLATE.y + PLATE.d, -3, "RELEASE LINE · CI → GATE → CD · CT LOOP", 2.4, "lo"));
  return out.join("");
}

// ---------- the eval gate's cabinet (back) ----------
function cabinet() {
  const z = CAB_H, out = [];
  out.push(S(k.slabOf(CAB, 0, CAB_H, P, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(CAB, 4, P, 4), { tone: "faint" }) }));
  out.push(frontText(GX + 14.5, CAB.y + CAB.d, 17.4, "EVAL GATE", 2.4, "mid"));
  out.push(frontText(GX + 14.5, CAB.y + CAB.d, 14.6, "gates/check.py", 1.8, "lo"));
  for (const [key, [cx, cy], label, scale] of [["mae", DIAL.mae, "MAE", ["10.5", "12.5"]], ["p95", DIAL.p95, "p95 ms", ["0", "160"]]]) {
    out.push(S(k.cylinder(cx, cy, DIAL.r + 0.8, z, 0.8, P, 40, 0.2), { tone: "mid" }));
    out.push(L(k.ring(cx, cy, DIAL.r, z + 0.8, P, 40), { tone: "lo" }));
    const t = k.radialTicks(cx, cy, DIAL.r, 16, 4, z + 0.8, [0.9, 1.6], P, -Math.PI * 0.75, Math.PI * 1.5);
    out.push(L(t.minor, { tone: "faint" }) + L(t.major, { tone: "lo" }));
    out.push(topText(cx, cy + 3.4, z + 0.8, label, 1.5, "lo", "middle"));
    out.push(topText(cx - 4.9, cy + 6.6, z + 0.8, scale[0], 1.1, "lo", "middle"));
    out.push(topText(cx + 4.9, cy + 6.6, z + 0.8, scale[1], 1.1, "lo", "middle"));
    out.push(`<g data-dial="${key}"></g>`);
  }
  // the latency limit's mark on the p95 dial (80 of 0–160: straight up)
  out.push(`<g data-limit>${S(k.slabOf(box(DIAL.p95[0], DIAL.p95[1] - DIAL.r + 0.6, 0.9, 1.6, 0.2), z + 0.8, 0.4, P, 1), { tone: "mid", crease: "none" })}</g>`);
  // the verdict lamps and the latency switch
  out.push(lamp(CAB.x + 6, CAB.y + CAB.d - 4.6, z, "gpass"), lamp(CAB.x + 12, CAB.y + CAB.d - 4.6, z, "gfail"));
  out.push(topText(CAB.x + 6, CAB.y + CAB.d - 1.4, z, "PASS", 1.2, "lo", "middle"), topText(CAB.x + 12, CAB.y + CAB.d - 1.4, z, "FAIL", 1.2, "lo", "middle"));
  const slot = box(CAB.x + 23.5, CAB.y + CAB.d - 4.6, 10, 3.4, 1);
  out.push(S(k.slabOf(slot, z, 0.4, P, 2), { tone: "lo", crease: "none" }));
  out.push(topText(CAB.x + 23.5, CAB.y + CAB.d - 1.4, z, "p95 ≤ 80", 1.2, "lo", "middle"));
  out.push(screws(k.corners(CAB, 1.8), z, 0.38));
  return out.join("");
}
const latKnob = () => S(k.slabOf(box(CAB.x + 20.5, CAB.y + CAB.d - 4.6, 3, 4.2, 0.6), CAB_H + 0.4, 1.6, P, 2, 0.3), { tone: "hi" });

// ---------- the reject pushers, behind the belt ----------
function pusherHousing(x) {
  const h = box(x, -15.2, 14, 4.4, 0.6);
  return S(k.slabOf(h, 0, 22, P, 2, 0.4), { tone: "mid", inner: L(k.sideSeam(h, 13, P, 2), { tone: "faint" }) }) + screws([[x - 5, -15.2], [x + 5, -15.2]], 22, 0.35);
}

// ---------- the conveyor ----------
function legs(front) {
  const y = front ? 8.5 : -8.5, out = [];
  for (const x of [X0 + 4, CX + 26, GX + 26, X1 - 8]) {
    if (front && x === X0 + 4) continue;
    out.push(S(k.cylinder(x, y, 2.2, 0, 1, P, 18), { tone: "lo" }), post(x, y, 1, 8, 1.3));
  }
  return out.join("");
}
function belt() {
  const out = [];
  out.push(S(k.slabOf({ x: X0 - 3, y: -10.5, w: X1 - X0 + 6, d: 3.5, r: 0.5 }, 8, 6, P, 2, 0.3), { tone: "mid" }));
  for (const x of [X0 - 1.5, X1 + 1.5]) out.push(S(k.slabOf(box(x, -12, 3.2, 1.6, 0.3), 9, 4, P, 1), { tone: "mid" }), screws([[x, -11.2]], 11, 0.4));
  out.push(S(k.slabOf({ x: X0, y: -BH, w: X1 - X0, d: BH * 2, r: 1.2 }, 11, 3, P, 4, 0.3), { tone: "mid" }));
  return out.join("");
}
function frontRail() {
  const out = [], rail = { x: FEED.x + FEED.w, y: BH, w: X1 + 3 - FEED.x - FEED.w, d: 3.5, r: 0.5 };
  out.push(S(k.slabOf({ x: X0 - 3, y: BH, w: FEED.x - X0 + 3, d: 3.5, r: 0.5 }, 8, 6, P, 2, 0.3), { tone: "mid" }));
  const ticks = k.sideTicks(rail.x + 2, rail.x + rail.w - 2, 4, 5, rail.y + rail.d, 13.6, [1.2, 2.4], P);
  out.push(S(k.slabOf(rail, 8, 6, P, 2, 0.3), { tone: "mid", inner: L(ticks.minor, { tone: "faint" }) + L(ticks.major, { tone: "lo" }) }));
  // bearing blocks at the belt's ends
  for (const [x, y] of [[X1 + 1.5, BH + 3.6], [X0 - 1.5, BH + 3.6]]) {
    out.push(S(k.slabOf(box(x, y, 3.2, 1.6, 0.3), 9, 4, P, 1), { tone: "mid" }), screws([[x, y + 0.8]], 11, 0.4));
  }
  return out.join("");
}
// the short roller table from the retrain press to the belt
function feeder() {
  const out = [], z = ZB;
  out.push(post(FEED.x + 2, FEED.y + FEED.d - 2, 0, 11, 1.1), post(FEED.x + FEED.w - 2, FEED.y + FEED.d - 2, 0, 11, 1.1));
  const rollers = Array.from({ length: 6 }, (_, i) => k.lineOnTop([FEED.x + 0.3, FEED.y + 2 + i * 3.2], [FEED.x + FEED.w - 0.3, FEED.y + 2 + i * 3.2], z, P)).join("");
  out.push(S(k.slabOf(FEED, 11, 3, P, 2, 0.3), { tone: "mid", inner: L(rollers, { tone: "faint" }) }));
  return out.join("");
}

// ---------- the CI test portal ----------
const CIP = { x: CX - 10, w: 15, y: -15, d: 30, z: 44, h: 4 };
function ciPost(front) {
  const y = front ? CIP.y + CIP.d - 1.5 : CIP.y + 1.5;
  return S(k.slabOf(box(CIP.x + 1.8, y, 3, 3, 0.4), 0, CIP.z, P, 2, 0.3), { tone: "mid" });
}
function ciBeam() {
  const beam = { x: CIP.x, y: CIP.y, w: CIP.w, d: CIP.d, r: 0.8 }, z = CIP.z + CIP.h, out = [];
  out.push(S(k.slabOf(beam, CIP.z, CIP.h, P, 2, 0.4), { tone: "mid", inner: L(k.sideSeam(beam, CIP.z + 1.4, P, 2), { tone: "faint" }) }));
  ["TESTS", "DATA", "SMOKE", "SCAN"].forEach((t, i) => out.push(topText(CIP.x + 7.4, -4.5 + i * 3 + 0.5, z, t, 1.1, "lo", "end")));
  out.push(lamp(CIP.x + 11.5, -8, z, "cipass", 1.3), lamp(CIP.x + 11.5, 8, z, "cifail", 1.3));
  out.push(topText(CIP.x + 11.5, -4.5, z, "PASS", 1.1, "lo", "middle", "y"), topText(CIP.x + 11.5, 11.5, z, "FAIL", 1.1, "lo", "middle", "y"));
  out.push(topText(CIP.x + 2.4, 13.4, z, "ci.yml", 1.4, "mid", "start", "y"));
  out.push(screws([[CIP.x + 1.8, CIP.y + 1.5], [CIP.x + 1.8, CIP.y + CIP.d - 1.5]], z, 0.4));
  return out.join("");
}

// ---------- the gate's drop bar ----------
const BAR = { up: 30, down: 15.5, h: 3.4 };
function barPost(front) {
  const y = front ? BH + 5 : -BH - 5.6;
  return S(k.slabOf(box(BX, y, 3.6, 2.6, 0.4), 0, 36, P, 2, 0.3), { tone: "mid" }) +
    S(k.slabOf(box(BX, y, 4.6, 3.6, 0.6), 36, 1.4, P, 2, 0.3), { tone: "mid" });
}
function bar() {
  const b = { x: BX - 1.2, y: -BH - 4.2, w: 2.4, d: BH * 2 + 8.4, r: 0.4 };
  const stripes = [-5, 1, 7].map((y) => k.lineOnTop([b.x, y], [b.x + b.w, y], BAR.up + BAR.h, P)).join("");
  return S(k.slabOf(b, BAR.up, BAR.h, P, 2, 0.3), { tone: "mid", inner: L(stripes, { tone: "lo" }) });
}

// ---------- the intake hopper ----------
function hopperPosts() {
  return post(HX - 6, -14, 0, 42, 1.3) + post(HX + 6, -14, 0, 42, 1.3);
}
function hopper() {
  const hb = { x: HX - 8, y: -7.5, w: 16, d: 14, r: 1 }, out = [];
  out.push(S(k.slabOf({ x: HX - 8, y: -14.6, w: 16, d: 7.1, r: 0.4 }, 38, 3, P, 2, 0.3), { tone: "mid" }));
  out.push(S(k.slabOf(hb, 26, 16, P, 4, 0.5), { tone: "mid", inner: L(k.sideSeam(hb, 30, P, 4), { tone: "faint" }) }));
  out.push(L(k.planOutline(k.insetPlan(hb, 1.6), 42, P), { tone: "lo" }));
  out.push(topText(HX, -1.5, 42, "git push", 2, "mid", "middle"), topText(HX, 1.6, 42, "merge → main", 1.4, "lo", "middle"));
  out.push(frontText(hb.x + 2, hb.y + hb.d, 36, "INTAKE", 2, "lo"));
  out.push(screws(k.corners(hb, 1), 42, 0.35));
  return out.join("");
}

// ---------- the reject bins ----------
function binBack(b) {
  const out = [], { x, w } = b, y = BIN.y, d = BIN.d, h = BIN.h;
  out.push(S(k.slabOf({ x, y, w, d, r: 0.8 }, 0, 1.5, P, 2), { tone: "lo" }));
  out.push(S(k.slabOf({ x, y, w, d: 1.2, r: 0.3 }, 1.5, h - 1.5, P, 1), { tone: "mid" }));
  out.push(S(k.slabOf({ x, y, w: 1.2, d, r: 0.3 }, 1.5, h - 1.5, P, 1), { tone: "mid" }));
  return out.join("");
}
function binFront(b, label) {
  const out = [], { x, w } = b, y = BIN.y, d = BIN.d, h = BIN.h;
  out.push(S(k.slabOf({ x: x + w - 1.2, y, w: 1.2, d, r: 0.3 }, 1.5, h - 1.5, P, 1), { tone: "mid" }));
  out.push(S(k.slabOf({ x, y: y + d - 1.2, w, d: 1.2, r: 0.3 }, 1.5, h - 1.5, P, 1), { tone: "mid" }));
  out.push(frontText(x + 2, y + d, 6.4, label, 1.6, "lo"));
  out.push(screws([[x + 1, y + d - 0.6], [x + w - 1, y + d - 0.6]], h, 0.35));
  return out.join("");
}

// ---------- the serving turret: the Space (CD) ----------
const SPACE = { x: TC.x - 24, y: -22, w: 48, d: 44, r: 2 }, SPACE_H = 10;
function space() {
  const out = [];
  out.push(S(k.slabOf(SPACE, 0, SPACE_H, P, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(SPACE, 3, P, 4), { tone: "faint" }) }));
  out.push(frontText(SPACE.x + 3, SPACE.y + SPACE.d, 8.4, "HF SPACE · deploy.yml", 1.9, "lo"));
  out.push(screws(k.corners(SPACE, 2.2), SPACE_H, 0.42));
  out.push(S(k.cylinder(TC.x, TC.y, TC.r, SPACE_H, ZB - SPACE_H, P, 64, 0.4), { tone: "mid", inner: L(k.sideArc(TC.x, TC.y, TC.r, SPACE_H + 1.6, P, 40), { tone: "faint" }) }));
  // the transfer plate from the belt
  out.push(S(k.slabOf({ x: X1, y: -6.5, w: TC.x - TC.r - X1 + 0.6, d: 13, r: 0.3 }, 12.6, 1.4, P, 1), { tone: "mid", crease: "none" }));
  // the serve post: the pocket at the belt is the one the Space serves
  out.push(post(X1 + 3, -15, 0, 22, 1.3) + S(k.slabOf(box(X1 + 3, -15, 5, 4, 0.5), 22, 1.6, P, 2, 0.3), { tone: "mid" }));
  return out.join("");
}
const hub = () => S(k.cylinder(TC.x, TC.y, 4.2, ZB, 1.6, P, 32, 0.3), { tone: "mid" }) + L(k.ring(TC.x, TC.y, 2.4, ZB + 1.6, P, 24), { tone: "lo" }) + Dt([at([TC.x, TC.y, ZB + 1.6])], { size: 0.5 });
function servePlate() {
  const z = 23.6, p = box(X1 + 3, -15, 5, 4, 0.5);
  return lamp(X1 + 3, -15, z, "serve", 1.2) + Dt([at([p.x + 0.6, p.y + 0.6, z]), at([p.x + p.w - 0.6, p.y + p.d - 0.6, z])], { size: 0.3 });
}

// ---------- the rollback lever ----------
function leverBox() {
  const b = { x: LEVER.x, y: LEVER.y, w: LEVER.w, d: LEVER.d, r: 1 }, z = LEVER.h, out = [];
  out.push(S(k.slabOf(b, 0, LEVER.h, P, 2, 0.5), { tone: "mid", inner: L(k.sideSeam(b, 2, P, 2), { tone: "faint" }) }));
  out.push(S(k.slabOf({ x: LEVER.pulled - 2, y: LEVER.y + 4, w: LEVER.rest - LEVER.pulled + 4, d: 2, r: 0.9 }, z, 0.4, P, 2), { tone: "lo", crease: "none" }));
  out.push(topText(LEVER.x + 2, LEVER.y + 9, z, "ROLLBACK", 1.6, "mid"));
  out.push(topText(LEVER.x + LEVER.w - 2, LEVER.y + 9, z, "champion −1", 1.2, "lo", "end"));
  out.push(topText(LEVER.pulled - 2, LEVER.y + 2.6, z, "◂ PULL", 1.1, "lo"));
  out.push(screws(k.corners(b, 1.2), z, 0.35));
  return out.join("");
}
const leverKnob = () => {
  const x = LEVER.rest, y = LEVER.y + 5;
  return S(k.cylinder(x, y, 0.7, LEVER.h, 4.2, P, 12), { tone: "mid" }) + S(k.slabOf(box(x, y, 2, 6, 0.9), LEVER.h + 4.2, 1.8, P, 3, 0.3), { tone: "hi" });
};

// ---------- the CT loop: drift gauge, return rail, retrain press ----------
function driftGauge() {
  const b = box(DRIFT.x, DRIFT.y, 15, 12, 1), z = 9, out = [];
  out.push(S(k.slabOf(b, 0, z, P, 2, 0.5), { tone: "mid" }));
  out.push(S(k.cylinder(DRIFT.x, DRIFT.y - 1, DRIFT.r + 0.7, z, 0.7, P, 36, 0.2), { tone: "mid" }));
  out.push(L(k.ring(DRIFT.x, DRIFT.y - 1, DRIFT.r, z + 0.7, P, 36), { tone: "lo" }));
  const t = k.radialTicks(DRIFT.x, DRIFT.y - 1, DRIFT.r, 10, 5, z + 0.7, [0.8, 1.4], P, -Math.PI * 0.75, Math.PI * 1.5);
  out.push(L(t.minor, { tone: "faint" }) + L(t.major, { tone: "lo" }));
  out.push(`<g data-dial="drift"></g>`);
  out.push(topText(DRIFT.x, DRIFT.y + 5, z, "DRIFT · ct.yml", 1.2, "lo", "middle"));
  out.push(lamp(DRIFT.x + 5.6, DRIFT.y - 4.4, z, "drift", 0.9));
  return out.join("");
}
// the cable from the Space to the drift gauge: monitoring reads what the Space serves
const monitorCable = () => k.wireSvg(at([SPACE.x + SPACE.w - 4, SPACE.y + SPACE.d, 4]), at([DRIFT.x, DRIFT.y - 6, 4]), { tone: "lo", size: 0.9 });
function rail() {
  const out = [];
  for (let x = RAIL.x + 6; x < RAIL.x1 - 4; x += 14) out.push(S(k.slabOf({ x, y: RAIL.y - 2, w: 2.4, d: RAIL.d + 4, r: 0.3 }, 0, 0.8, P, 1), { tone: "lo" }));
  out.push(S(k.slabOf({ x: RAIL.x, y: RAIL.y, w: RAIL.x1 - RAIL.x, d: RAIL.d, r: 0.4 }, 0, RAIL.h, P, 2, 0.2), { tone: "mid" }));
  out.push(S(k.slabOf(box(RAIL.x1 - 1, RAIL.y + RAIL.d / 2, 2, 5, 0.3), 0, 5, P, 1), { tone: "mid" }));
  out.push(frontText(RAIL.x + 40, RAIL.y + RAIL.d, 2, "CT RETURN · new data", 1.5, "lo"));
  return out.join("");
}
function pressBody() {
  const b = { ...PRESS, r: 1 }, z = PRESS_H, out = [];
  out.push(S(k.slabOf(b, 0, PRESS_H, P, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(b, 5, P, 4), { tone: "faint" }) }));
  out.push(frontText(b.x + 2.5, b.y + b.d, 11.4, "RETRAIN", 2.2, "mid"));
  out.push(frontText(b.x + 2.5, b.y + b.d, 8.4, "dvc repro · last 8 wks", 1.5, "lo"));
  // the data inlet from the rail
  out.push(S(k.slabOf({ x: b.x + b.w, y: RAIL.y - 1, w: RAIL.x - b.x - b.w + 0.2, d: RAIL.d + 2, r: 0.3 }, 0, 4, P, 1), { tone: "mid" }));
  out.push(L(k.planOutline(box(HX, b.y + b.d / 2, 15, 13, 0.8), z, P), { tone: "lo" }));
  out.push(post(b.x + 2.5, b.y + b.d / 2, z, z + 16, 1.2), post(b.x + b.w - 2.5, b.y + b.d / 2, z, z + 16, 1.2));
  out.push(screws(k.corners(b, 1.4), z, 0.38));
  return out.join("");
}
const pressHead = () => S(k.slabOf({ x: PRESS.x, y: PRESS.y + PRESS.d / 2 - 3, w: PRESS.w, d: 6, r: 0.6 }, PRESS_H + 16, 3, P, 2, 0.4), { tone: "mid" });

// ---------- assemble ----------
const part = (id, svg) => `<g data-part="${id}">${svg}</g>`;
const FIGURE_LABEL = `An assembly line for releasing a model. Changes drop from an intake hopper onto one conveyor and ride under a CI test portal with four probes, then stop at an eval gate: a cabinet behind the belt with an MAE dial and a p95 latency dial, and a drop bar that comes down across the belt when the candidate fails. Failed units are pushed off into reject bins in front. Units that pass ride onto a turret on the Hugging Face Space, which holds each registered version in a pocket; the pocket facing the belt is the one being served. A rollback lever turns the turret back one notch. In front, a drift gauge sends a data tote back along a rail to a retrain press, whose new model joins the belt like any other change.`;

const BODY = [
  plate(),
  part("gate", cabinet() + `<g data-latknob>${latKnob()}</g>` + pusherHousing(GX)),
  part("ci", pusherHousing(CX) + ciPost(false)),
  part("intake", hopperPosts()),
  part("gate", barPost(false)),
  part("turret", space() + `<g data-turret></g>` + hub()),
  part("ci", `<g data-pusher="ci"></g>`), part("gate", `<g data-pusher="gate"></g>`),
  legs(false), legs(true),
  part("belt", belt() + `<g data-slats></g>`),
  part("ct", feeder()),
  `<g data-units></g>`,
  part("turret", servePlate()),
  part("belt", frontRail()),
  part("ci", `<g data-probes></g>` + ciBeam() + ciPost(true)),
  part("gate", `<g data-bar>${bar()}</g>` + barPost(true)),
  part("intake", hopper()),
  part("ci", binBack(CIBIN)), part("gate", binBack(GBIN)),
  `<g data-binunits></g>`,
  part("ci", binFront(CIBIN, "CI REJECTS")), part("gate", binFront(GBIN, "BLOCKED AT GATE")),
  part("ct", pressBody()), `<g data-pressunits></g>`, part("ct", `<g data-ram>${pressHead()}</g>`),
  part("ct", rail() + monitorCable() + driftGauge() + `<g data-tote></g>`),
  part("lever", leverBox() + `<g data-knob>${leverKnob()}</g>`),
];
const svg = k.figureSvg({ width: W, height: H, label: FIGURE_LABEL, body: BODY });

// ---------- the run: the module simulator's changes, in order ----------
// Each step is a timeline of tweens over named tracks, from the state the previous step left.
const UNITS = {
  v1: { top: "v1", l1: "MAE 11.8", l2: "p95 45ms" },
  v2: { top: "v2", l1: "MAE 11.4", l2: "p95 42ms" },
  bug: { top: "BUG", l1: "feature fn", l2: "wrong col" },
  v3: { top: "v3", l1: "MAE 10.9", l2: "p95 140ms" },
  big: { top: "BIG", l1: "MAE 10.9", l2: "p95 140ms" },
  ct: { top: "CT", l1: "MAE 11.6", l2: "p95 44ms" },
};
const state = {
  u: { v1: [WX, 0, ZB, 0, 1], v2: [HX, 0, 31, -1, 0], bug: [HX, 0, 31, -1, 0], v3: [HX, 0, 31, -1, 0], big: [HX, 0, 31, -1, 0], ct: [HX, 38, ZB, -1, 0] },
  belt: 0, probe: 0, ci: 0, g: 0, bar: 0, pci: 0, pg: 0, prod: 11.8, cand: 11.8, p95: 45, lat: 0, T: 0, lever: 0, tote: [RAIL.x1 - 8, 0], ram: 0, drift: 0.04, active: "",
};
const clone = (o) => JSON.parse(JSON.stringify(o));
const get = (path) => path.split(".").reduce((o, key) => o[key], state);
const set = (path, v) => { const keys = path.split("."); const last = keys.pop(); keys.reduce((o, key) => o[key], state)[last] = v; };
const STEPS = [{ start: clone(state), segs: [], dur: 0 }];
let segs, cur, start;
const begin = () => { start = clone(state); segs = []; cur = 0; };
const tw = (path, to, dur, { at = cur, wait = true } = {}) => {
  segs.push({ p: path, from: clone(get(path)), to: clone(to), t0: +at.toFixed(3), t1: +(at + dur).toFixed(3) });
  set(path, clone(to));
  if (wait) cur = at + dur;
  return at + dur;
};
const pause = (d) => { cur += d; };
const finish = () => STEPS.push({ start, segs, dur: +(cur + 0.4).toFixed(3) });
const SPEED = 42;
const ride = (id, x) => {
  const u = get("u." + id), dur = Math.abs(x - u[0]) / SPEED, t0 = cur;
  tw("belt", get("belt") + (x - u[0]), dur, { wait: false });
  tw("u." + id, [x, u[1], u[2], -1, 1], dur, { at: t0 });
};
const drop = (id) => { tw("active", id, 0); tw("u." + id, [HX, 0, 31, -1, 1], 0); tw("u." + id, [HX, 0, ZB, -1, 1], 0.9); pause(0.2); };
const ciCheck = (id, pass) => {
  ride(id, CX); tw("probe", 1, 0.45); pause(0.25);
  tw("ci", pass ? 1 : 2, 0); pause(0.35); tw("probe", 0, 0.4);
  if (!pass) {
    pause(0.3);
    const t0 = cur; tw("pci", 1, 0.7, { wait: false });
    tw("u." + id, [CX, BH + 6.6, ZB, -1, 1], 0.7, { at: t0 });
    tw("u." + id, [CX, BIN.y + BIN.d / 2, 1.5, -1, 1], 0.55); tw("pci", 0, 0.6);
  }
};
const gateCheck = (id, mae, p95, pass, slot = 0) => {
  tw("ci", 0, 0); ride(id, GX);
  const t0 = cur; tw("cand", mae, 1.1, { wait: false }); tw("p95", p95, 1.1, { at: t0 }); pause(0.3);
  tw("g", pass ? 1 : 2, 0);
  if (!pass) {
    tw("bar", 1, 0.6); pause(0.5);
    const t1 = cur; tw("pg", 1, 0.7, { wait: false });
    tw("u." + id, [GX, BH + 6.6, ZB, -1, 1], 0.7, { at: t1 });
    tw("u." + id, [GX + slot, BIN.y + BIN.d / 2, 1.5, -1, 1], 0.55); tw("pg", 0, 0.6);
  } else pause(0.5);
};
const deploy = (id, pocket, mae, p95) => {
  tw("g", 0, 0); ride(id, EX);
  tw("T", pocket, 1.1);
  tw("u." + id, [WX, 0, ZB, -1, 1], 0.6);
  tw("u." + id, [WX, 0, ZB, pocket, 1], 0);
  const t0 = cur; tw("prod", mae, 0.8, { wait: false }); tw("cand", mae, 0.8, { at: t0 }); tw("p95", p95, 0.8, { at: t0 });
  tw("active", "", 0);
};
// 1 · the better model ships
begin(); drop("v2"); ciCheck("v2", true); gateCheck("v2", 11.4, 42, true); deploy("v2", 1, 11.4, 42); finish();
// 2 · a broken feature function stops at CI
begin(); drop("bug"); ciCheck("bug", false); tw("active", "", 0); finish();
// 3 · the bigger model, with an MAE-only gate: it ships, and it's three times slower
begin(); tw("ci", 0, 0); drop("v3"); ciCheck("v3", true); gateCheck("v3", 10.9, 140, true); deploy("v3", 2, 10.9, 140); finish();
// 4 · roll back: the champion moves back to v2 and the Space redeploys it
begin(); tw("lever", 1, 0.6); pause(0.1); { const t0 = cur; tw("T", 1, 1.3, { wait: false }); tw("prod", 11.4, 1.3, { at: t0, wait: false }); tw("cand", 11.4, 1.3, { at: t0, wait: false }); tw("p95", 42, 1.3, { at: t0 }); } pause(0.3); tw("lever", 0, 0.6); finish();
// 5 · the same bigger model, with the latency condition switched on
begin(); tw("lat", 1, 0.6); drop("big"); ciCheck("big", true); gateCheck("big", 10.9, 140, false, -8); { const t0 = cur; tw("cand", 11.4, 0.8, { wait: false }); tw("p95", 42, 0.8, { at: t0 }); } tw("active", "", 0); finish();
// 6 · CT: drift, new data rides back, the retrain is just another candidate, and the gate compares it with v2
begin(); { const t0 = cur; tw("bar", 0, 0.6, { wait: false }); tw("g", 0, 0, { at: t0 }); tw("drift", 0.31, 1.2, { at: t0 }); }
tw("active", "ct", 0); tw("tote", [RAIL.x1 - 8, 1], 0); pause(0.3); tw("tote", [PRESS.x + PRESS.w + 6, 1], (RAIL.x1 - 8 - PRESS.x - PRESS.w - 6) / 70); tw("tote", [PRESS.x + PRESS.w + 6, 0], 0);
tw("ram", 1, 0.5); tw("u.ct", [HX, 38, ZB, -1, 1], 0); pause(0.25); tw("ram", 0, 0.5);
tw("u.ct", [HX, 0, ZB, -1, 1], 0.9); pause(0.2);
ciCheck("ct", true); gateCheck("ct", 11.6, 44, false, 8); { const t0 = cur; tw("cand", 11.4, 0.8, { wait: false }); tw("p95", 42, 0.8, { at: t0 }); } tw("active", "", 0); finish();

const STEP_TEXT = [
  { name: "", tag: "v1 serving" },
  { name: "better model", tag: "better model ships" },
  { name: "bug", tag: "a bug stops at CI" },
  { name: "bigger model", tag: "MAE-only gate ships v3" },
  { name: "rollback", tag: "roll back to v2" },
  { name: "bigger model", tag: "latency check blocks it" },
  { name: "drift retrain", tag: "CT retrain is a candidate" },
];

// ---------- parts ----------
const PARTS = [
  { id: "intake", act: 1, title: "Intake hopper", fact: "push → ci.yml · merge to main → deploy.yml", text: "Every change enters the same way: a push runs ci.yml, and a merge to main runs deploy.yml. Nobody deploys by hand from a laptop." },
  { id: "ci", act: 2, title: "CI test portal", fact: "ci.yml · tests · data validation · smoke train · secret scan", text: "On every push, the fast, cheap checks: unit tests, data validation, a one-minute training smoke test on 200 rows, and a scan of the log for secrets. A broken feature function fails here in about a minute, before anything trains or deploys." },
  { id: "gate", act: 5, title: "Eval gate", fact: "pass only if MAE < production − 0.1 · and p95 ≤ 80 ms when on", text: "gates/check.py compares the candidate with what's deployed, not with a fixed number: MAE must beat production's by more than the 0.1 margin. A gate sees only its conditions: with MAE alone a model three times slower ships, and with the p95 condition on it's blocked." },
  { id: "turret", act: 3, title: "Serving turret (CD)", fact: "deploy.yml → the HF Space serves the pocket at the belt", text: "A unit that passed is registered in the next pocket and turned to the belt, and the Space serves it. Older versions stay registered, which is what makes a rollback cheap." },
  { id: "lever", act: 4, title: "Rollback lever", fact: "move champion back one version · redeploy · rebuild nothing", text: "Rollback redeploys the previous registered version in one step: move the champion alias back and redeploy. Nothing is retrained or rebuilt. Practise it before an incident." },
  { id: "ct", act: 6, title: "CT loop", fact: "ct.yml · weekly drift check → retrain → the same gate", text: "ct.yml runs on a schedule. If the drift check fires (temp_c, 0.31 over 0.10), it retrains on the last 8 weeks, and the new model goes through the same CI and gate as a code change. It never deploys on its own." },
];

const DATA = {
  P, W, H, X0, X1, BH, ZB, TC, WX, UNIT, STEPS, UNITS, STEP_TEXT, CIP, CX, GX, BAR, DIAL, DRIFT, CAB_H, LEVER, RAIL, BIN,
  parts: Object.fromEntries(PARTS.map(({ id, act, fact }) => [id, { act, fact }])),
  latShift: 6, pressDrop: 16 - UNIT.h - 0.2,
  callAt: {
    ci: at([CIP.x + 11.5, 8, CIP.z + CIP.h + 0.9]), gate: at([CAB.x + 12, CAB.y + CAB.d - 4.6, CAB_H + 0.9]),
    serve: at([X1 + 3, -15, 24.5]), lever: at([LEVER.rest, LEVER.y + 5, LEVER.h + 6]), drift: at([DRIFT.x, DRIFT.y - 1, 9.7]),
    press: at([PRESS.x + 6, PRESS.y + PRESS.d, 20]), hopper: at([HX, 0, 42]),
  },
};

// The drawing of the live parts, shared by the page script and the build (which pre-renders one pose,
// so the page reads without script and the thumbnail shows the units on the line).
const PURE_SRC = `
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const lerp = (a, b, t) => Array.isArray(a) ? a.map((v, i) => (i < 3 ? v + (b[i] - v) * t : t > 0 ? b[i] : v)) : typeof a === "number" ? a + (b - a) * t : t > 0 ? b : a;
const fx = (n) => n.toFixed(2);

// ---------- sampling the run ----------
function sample(n, t) {
  const st = D.STEPS[n], s = JSON.parse(JSON.stringify(st.start));
  for (const g of st.segs) {
    if (t < g.t0) continue;
    const v = t >= g.t1 ? g.to : lerp(g.from, g.to, ease((t - g.t0) / Math.max(1e-6, g.t1 - g.t0)));
    const keys = g.p.split("."), last = keys.pop(); keys.reduce((o, key) => o[key], s)[last] = JSON.parse(JSON.stringify(v));
  }
  return s;
}

// ---------- live drawing ----------
const pocketAngle = (k, T) => Math.PI + (k - T) * Math.PI / 2;
function unitPose(u, T) {
  if (u[3] >= 0) { const a = pocketAngle(u[3], T); return { x: D.TC.x + D.TC.pr * Math.cos(a), y: D.TC.y + D.TC.pr * Math.sin(a), z: u[2], rot: a - Math.PI }; }
  return { x: u[0], y: u[1], z: u[2], rot: 0 };
}
const mat = (u, v, o) => "matrix(" + [u[0] - o[0], u[1] - o[1], v[0] - o[0], v[1] - o[1], o[0], o[1]].map((n) => n.toFixed(3)).join(" ") + ")";
function unitSvg(id, pose, lit, tone) {
  const c = Math.cos(pose.rot), s = Math.sin(pose.rot), U = D.UNIT;
  const w = (lx, ly) => [pose.x + lx * c - ly * s, pose.y + lx * s + ly * c];
  const ring = (inset) => roundedPlan({ x: -U.w / 2 + inset, y: -U.d / 2 + inset, w: U.w - inset * 2, d: U.d - inset * 2, r: 1.2 - inset * 0.4 }, 3).map(([x, y]) => w(x, y));
  const z = pose.z, zt = z + U.h;
  let out = solidSvg(extrude(ring(0), z, U.h, D.P, { convex: true, bevel: 0.5 }), { tone, lit });
  out += solidSvg(extrude(ring(1.3), zt, 0.4, D.P, { convex: true }), { tone: "lo", crease: "none" });
  // a grip ridge along the back of the plate
  const text = (lx, ly, str, size, tone) => { const o = iso([...w(lx, ly), zt + 0.4], D.P); return faceTextSvg(mat(iso([...w(lx + 1, ly), zt + 0.4], D.P), iso([...w(lx, ly + 1), zt + 0.4], D.P), o), str, { size, tone }); };
  const u = D.UNITS[id];
  out += text(-4.9, 0.1, u.top, 3, lit ? "hi" : "mid");
  out += text(-4.9, 2.4, u.l1, 1.25, "lo");
  out += text(-4.9, 4.1, u.l2, 1.25, "lo");
  return out;
}
function slatsSvg(scroll) {
  const out = [], span = D.X1 - D.X0, gap = 5;
  for (let i = 0; i < span / gap; i++) {
    const x = D.X0 + 1.5 + ((((i * gap + scroll) % span) + span) % span) * ((span - 3) / span);
    out.push(lineOnTop([x, -D.BH], [x, D.BH], D.ZB, D.P));
  }
  return lineSvg(out.join(""), { tone: "faint" });
}
function turretSvg(T) {
  const out = [], z = D.ZB + 0.01;
  const ticks = [];
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2 - T * Math.PI / 2, r1 = D.TC.r, r0 = r1 - (i % 8 === 0 ? 2.4 : 1.2);
    ticks.push(lineOnTop([D.TC.x + r0 * Math.cos(a), D.TC.y + r0 * Math.sin(a)], [D.TC.x + r1 * Math.cos(a), D.TC.y + r1 * Math.sin(a)], z, D.P));
  }
  out.push(lineSvg(ticks.join(""), { tone: "lo" }));
  for (let p = 0; p < 4; p++) {
    const a = pocketAngle(p, T), c = Math.cos(a), s = Math.sin(a), cx = D.TC.x + D.TC.pr * c, cy = D.TC.y + D.TC.pr * s;
    const pad = roundedPlan({ x: -7.2, y: -6.2, w: 14.4, d: 12.4, r: 1.2 }, 3).map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
    out.push(lineSvg(onTop(pad, z, D.P, true), { tone: "faint" }));
    const lx = D.TC.x + (D.TC.r - 3.6) * Math.cos(a + 0.42), ly = D.TC.y + (D.TC.r - 3.6) * Math.sin(a + 0.42);
    out.push(faceTextSvg(topMatrix([lx, ly], z, D.P, "x"), "v" + (p + 1), { size: 1.4, tone: "lo", anchor: "middle" }));
  }
  return out.join("");
}
function probesSvg(p) {
  const out = [], top = D.CIP.z, head = 27 - 4.4 * p;
  for (let i = 0; i < 4; i++) {
    const x = D.CIP.x + 10, y = -4.5 + i * 3;
    out.push(solidSvg(cylinder(x, y, 0.45, head + 2, top - head - 2, D.P, 10), { tone: "mid" }));
    out.push(solidSvg(cylinder(x, y, 1.15, head, 2, D.P, 16, 0.2), { tone: "mid" }));
  }
  return out.join("");
}
function pusherSvg(cx, p) {
  const y0 = -13, yp = y0 + (D.BH + 6.6 - D.UNIT.d / 2 - 1.4 - y0) * p, out = [];
  out.push(solidSvg(slabOf({ x: cx - 0.7, y: y0, w: 1.4, d: Math.max(0.4, yp - y0), r: 0.2 }, 17.6, 1.4, D.P, 1), { tone: "mid" }));
  out.push(solidSvg(slabOf({ x: cx - 6, y: yp, w: 12, d: 1.4, r: 0.3 }, 15.2, 6, D.P, 2, 0.3), { tone: "mid" }));
  return out.join("");
}
function needleSvg(cx, cy, z, frac, lit, r) {
  const a = -Math.PI * 0.75 + Math.PI * 1.5 * Math.max(0, Math.min(1, frac)), tip = [cx + Math.sin(a) * r, cy - Math.cos(a) * r];
  return lineSvg(lineOnTop([cx, cy], tip, z, D.P), { tone: lit ? "hi" : "lo", free: "end" }) + dotsSvg([iso([cx, cy, z], D.P)], { size: 0.7 });
}
function toteSvg(x) {
  const y = D.RAIL.y + D.RAIL.d / 2, z = D.RAIL.h;
  let s = solidSvg(slabOf({ x: x - 5.5, y: y - 3.6, w: 11, d: 7.2, r: 0.8 }, z, 4.4, D.P, 2, 0.4), { tone: "mid" });
  s += solidSvg(slabOf({ x: x - 4.3, y: y - 2.4, w: 8.6, d: 4.8, r: 0.5 }, z + 4.4, 0.4, D.P, 2), { tone: "lo", crease: "none" });
  s += faceTextSvg(topMatrix([x, y + 0.8], z + 4.8, D.P, "x"), "DATA", { size: 1.4, tone: "hi", anchor: "middle" });
  return s;
}

const serving = (s) => { const T = Math.round(s.T); return Object.keys(D.UNITS).find((id) => s.u[id][3] === T) || "v1"; };
function unitLists(s) {
  const main = [], bins = [], press = [], srv = serving(s);
  for (const id of Object.keys(D.UNITS)) {
    const u = s.u[id]; if (!u[4]) continue;
    const pose = unitPose(u, s.T), d = depthOf([pose.x, pose.y, pose.z], D.P);
    (pose.y > D.BH + 1 ? (pose.x > D.X0 + 30 ? bins : press) : main).push([d, id, pose]);
  }
  for (const list of [main, bins, press]) list.sort((a, b) => a[0] - b[0]);
  return { main, bins, press, srv };
}
const unitsHtml = (list, s, srv) => list.map(([, id, p]) => unitSvg(id, p, id === s.active, id === srv ? "hi" : "mid")).join("");
`;
const KIT_NAMES = Object.keys(k).filter((n) => typeof k[n] === "function");
const PRE = new Function("D", ...KIT_NAMES, PURE_SRC + "\nreturn { sample, unitLists, unitsHtml, slatsSvg, turretSvg, probesSvg, pusherSvg, needleSvg };")(DATA, ...KIT_NAMES.map((n) => k[n]));
const preFilled = (() => {
  const s = PRE.sample(4, DATA.STEPS[4].dur), { main, bins, press, srv } = PRE.unitLists(s), z = CAB_H + 0.8;
  const fill = {
    "<g data-units></g>": PRE.unitsHtml(main, s, srv), "<g data-binunits></g>": PRE.unitsHtml(bins, s, srv), "<g data-pressunits></g>": PRE.unitsHtml(press, s, srv),
    "<g data-slats></g>": PRE.slatsSvg(s.belt), "<g data-turret></g>": PRE.turretSvg(s.T), "<g data-probes></g>": PRE.probesSvg(0),
    '<g data-pusher="ci"></g>': PRE.pusherSvg(CX, 0), '<g data-pusher="gate"></g>': PRE.pusherSvg(GX, 0),
    '<g data-dial="mae"></g>': PRE.needleSvg(DIAL.mae[0], DIAL.mae[1], z, (s.prod - 10.5) / 2, false, DIAL.r - 1) + PRE.needleSvg(DIAL.mae[0], DIAL.mae[1], z + 0.05, (s.cand - 10.5) / 2, true, DIAL.r - 0.6),
    '<g data-dial="p95"></g>': PRE.needleSvg(DIAL.p95[0], DIAL.p95[1], z, s.p95 / 160, true, DIAL.r - 0.6),
    '<g data-dial="drift"></g>': PRE.needleSvg(DRIFT.x, DRIFT.y - 1, 9.7, s.drift / 0.4, true, DRIFT.r - 0.6),
  };
  let out = svg;
  for (const [empty, html] of Object.entries(fill)) {
    if (!out.includes(empty)) throw new Error("no slot " + empty);
    out = out.replace(empty, empty.replace("></g>", ">" + html + "</g>"));
  }
  return out;
})();
const PURE = PURE_SRC;
const live = `
${CALLOUT_JS}
const D = ${JSON.stringify(DATA)};
const stage = ROOT.querySelector(".iso-stage");
const co = Callouts(stage, D.W, D.H);
const readout = ROOT.querySelector("[data-readout]");
const liveText = ROOT.querySelector("[data-live]");
const items = [...ROOT.querySelectorAll("[data-select]")];
const btn = (n) => ROOT.querySelector("[data-" + n + "]");
const prev = btn("prev"), next = btn("next");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const q = (s) => stage.querySelector(s);
const all = (s, key) => Object.fromEntries([...stage.querySelectorAll(s)].map((e) => [e.dataset[key], e]));
const lamps = all("[data-lamp]", "lamp"), dials = all("[data-dial]", "dial"), pushers = all("[data-pusher]", "pusher");
const unitsEl = q("[data-units]"), binEl = q("[data-binunits]"), pressEl = q("[data-pressunits]"), slatsEl = q("[data-slats]"), turretEl = q("[data-turret]"), probesEl = q("[data-probes]");
const barEl = q("[data-bar]"), knobEl = q("[data-knob]"), latEl = q("[data-latknob]"), limitEl = q("[data-limit]"), ramEl = q("[data-ram]"), toteEl = q("[data-tote]");
const groups = [...stage.querySelectorAll("[data-part]")];
const O = iso([0, 0, 0], D.P), AX = { x: iso([1, 0, 0], D.P), y: iso([0, 1, 0], D.P), z: iso([0, 0, 1], D.P) };
const setT = (el, ax, v) => { const dx = (AX[ax][0] - O[0]) * v, dy = (AX[ax][1] - O[1]) * v; const t = Math.abs(v) < 0.005 ? "" : "translate(" + dx.toFixed(2) + " " + dy.toFixed(2) + ")"; if (el._t !== t) { el._t = t; t ? el.setAttribute("transform", t) : el.removeAttribute("transform"); } };
const setLit = (el, on) => { const s = el.querySelector(".iso-solid") || el; if (on) s.setAttribute("data-lit", ""); else s.removeAttribute("data-lit"); };
const setHtml = (el, key, html) => { if (el._k !== key) { el._k = key; el.innerHTML = typeof html === "function" ? html() : html; } };
function announce(text) { if (liveText.textContent !== text) liveText.textContent = text; }
${PURE}
// ---------- update ----------
let ph = 0, t = 0, selected = null;
function draw() {
  const s = sample(ph, t);
  // units: on the belt and turret, or in the bins
  const { main, bins, press, srv } = unitLists(s);
  for (const [el, list] of [[unitsEl, main], [binEl, bins], [pressEl, press]]) {
    const key = list.map(([, id, p]) => id + fx(p.x) + fx(p.y) + fx(p.z) + fx(p.rot)).join("|") + s.active + srv;
    setHtml(el, key, () => unitsHtml(list, s, srv));
  }
  setHtml(slatsEl, fx(s.belt), () => slatsSvg(s.belt));
  setHtml(turretEl, fx(s.T), () => turretSvg(s.T));
  setHtml(probesEl, fx(s.probe), () => probesSvg(s.probe));
  setHtml(pushers.ci, fx(s.pci), () => pusherSvg(D.CX, s.pci));
  setHtml(pushers.gate, fx(s.pg), () => pusherSvg(D.GX, s.pg));
  const z = D.CAB_H + 0.8;
  setHtml(dials.mae, fx(s.prod) + fx(s.cand), () => needleSvg(D.DIAL.mae[0], D.DIAL.mae[1], z, (s.prod - 10.5) / 2, false, D.DIAL.r - 1) + needleSvg(D.DIAL.mae[0], D.DIAL.mae[1], z + 0.05, (s.cand - 10.5) / 2, true, D.DIAL.r - 0.6));
  setHtml(dials.p95, fx(s.p95), () => needleSvg(D.DIAL.p95[0], D.DIAL.p95[1], z, s.p95 / 160, true, D.DIAL.r - 0.6));
  setHtml(dials.drift, fx(s.drift), () => needleSvg(D.DRIFT.x, D.DRIFT.y - 1, 9.7, s.drift / 0.4, true, D.DRIFT.r - 0.6));
  setHtml(toteEl, s.tote[1] ? fx(s.tote[0]) : "off", () => (s.tote[1] ? toteSvg(s.tote[0]) : ""));
  setT(barEl, "z", -(D.BAR.up - D.BAR.down) * s.bar);
  setLit(barEl, s.bar > 0.5);
  setT(knobEl, "x", -(D.LEVER.rest - D.LEVER.pulled) * s.lever);
  setT(latEl, "x", D.latShift * s.lat);
  setLit(limitEl, s.lat > 0.5);
  setT(ramEl, "z", -D.pressDrop * s.ram);
  setLit(lamps.cipass, s.ci === 1); setLit(lamps.cifail, s.ci === 2);
  setLit(lamps.gpass, s.g === 1); setLit(lamps.gfail, s.g === 2);
  setLit(lamps.drift, s.drift > 0.1); setLit(lamps.serve, true);
  return s;
}

// ---------- words ----------
const servText = (id) => D.UNITS[id].top + " · " + D.UNITS[id].l1 + " · " + D.UNITS[id].l2.replace("ms", " ms");
function gateLine(s, id) {
  const u = D.UNITS[id], mae = parseFloat(u.l1.slice(4)), p95 = parseFloat(u.l2.slice(4)), limit = (s.prod - 0.1).toFixed(1);
  const okMae = mae < s.prod - 0.1 - 1e-9, okLat = !(s.lat > 0.5) || p95 <= 80;
  const head = "gate: MAE " + mae.toFixed(1) + (okMae ? " < " : " ≥ ") + limit + " (prod " + s.prod.toFixed(1) + " − 0.1)";
  if (s.lat > 0.5) return head + " · p95 " + p95 + (okLat ? " ≤ 80" : " > 80") + " ms · " + (okMae && okLat ? "PASS" : "FAIL");
  return head + " · " + (okMae ? "PASS" : "FAIL") + (id === "v3" ? " · latency not checked" : "");
}
function stepText(n) {
  return ["v1 serving · MAE 11.8 · p95 45 ms · press → to run",
    "better model: CI passes, the gate compares MAE 11.4 with v1's 11.8 and passes, the Space serves v2",
    "a bug: 1 failed, 23 passed in 41 s at CI; nothing trains, nothing deploys, v2 still serving",
    "bigger model, MAE-only gate: 10.9 passes, v3 deploys, and p95 goes from 42 to 140 ms",
    "rollback: champion moves back to v2 and the Space redeploys it; nothing is rebuilt",
    "latency condition on: the same bigger model is blocked, p95 140 ms over the 80 ms limit",
    "CT: drift 0.31 over 0.10 triggers a retrain; MAE 11.6 isn't 0.1 better than v2's 11.4, so the gate blocks it"][n];
}
function readoutText(s) {
  if (selected) return D.parts[selected].fact;
  return (ph ? "step " + ph + "/6 · " + D.STEP_TEXT[ph].tag + " · " : "") + "serving " + D.UNITS[serving(s)].top;
}
function labels(s) {
  const A = D.callAt, narrow = stage.clientWidth < 520;
  const put = (id, a, [lx, ly], side, text, more = {}) => co.put(id, { at: a, dx: lx - a[0], dy: ly - a[1], side, text, ...more });
  co.begin();
  const act = s.active;
  if (act) {
    const p = unitPose(s.u[act], s.T), a = iso([p.x, p.y, p.z + D.UNIT.h], D.P);
    const what = { v2: "better model", bug: "bug: a feature fn returns temp_c", v3: "bigger model", big: "bigger model, again", ct: "retrain on new data" }[act];
    put("unit", a, [14, 372], "right", narrow ? what : what + (act === "bug" ? "" : " · " + D.UNITS[act].l1 + " · " + D.UNITS[act].l2.replace("ms", " ms")), { strong: true });
  }
  if (s.ci === 2) put("ci", A.ci, [14, 348], "right", narrow ? "CI: 1 failed" : "ci.yml: test_lag_features_use_orders FAILED · 1 failed, 23 passed in 41 s", { strong: true });
  else if (s.ci === 1) put("ci", A.ci, [14, 348], "right", narrow ? "CI: passed" : "ci.yml: 24 passed · schema OK · smoke train OK", {});
  if (s.g && act) put("gate", A.gate, [14, 56], "right", narrow ? (s.g === 1 ? "gate: PASS" : "gate: FAIL") : gateLine(s, act), { strong: s.g === 2 });
  const srv = serving(s);
  put("serve", A.serve, [626, 104], "left", "Space serves " + (narrow ? D.UNITS[srv].top : servText(srv)), { strong: ph === 3 || ph === 4 });
  if (ph === 4 || s.lever > 0.05) put("lever", A.lever, [626, 380], "left", narrow ? "rollback: champion −1" : "rollback: champion → previous version, redeploy", { strong: true });
  if (ph === 6 && s.drift > 0.1) put("drift", A.drift, [626, 300], "left", narrow ? "drift 0.31 > 0.10" : "ct.yml: temp_c drift 0.31 > 0.10 → retrain", {});
  co.end();
}

function controls() {
  prev.disabled = ph === 0 && t === 0;
  next.querySelector("span").textContent = ph === 6 ? "Again" : ph === 0 ? "Run" : "Next change";
  stage.setAttribute("aria-valuenow", String(ph));
  stage.setAttribute("aria-valuetext", stepText(ph));
}
function render() { const s = draw(); readout.textContent = readoutText(s); labels(s); }
function setStep(n, play) {
  ph = Math.max(0, Math.min(6, n));
  t = play && !still.matches ? 0 : D.STEPS[ph].dur;
  controls();
  if (!touring) announce(stepText(ph));
  render(); go();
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
let frozen = false, touring = !still.matches, idleTimer = 0, visible = false, frame = 0, lastT = 0, hold = 0;
function tick(now) {
  const dt = lastT ? Math.min((now - lastT) / 1000, 1 / 30) : 1 / 60;
  lastT = now;
  const dur = D.STEPS[ph].dur;
  if (frozen) { frame = 0; return; }
  if (t < dur) t = Math.min(dur, t + dt);
  else if (touring) { hold += dt; if (hold > (ph === 0 ? 1.6 : ph === 6 ? 5 : 2.6)) { hold = 0; setStep(ph === 6 ? 0 : ph + 1, true); } }
  render();
  frame = visible && (t < D.STEPS[ph].dur || touring) ? requestAnimationFrame(tick) : 0;
}
function go() { if (!frame && visible) { lastT = 0; frame = requestAnimationFrame(tick); } }
function pauseTour() {
  touring = false; hold = 0;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (still.matches || selected || stage.matches(":hover, :focus-within") || ROOT.matches(":focus-within")) return pauseTour();
    touring = true; setStep(0, true);
  }, 12000);
}
const forward = () => { frozen = false; pauseTour(); setStep(ph === 6 ? 0 : ph + 1, true); };
const back = () => { pauseTour(); if (t < D.STEPS[ph].dur && ph > 0) setStep(ph - 1, false); else setStep(ph - 1, false); };
new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) go(); }, { rootMargin: "120px 0px" }).observe(stage);
const partAt = (e) => e.closest && e.closest("[data-part]");
stage.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; const g = partAt(e.target); select(g && D.parts[g.dataset.part] ? g.dataset.part : null); render(); });
stage.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { select(null); render(); } });
stage.addEventListener("click", (e) => { pauseTour(); const g = partAt(e.target); if (!g || !D.parts[g.dataset.part]) { select(null); return render(); } if (e.pointerType !== "mouse") select(selected === g.dataset.part ? null : g.dataset.part); render(); });
stage.addEventListener("keydown", (e) => {
  const keys = { ArrowRight: forward, ArrowDown: forward, " ": forward, Enter: forward, ArrowLeft: back, ArrowUp: back, Home: () => { pauseTour(); setStep(0, false); }, End: () => { pauseTour(); setStep(6, false); }, Escape: () => { pauseTour(); select(null); render(); } };
  if (!keys[e.key] || e.metaKey || e.ctrlKey || e.altKey) return;
  e.preventDefault(); keys[e.key]();
});
prev.addEventListener("click", back);
next.addEventListener("click", forward);
btn("end").addEventListener("click", () => { pauseTour(); setStep(6, false); });
for (const item of items) {
  const id = item.dataset.select;
  item.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { pauseTour(); select(id); render(); } });
  item.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { select(null); render(); } });
  const pick = () => { pauseTour(); select(id); setStep(D.parts[id].act, true); };
  item.addEventListener("click", pick);
  item.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
  item.addEventListener("focus", () => { pauseTour(); select(id); render(); });
  item.addEventListener("blur", () => { select(null); render(); });
}
const P0 = new URLSearchParams(location.search).get("step");
const T0 = new URLSearchParams(location.search).get("t");
if (P0 != null) { touring = false; setStep(+P0, false); if (T0 != null) { frozen = true; t = +T0; render(); } }
else if (still.matches) setStep(6, false);
else setStep(0, true);
`;

const plateBody = k.plateHtml({
  fig: "Fig 23",
  title: "Release gate · CI, CD and CT",
  hint: "← → change · End all · L labels · F expand",
  readout: "serving v1",
  keys: [
    { mark: "lit", label: "Lit: the change on the line, the gate's candidate needle, and the lamps that decided" },
    { mark: "raised", label: "One line for every change: CI portal, eval gate, then the Space's turret" },
  ],
  caption: `The changes and numbers are AI 430 Module 2's CI/CD/CT simulator (its numbers are made up): v1 serves at MAE 11.8 and p95 45 ms; the gate passes a candidate only if its MAE beats production's by more than 0.1, and, once the latency condition is on, only if p95 is 80 ms or less. A broken feature function fails CI in 41 s; the bigger model (MAE 10.9, p95 140 ms) ships through an MAE-only gate and is blocked once latency is checked; the drift retrain (MAE 11.6) is compared with v2, not v1, and blocked. Rolling v3 back to v2 is the lecture's one-step rollback (move the champion alias back and redeploy), added to the run here. The machine is illustrative.`,
  body: `<div class="iso-stage" tabindex="0" role="slider" aria-label="Release line. Arrow keys send the next change down the line; End shows the last step; hover or tap a station to read about it." aria-valuemin="0" aria-valuemax="6" aria-valuenow="0" aria-valuetext="ready">${preFilled}${calloutLayer(W, H)}</div>
<div class="pc-controls"><button type="button" class="pc-btn" data-prev aria-label="Back one step" disabled>←</button><button type="button" class="pc-btn pc-next" data-next><span>Run</span> →</button><button type="button" class="pc-btn" data-end aria-keyshortcuts="End">Show all</button><span class="pc-right"></span>${LABELS_BUTTON}${EXPAND_BUTTON}<span class="pc-live" aria-live="polite" data-live></span></div>`,
});

const html = embedHtml({
  slug: "release-gate",
  plate: plateBody,
  parts: partsHtml(PARTS, { tip: "Point at a station, or focus it, to find it in the figure. Click or press Enter to run the change that shows it." }),
  css: CALLOUT_CSS,
  task: "Step to change 3 and read the Space's p95 after v3 ships. Then step to 5: what did the one new gate condition change? At 6, why is a retrain with a better MAE than v1 still blocked?",
  live,
});
page("release-gate", html, {
  title: "Anatomy of a release gate",
  lede: "An assembly line for model releases: every change rides past CI, an eval gate that compares it with what's deployed, and a serving turret you can turn back one notch, while a CT loop sends new data round to retrain.",
  credit: `From AI 430 Module 2, CI/CD/CT for Models &amp; Agents (City University of Seattle, CC BY 4.0). The changes and numbers are the module's CI/CD/CT Pipeline Simulator.`,
});
