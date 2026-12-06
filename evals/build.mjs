// Anatomy of evals. Writes evals/index.html and evals/thumb.svg (--dark: evals/dark.html).
//
// A test rig. A magazine at the back left holds the golden set: one card per test case, a question
// with its reference answer. A pusher feeds them from the bottom, one by one, onto a raised
// conveyor and through the system under test (a model box with a prompt cartridge plugged into its
// top). Each card comes out carrying an answer tag and stops under the grading gantry, where a
// carriage holds three grader heads: exact match, a rule (regex) check and an LLM judge with a
// rubric. The selected head drops onto the card; the diverter blade sends a pass on to the PASS
// tray and turns a fail onto the side lane into the FAIL tray. A peg board records every grader's
// verdict per card, plus a v1 → v2 row that flags regressions, and a dial reads the pass rate
// against the 80% ship line, with a band for how far that rate could be from the truth on this
// many cards. SHIP lights only when the rate clears the line and nothing regressed.
//
// Everything is a toy and says so (see model.mjs): twelve made-up Northwind support questions,
// hand-written outputs and scripted judge scores. The exact and rule graders are real code.
import { k, EXPAND_BUTTON, embedHtml, partsHtml, page } from "../tools/embed.mjs";
import { CARDS, TABLE, RUBRIC, SHIP, TINY, ruleText } from "./model.mjs";
import { calloutLayer, CALLOUT_CSS, CALLOUT_JS, LABELS_BUTTON } from "../tools/callouts.mjs";

const N = CARDS.length;

// ---------- world ----------
const W = 640, H = 430;
const PLATE = { x: -158, y: -96, w: 290, d: 154, r: 10 };
const PLATE_H = 9, FOOT_H = 5;
const box = (cx, cy, w, d, r = 0.8) => ({ x: cx - w / 2, y: cy - d / 2, w, d, r });
// the conveyor: a raised bed on legs; cards ride on its top at LZ
const LY = -60, LZ = 10, BED_H = 4, LIP_H = 1.4, LIP = 1.6;
const LANE = { x: -114, y: LY - 8, w: 176, d: 16, r: 0.6 };
const JX = 14; // the junction where fails turn off
const SIDE = { x: JX - 13, y: LY + 8, w: 26, d: 31, r: 0.6 }; // the fail lane, toward the front
const CARD = { w: 20, d: 10, h: 0.6 };
// the magazine (golden set), back left
const MAG = { x: -144, y: LY - 10, w: 30, d: 20, r: 1.2 };
const MAG_X = -127, STACK = 1.05;
const MPOST = [[-139.4, LY - 7.4], [-114.6, LY - 7.4], [-139.4, LY + 7.4], [-114.6, LY + 7.4]];
const MPOST_H = 15;
const PUSH = { x: -153, y: LY - 6, w: 9, d: 12, r: 1 };
// the system under test, straddling the lane
const SUT = { x: -100, y: LY - 18, w: 38, d: 36, r: 2.4 };
const SUT_H = 30;
const CART = { x: -94, y: LY - 13, w: 22, d: 10, r: 1 }, CART_H = 6;
// grading gantry
const GX = -30;
const GPOST_Y = [LY - 28, LY + 28];
const BEAM = { x: GX - 3.5, y: LY - 31, w: 7, d: 62, r: 0.8 }, BEAM_Z = 44, BEAM_HT = 5;
const CARRIAGE_Z = 36, CARRIAGE_H = 8, HEAD_GAP = 10;
const FOOT_Z = 17, DROP = FOOT_Z - (LZ + CARD.h) - 0.2;
// diverter at the junction
const PIVOT = [JX - 13, LY - 8 + LIP];
const BLADE = { len: 34, t: 1.2, h: 3.2, deflect: (22 * Math.PI) / 180 };
// trays
const PASS_TRAY = { x: 63, y: LY - 12, w: 28, d: 24, r: 1.2 };
const FAIL_TRAY = { x: JX - 14, y: -21, w: 28, d: 22, r: 1.2 };
const TRAY_H = 4, TRAY_FLOOR = 1, TRAY_STEP = 0.7;
const PASS_AT = [77, LY], FAIL_AT = [JX, -10];
// console with the dial and the ship lamps, front right
const CONSOLE = { x: 32, y: 6, w: 92, d: 44, r: 3 }, CONSOLE_H = 8;
const DIAL = { x: 56, y: 28, r: 18 };
const DIAL_Z = CONSOLE_H + 1.6;
const LAMPS = [{ y: 15, text: "RATE ≥ 80%" }, { y: 27, text: "NONE REGRESSED" }, { y: 39, text: "SHIP" }];
const LAMP_X = 86;
// peg board, front left
const BOARD = { x: -150, y: -34, w: 106, d: 52, r: 1.6 }, BOARD_H = 2;
const COL_X = (i) => -120 + i * 6.2;
const ROWS = [{ y: -19, label: "EXACT" }, { y: -12, label: "RULE" }, { y: -5, label: "JUDGE" }];
const DELTA_Y = 5;

const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), [BEAM.x, BEAM.y, BEAM_Z + BEAM_HT + 2], [BEAM.x + BEAM.w, BEAM.y + BEAM.d, BEAM_Z + BEAM_HT + 2], [CART.x, CART.y, SUT_H + CART_H + 8]],
  W, H, { pad: 14 },
);

const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const Dt = (points, style) => k.dotsSvg(points, style);
const depth = (x, y, z = 0) => k.depthOf([x, y, z], P);
const byDepth = (points) => [...points].sort((a, b) => depth(...a) - depth(...b));
const screws = (list, z, size = 0.45) => Dt(list.map(([x, y]) => at([x, y, z])), { size });
const topText = (x, y, z, text, size, tone = "mid", anchor = "start", extra = "") => k.faceTextSvg(k.topMatrix([x, y], z, P, "x"), text, { size, tone, anchor }).replace("<text", `<text${extra}`);
const frontText = (x, y, z, text, size, tone = "mid", anchor = "start", extra = "") => k.faceTextSvg(k.sideMatrix([x, y], z, P, "left"), text, { size, tone, anchor }).replace("<text", `<text${extra}`);
const rightText = (x, y, z, text, size, tone = "mid", anchor = "start") => k.faceTextSvg(k.sideMatrix([x, y], z, P, "right"), text, { size, tone, anchor });
const ruleLine = (a, b, z) => L(k.lineOnTop(a, b, z, P), { tone: "faint", free: true });

// ---------- plate ----------
function plate() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
  for (const [x, y] of byDepth(k.corners(PLATE, 22))) {
    out.push(S(k.cylinder(x, y, 8, -PLATE_H - FOOT_H, 1.6, P, 28), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 6, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, P, 28), { tone: "mid" }));
  }
  out.push(S(k.slabOf(PLATE, -PLATE_H, PLATE_H, P, 8, 1.4), { tone: "mid", inner: L(k.sideSeam(PLATE, -PLATE_H + 3, P, 8), { tone: "faint" }) }));
  out.push(L(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: "lo" }));
  const corners = k.corners(PLATE, 11);
  out.push(L(corners.map(([x, y]) => k.ring(x, y, 2.3, 0, P, 16)).join(""), { tone: "lo" }));
  out.push(Dt(corners.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
  // engraved beside the trays
  out.push(topText(PASS_TRAY.x + 1, PASS_TRAY.y + PASS_TRAY.d + 5, 0, "PASS", 3, "mid"));
  out.push(topText(FAIL_TRAY.x + FAIL_TRAY.w + 2.6, FAIL_TRAY.y + 6, 0, "FAIL", 3, "mid"));
  // label plate, front middle
  const label = { x: -32, y: 30, w: 56, d: 16, r: 1.2 };
  out.push(S(k.slabOf(label, 0, 0.8, P, 3), { tone: "mid", crease: "none" }));
  out.push(L(k.planOutline(k.insetPlan(label, 1.6), 0.8, P, 3), { tone: "faint" }));
  out.push(topText(label.x + 5, label.y + 6.6, 0.8, "EVAL RIG · AI 410", 3, "mid"));
  out.push(topText(label.x + 5, label.y + 11.6, 0.8, "toy data · illustrative", 2.2, "lo"));
  out.push(ruleLine([label.x + 33, label.y + 10.8], [label.x + 51, label.y + 10.8], 0.8));
  out.push(screws([[label.x + 2.6, label.y + 2.6], [label.x + label.w - 2.6, label.y + label.d - 2.6]], 0.8, 0.4));
  return out.join("");
}

// ---------- conveyor ----------
const leg = (cx, cy) => S(k.slabOf(box(cx, cy, 5, 5, 0.6), 0, LZ - BED_H, P, 2), { tone: "lo" }) + S(k.slabOf(box(cx, cy, 8, 8, 1), 0, 0.8, P, 2), { tone: "lo" });
const lip = (plan) => S(k.slabOf({ ...plan, r: 0.3 }, LZ, LIP_H, P, 1), { tone: "mid" });
function rollers(along, from, to, a, b, step = 5) {
  const d = [];
  for (let t = from; t <= to + 0.01; t += step) d.push(along === "x" ? k.lineOnTop([t, a], [t, b], LZ, P) : k.lineOnTop([a, t], [b, t], LZ, P));
  return L(d.join(""), { tone: "faint" });
}
function mainLane() {
  const out = [];
  for (const [x, y] of byDepth([[-56, LY + 5], [-8, LY + 5], [44, LY + 5], [-56, LY - 5], [-8, LY - 5], [44, LY - 5]])) out.push(leg(x, y));
  out.push(S(k.slabOf(LANE, LZ - BED_H, BED_H, P, 2), { tone: "mid", inner: L(k.sideSeam(LANE, LZ - 1.4, P, 2), { tone: "faint" }) }));
  const a = LANE.y + LIP, b = LANE.y + LANE.d - LIP;
  out.push(rollers("x", -55, -2, a, b), rollers("x", SIDE.x + SIDE.w + 4, 59, a, b));
  // the junction plate: a turntable ring, so the card turns off without turning round
  out.push(L(k.ring(JX, LY, 5.5, LZ, P, 28), { tone: "faint" }) + L(k.ring(JX, LY, 1.6, LZ, P, 14), { tone: "lo" }) + Dt([at([JX, LY, LZ])], { size: 0.4 }));
  out.push(lip({ x: LANE.x, y: LANE.y, w: LANE.w, d: LIP }));
  out.push(lip({ x: LANE.x, y: b, w: SIDE.x - LANE.x, d: LIP }));
  out.push(lip({ x: SIDE.x + SIDE.w, y: b, w: LANE.x + LANE.w - SIDE.x - SIDE.w, d: LIP }));
  out.push(screws([[-4, LY], [58, LY - 4]], LZ, 0.35));
  return out.join("");
}
function sideLane() {
  const out = [leg(JX, SIDE.y + SIDE.d - 5)];
  out.push(S(k.slabOf(SIDE, LZ - BED_H, BED_H, P, 2), { tone: "mid", inner: L(k.sideSeam(SIDE, LZ - 1.4, P, 2), { tone: "faint" }) }));
  out.push(rollers("y", SIDE.y + 3, SIDE.y + SIDE.d - 3, SIDE.x + LIP, SIDE.x + SIDE.w - LIP));
  out.push(lip({ x: SIDE.x, y: SIDE.y, w: LIP, d: SIDE.d }));
  out.push(lip({ x: SIDE.x + SIDE.w - LIP, y: SIDE.y, w: LIP, d: SIDE.d }));
  return out.join("");
}

// ---------- the golden set: magazine and feeder ----------
const postAt = ([x, y]) => S(k.cylinder(x, y, 1.1, LZ, MPOST_H, P, 14), { tone: "mid" }) + S(k.cylinder(x, y, 1.7, LZ + MPOST_H, 1, P, 16), { tone: "mid" });
function magazineBack() {
  const out = [S(k.slabOf(PUSH, 0, LZ + 3, P, 2, 0.4), { tone: "mid", inner: L(k.sideSeam(PUSH, 3, P, 2), { tone: "faint" }) })];
  out.push(S(k.slabOf(MAG, 0, LZ, P, 3, 0.6), { tone: "mid", inner: L(k.sideSeam(MAG, 2.4, P, 3), { tone: "faint" }) }));
  out.push(frontText(MAG.x + 3, MAG.y + MAG.d, 6.6, "GOLDEN SET", 2.3, "mid"));
  out.push(frontText(MAG.x + 3, MAG.y + MAG.d, 3.6, "input + expected", 1.8, "lo"));
  out.push(screws([[MAG.x + 2, MAG.y + 2], [MAG.x + 2, MAG.y + MAG.d - 2]], LZ, 0.4));
  out.push(postAt(MPOST[0]), postAt(MPOST[1]));
  return out.join("");
}
// the pusher ram, live: slides +x to push the bottom card out
const ramSvg = () => S(k.slabOf({ x: PUSH.x + PUSH.w - 1, y: LY - 4, w: 6, d: 8, r: 0.4 }, LZ + 0.1, 0.5, P, 1), { tone: "hi", crease: "none" }) +
  S(k.cylinder(PUSH.x + PUSH.w - 1, LY, 0.9, LZ + 0.2, 0.4, P, 10), { tone: "mid" });
function stack() {
  const out = [];
  for (let j = 0; j < N; j++) out.push(`<g data-stack="${j}">${S(k.slabOf(box(MAG_X, LY, CARD.w, CARD.d, 0.5), LZ + j * STACK, CARD.h, P, 1), { tone: "hi", crease: "none" })}</g>`);
  return out.join("");
}
function magazineFront() {
  const out = [postAt(MPOST[2]), postAt(MPOST[3])];
  // two tie bars across the tops of the posts
  for (const y of [LY - 7.4, LY + 7.4]) out.push(S(k.slabOf({ x: -140.6, y: y - 1.2, w: 27.2, d: 2.4, r: 0.6 }, LZ + MPOST_H + 1, 1.2, P, 2), { tone: "mid" }));
  out.push(screws([[-139.4, LY - 7.4], [-114.6, LY - 7.4], [-139.4, LY + 7.4], [-114.6, LY + 7.4]], LZ + MPOST_H + 2.2, 0.4));
  return out.join("");
}

// ---------- system under test ----------
function sut() {
  const out = [S(k.slabOf(SUT, 0, SUT_H, P, 5, 0.8), { tone: "mid", inner: L(k.sideSeam(SUT, SUT_H - 4, P, 5) + k.sideSeam(SUT, 4, P, 5), { tone: "faint" }) })];
  // the exit slot on the right face, at belt height
  const rx = SUT.x + SUT.w;
  out.push(L(k.pathOf([[rx, LY - 6.5, LZ - 0.6], [rx, LY + 6.5, LZ - 0.6], [rx, LY + 6.5, LZ + 2.4], [rx, LY - 6.5, LZ + 2.4]].map(at), true), { tone: "hi" }));
  out.push(rightText(rx, SUT.y + 15, 14, "OUT", 2, "lo"));
  // vents on the right face
  out.push(L([0, 1, 2, 3].map((j) => k.pathOf([[rx, SUT.y + 20 + j * 3.4, 15], [rx, SUT.y + 20 + j * 3.4, 23], [rx, SUT.y + 21.6 + j * 3.4, 23], [rx, SUT.y + 21.6 + j * 3.4, 15]].map(at), true)).join(""), { tone: "lo" }));
  const fy = SUT.y + SUT.d;
  out.push(frontText(SUT.x + 3.4, fy, 20.6, "SYSTEM", 3, "hi"));
  out.push(frontText(SUT.x + 3.4, fy, 16.6, "UNDER TEST", 3, "hi"));
  out.push(frontText(SUT.x + 3.4, fy, 12.2, "model + prompt", 2, "lo"));
  // the cartridge bay on top
  out.push(L(k.planOutline(k.insetPlan(CART, -1.2), SUT_H, P, 2), { tone: "lo" }));
  out.push(topText(SUT.x + 5, SUT.y + 31, SUT_H, "MODEL", 2.6, "mid"));
  out.push(ruleLine([SUT.x + 16, SUT.y + 30.4], [SUT.x + 33, SUT.y + 30.4], SUT_H));
  out.push(screws(k.corners(SUT, 3), SUT_H, 0.45));
  return out.join("");
}
// the busy lamp, lit while a card is inside
const busyLamp = () => L(k.ring(SUT.x + 31, SUT.y + 24, 2.6, SUT_H, P, 18), { tone: "lo" }) + `<g data-busy>${S(k.cylinder(SUT.x + 31, SUT.y + 24, 1.7, SUT_H, 1.1, P, 18), { tone: "mid" })}</g>`;
// the prompt cartridge, lifted and swapped when the version changes
function cartridge() {
  const out = [S(k.slabOf(CART, SUT_H, CART_H, P, 2, 0.5), { tone: "hi", inner: L(k.sideSeam(CART, SUT_H + 2, P, 2), { tone: "faint" }) })];
  out.push(topText(CART.x + 3, CART.y + 6.4, SUT_H + CART_H, "PROMPT", 2.4, "mid"));
  out.push(topText(CART.x + CART.w - 2.6, CART.y + 7, SUT_H + CART_H, "v1", 4, "hi", "end", " data-version"));
  // grip ribs on the right face
  const rx = CART.x + CART.w;
  out.push(L([0, 1, 2].map((j) => k.segment([rx, CART.y + 3 + j * 2, SUT_H + 1.2], [rx, CART.y + 3 + j * 2, SUT_H + CART_H - 1.2], P)).join(""), { tone: "lo" }));
  out.push(frontText(CART.x + 2, CART.y + CART.d, SUT_H + 1.6, "system prompt", 1.6, "lo"));
  return out.join("");
}

// ---------- grading gantry ----------
const gpost = (y) => S(k.slabOf(box(GX, y, 9, 9, 1), 0, 1.2, P, 2), { tone: "lo" }) + S(k.slabOf(box(GX, y, 6, 6, 0.8), 1.2, BEAM_Z - 1.2, P, 2, 0.4), { tone: "mid", inner: L(k.sideSeam(box(GX, y, 6, 6, 0.8), BEAM_Z - 4, P, 2), { tone: "faint" }) });
// one head, built around its own centre (GX, 0) and moved along y by the carriage
const HEADS = [
  { id: "exact", label: "EXACT", mark: "==" },
  { id: "rule", label: "RULE", mark: "/re/" },
  { id: "judge", label: "JUDGE", mark: "LLM" },
];
function headSvg(i) {
  const out = [];
  const body = box(GX, 0, 7, 6, 0.8);
  if (i === 2) {
    // the judge: a taller round body with a lamp, it reads the rubric
    out.push(S(k.cylinder(GX, 0, 3.6, FOOT_Z, 2, P, 22), { tone: "hi" }));
    out.push(S(k.cylinder(GX, 0, 3.2, FOOT_Z + 2, 5, P, 22, 0.4), { tone: "mid", inner: L(k.sideArc(GX, 0, 3.2, FOOT_Z + 4.6, P, 22), { tone: "faint" }) }));
    out.push(L(k.ring(GX + 1.5, 1.2, 1.3, FOOT_Z + 7, P, 14), { tone: "lo" }));
    out.push(`<g data-judge-lamp>${S(k.cylinder(GX + 1.5, 1.2, 0.8, FOOT_Z + 7, 0.6, P, 14), { tone: "mid" })}</g>`);
  } else {
    out.push(S(k.slabOf(body, FOOT_Z + 2, 5, P, 2, 0.4), { tone: "mid", inner: L(k.sideSeam(body, FOOT_Z + 4.6, P, 2), { tone: "faint" }) }));
    if (i === 0) out.push(S(k.slabOf(box(GX, 0, 8, 6.4, 0.4), FOOT_Z, 2, P, 1), { tone: "hi" }));
    else for (const dx of [-2.8, 0, 2.8]) out.push(S(k.slabOf(box(GX + dx, 0, 1.4, 6, 0.3), FOOT_Z, 2, P, 1), { tone: "hi" }));
    out.push(screws([[GX - 2.4, -1.8], [GX + 2.4, 1.8]], FOOT_Z + 7, 0.35));
  }
  out.push(frontText(GX - 3.2, 3.2, FOOT_Z + 3, HEADS[i].label, 1.5, "hi"));
  return `<g data-drop>${out.join("")}</g><g data-rod>${rodSvg(0)}</g>`;
}
// the plunger rod from the head's body up into the carriage, rebuilt as the head drops
const ROD_Z = FOOT_Z + 7;
const rodSvg = (down) => S(k.cylinder(GX, 0, 0.9, ROD_Z - down, CARRIAGE_Z - ROD_Z + down, P, 12), { tone: "mid" });
function carriageSvg() {
  const plan = box(GX, 0, 11, 28, 1);
  const out = [S(k.slabOf(plan, CARRIAGE_Z, CARRIAGE_H, P, 2, 0.5), { tone: "mid", inner: L(k.sideSeam(plan, CARRIAGE_Z + 2, P, 2), { tone: "faint" }) })];
  // the selector window on the right face, with the three positions
  out.push(rightText(GX + 5.5, 12, CARRIAGE_Z + 3, "GRADER", 1.8, "lo"));
  out.push(screws([[GX - 3.6, -12], [GX - 3.6, 12]], CARRIAGE_Z + CARRIAGE_H, 0.4));
  return out.join("");
}
function beamSvg() {
  const out = [S(k.slabOf(BEAM, BEAM_Z, BEAM_HT, P, 2, 0.5), { tone: "mid", inner: L(k.sideSeam(BEAM, BEAM_Z + 1.6, P, 2), { tone: "faint" }) })];
  // a ruler on the beam's top: the carriage's three stops
  const t = k.topTicks(LY - 24, LY + 24, 2, 5, GX - 2.4, BEAM_Z + BEAM_HT, [0.9, 1.8], P, "y");
  out.push(L(k.lineOnTop([GX - 2.4, LY - 24], [GX - 2.4, LY + 24], BEAM_Z + BEAM_HT, P), { tone: "lo" }));
  out.push(L(t.minor, { tone: "faint" }), L(t.major, { tone: "lo" }));
  out.push(screws([[GX + 1.5, BEAM.y + 2.4], [GX + 1.5, BEAM.y + BEAM.d - 2.4]], BEAM_Z + BEAM_HT, 0.45));
  out.push(rightText(GX + 3.5, BEAM.y + BEAM.d - 4, BEAM_Z + 1.4, "GRADING STATION", 2, "mid"));
  return out.join("");
}

// ---------- diverter ----------
function bladeRing(angle) {
  const [px, py] = PIVOT, c = Math.cos(angle), s = Math.sin(angle), t = BLADE.t, n = [-s, c];
  const a = [px - n[0] * t / 2, py - n[1] * t / 2], b = [a[0] + c * BLADE.len, a[1] + s * BLADE.len];
  return [a, b, [b[0] + n[0] * t, b[1] + n[1] * t], [a[0] + n[0] * t, a[1] + n[1] * t]];
}
const bladeSvg = (angle) => S(k.extrude(bladeRing(angle), LZ, BLADE.h, P), { tone: "hi" });
const pivotSvg = () => S(k.cylinder(PIVOT[0], PIVOT[1], 2, LZ, BLADE.h + 1.6, P, 18), { tone: "mid" }) + Dt([at([PIVOT[0], PIVOT[1], LZ + BLADE.h + 1.6])], { size: 0.45 });

// ---------- trays ----------
function trayBack(T, name) {
  const out = [S(k.slabOf(T, 0, TRAY_FLOOR, P, 3), { tone: "lo" })];
  out.push(S(k.slabOf({ x: T.x, y: T.y, w: T.w, d: LIP, r: 0.4 }, TRAY_FLOOR, TRAY_H - TRAY_FLOOR, P, 1), { tone: "mid" }));
  out.push(S(k.slabOf({ x: T.x, y: T.y + LIP, w: LIP, d: T.d - LIP, r: 0.4 }, TRAY_FLOOR, TRAY_H - TRAY_FLOOR, P, 1), { tone: "mid" }));
  const [cx, cy] = name === "pass" ? PASS_AT : FAIL_AT;
  for (let j = 0; j < N; j++) out.push(`<g data-${name}="${j}" style="opacity:0">${S(k.slabOf(box(cx, cy, CARD.w, CARD.d, 0.5), TRAY_FLOOR + j * TRAY_STEP, CARD.h, P, 1), { tone: name === "pass" ? "hi" : "mid", crease: "none" })}</g>`);
  return out.join("");
}
function trayFront(T) {
  const out = [];
  out.push(S(k.slabOf({ x: T.x + T.w - LIP, y: T.y + LIP, w: LIP, d: T.d - LIP, r: 0.4 }, TRAY_FLOOR, TRAY_H - TRAY_FLOOR, P, 1), { tone: "mid" }));
  out.push(S(k.slabOf({ x: T.x + LIP, y: T.y + T.d - LIP, w: T.w - LIP, d: LIP, r: 0.4 }, TRAY_FLOOR, TRAY_H - TRAY_FLOOR, P, 1), { tone: "mid" }));
  out.push(screws([[T.x + T.w - 0.8, T.y + 3], [T.x + 3, T.y + T.d - 0.8]], TRAY_H, 0.35));
  return out.join("");
}

// ---------- the card ----------
function cardSvg(i) {
  const plan = box(0, LY, CARD.w, CARD.d, 0.5), top = LZ + CARD.h;
  const tag = { x: -1, y: LY + 0.6, w: 9.4, d: 3.6, r: 0.3 };
  return S(k.slabOf(plan, LZ, CARD.h, P, 1), { tone: "hi", crease: "none" }) +
    topText(-8.4, LY - 1.4, top, "#" + String(i + 1).padStart(2, "0"), 2.2, "hi") +
    ruleLine([-1, LY - 2.4], [8, LY - 2.4], top) +
    `<g data-tag>${S(k.slabOf(tag, top, 0.3, P, 1), { tone: "mid", crease: "none" })}${ruleLine([0, LY + 2.4], [7.2, LY + 2.4], top + 0.3)}</g>`;
}

// ---------- peg board ----------
function board() {
  const out = [S(k.slabOf(BOARD, 0, BOARD_H, P, 3, 0.6), { tone: "mid", inner: L(k.sideSeam(BOARD, 0.8, P, 3), { tone: "faint" }) })];
  const z = BOARD_H;
  out.push(topText(BOARD.x + 4, BOARD.y + 6.4, z, "PER CARD", 2.4, "mid"));
  for (let i = 0; i < N; i++) out.push(topText(COL_X(i), -25.6, z, String(i + 1), 2, "lo", "middle", ` data-colnum="${i}"`));
  ROWS.forEach(({ y, label }, r) => {
    out.push(topText(BOARD.x + 4, y + 1, z, label, 2.2, "lo", "start", ` data-rowlabel="${r}"`));
    for (let i = 0; i < N; i++) out.push(L(k.ring(COL_X(i), y, 1.8, z, P, 14), { tone: "lo" }));
  });
  // a groove between the graders' rows and the v1 → v2 row
  out.push(L(k.lineOnTop([BOARD.x, -0.6], [BOARD.x + BOARD.w, -0.6], z, P), { tone: "faint" }));
  out.push(topText(BOARD.x + 4, DELTA_Y + 1, z, "v1 → v2", 2.2, "lo"));
  for (let i = 0; i < N; i++) out.push(L(k.ring(COL_X(i), DELTA_Y, 1.4, z, P, 12), { tone: "faint" }));
  out.push(topText(BOARD.x + 4, 13.6, z, "● pass  ○ fail  ▲ regressed  · fixed", 1.9, "lo"));
  out.push(screws(k.corners(BOARD, 2.4), z, 0.45));
  return out.join("");
}
// pegs: one per grader per card, plus the flags in the v1 → v2 row; painted back to front
function pegs() {
  const out = [];
  ROWS.forEach(({ y }, r) => {
    for (let i = 0; i < N; i++) out.push(`<g data-peg="${r}-${i}" style="opacity:0">${S(k.cylinder(COL_X(i), y, 1.4, BOARD_H, 1.6, P, 14), { tone: "mid" })}</g>`);
  });
  for (let i = 0; i < N; i++) {
    out.push(`<g data-flag="${i}" style="opacity:0">${S(k.cylinder(COL_X(i), DELTA_Y, 1, BOARD_H, 4.2, P, 12), { tone: "hi" })}</g>`);
    out.push(`<g data-fixed="${i}" style="opacity:0">${S(k.cylinder(COL_X(i), DELTA_Y, 0.9, BOARD_H, 0.8, P, 12), { tone: "mid" })}</g>`);
  }
  return out.join("");
}

// ---------- console: dial and lamps ----------
const TH0 = Math.PI, SPAN = 1.5 * Math.PI; // 0% points to +y, 50% straight back, 100% to +x
const dirOf = (p) => { const a = TH0 + SPAN * p; return [Math.sin(a), -Math.cos(a)]; };
const onDial = (p, r) => { const [sx, sy] = dirOf(p); return [DIAL.x + sx * r, DIAL.y + sy * r]; };
function consoleSvg() {
  const out = [S(k.slabOf(CONSOLE, 0, CONSOLE_H, P, 5, 0.8), { tone: "mid", inner: L(k.sideSeam(CONSOLE, 2.6, P, 5), { tone: "faint" }) })];
  out.push(frontText(CONSOLE.x + 4, CONSOLE.y + CONSOLE.d, 3.6, "PASS RATE · 95% RANGE", 2, "lo"));
  // bezel and face
  out.push(S(k.cylinder(DIAL.x, DIAL.y, DIAL.r + 2, CONSOLE_H, 1.6, P, 64, 0.5), { tone: "mid" }));
  out.push(L(k.ring(DIAL.x, DIAL.y, DIAL.r, DIAL_Z, P, 64), { tone: "lo" }));
  // the scale: an arc, with ticks hanging inward from it every 2%, majors every 10%
  const R = DIAL.r - 2, arc = [];
  for (let s = 0; s <= 60; s++) arc.push(at([...onDial(s / 60, R), DIAL_Z]));
  const minor = [], major = [];
  for (let s = 0; s <= 50; s++) {
    const big = s % 5 === 0, p = s / 50;
    (big ? major : minor).push(k.lineOnTop(onDial(p, R), onDial(p, R - (big ? 2.6 : 1.3)), DIAL_Z, P));
  }
  out.push(L(minor.join(""), { tone: "lo" }), L(major.join(""), { tone: "mid" }), L(k.pathOf(arc), { tone: "mid" }));
  for (const [p, t] of [[0, "0"], [0.5, "50"], [1, "100"]]) out.push(topText(...onDial(p, R - 5.4), DIAL_Z, t, 2.2, "lo", "middle"));
  // the ship line: a raised tick at 80% that crosses the arc
  out.push(L(k.lineOnTop(onDial(SHIP, R - 5), onDial(SHIP, DIAL.r), DIAL_Z, P), { tone: "hi" }) + Dt([at([...onDial(SHIP, R - 5), DIAL_Z])], { size: 0.5 }));
  out.push(topText(...onDial(SHIP + 0.06, R - 7.6), DIAL_Z, "SHIP", 1.9, "hi", "middle"));
  // the lamps
  LAMPS.forEach(({ y, text }, i) => {
    out.push(L(k.ring(LAMP_X, y, 3.2, CONSOLE_H, P, 20), { tone: "lo" }));
    out.push(`<g data-lamp="${i}">${S(k.cylinder(LAMP_X, y, 2.2, CONSOLE_H, 1.2, P, 20), { tone: "mid" })}</g>`);
    out.push(topText(LAMP_X + 5, y + 1, CONSOLE_H, text, i === 2 ? 2.8 : 2.1, i === 2 ? "hi" : "lo"));
  });
  out.push(L(k.lineOnTop([LAMP_X - 5, 33], [CONSOLE.x + CONSOLE.w - 3, 33], CONSOLE_H, P), { tone: "faint" }) + screws([[LAMP_X - 5, 33], [CONSOLE.x + CONSOLE.w - 3, 33]], CONSOLE_H, 0.35));
  out.push(screws(k.corners(CONSOLE, 3), CONSOLE_H, 0.45));
  return out.join("");
}
// the needle, rebuilt live; also the hub
function needleRing(p) {
  const [sx, sy] = dirOf(p), nx = -sy, ny = sx, len = DIAL.r - 3.4, tail = 3.4, w = 0.8;
  const tip = [DIAL.x + sx * len, DIAL.y + sy * len], back = [DIAL.x - sx * tail, DIAL.y - sy * tail];
  return [[back[0] + nx * w, back[1] + ny * w], tip, [back[0] - nx * w, back[1] - ny * w]];
}
const needleSvg = (p) => S(k.extrude(needleRing(p), DIAL_Z, 0.5, P), { tone: "hi", lit: true });
const hubSvg = () => S(k.cylinder(DIAL.x, DIAL.y, 1.8, DIAL_Z + 0.5, 1, P, 18), { tone: "mid" }) + Dt([at([DIAL.x, DIAL.y, DIAL_Z + 1.5])], { size: 0.45 });

// ---------- assemble ----------
const part = (id, svg) => `<g data-part="${id}">${svg}</g>`;
const FIGURE_LABEL = `An eval rig on a bench. A magazine at the back left holds the golden set, one card per test case. A pusher feeds the cards one at a time along a conveyor through a box labelled system under test, which has a prompt cartridge marked v1 or v2 plugged into its top. Each card comes out with an answer tag and stops under a grading gantry whose carriage holds three heads: exact match, a rule check and an LLM judge. The selected head drops onto the card; a diverter sends passes on to a PASS tray and turns fails onto a side lane into a FAIL tray. A peg board at the front left records every grader's verdict on every card, and flags cards that passed on v1 and fail on v2. A dial at the front right reads the pass rate against an 80 percent ship line, with a band showing how uncertain that rate is on this many cards. A SHIP lamp lights only when the rate clears the line and nothing regressed.`;

const BODY = [
  plate(),
  part("board", board() + pegs()),
  part("set", magazineBack() + `<g data-ram>${ramSvg()}</g>`),
  `<g data-slot="feed"></g>`,
  part("set", stack() + magazineFront()),
  mainLane(),
  `<g data-slot="in"></g>`,
  part("sut", sut() + busyLamp() + `<g data-cart>${cartridge()}</g>`),
  part("grader", gpost(GPOST_Y[0])),
  `<g data-heads="back"></g>`,
  part("diverter", pivotSvg() + `<g data-blade>${bladeSvg(0)}</g>`),
  `<g data-slot="out"></g>`,
  `<g data-heads="front"></g>`,
  part("grader", `<g data-carriage>${carriageSvg()}</g>` + beamSvg() + gpost(GPOST_Y[1])),
  part("trays", trayBack(PASS_TRAY, "pass")),
  `<g data-slot="pass"></g>`,
  part("trays", trayFront(PASS_TRAY)),
  part("diverter", sideLane()),
  part("trays", trayBack(FAIL_TRAY, "fail")),
  `<g data-slot="side"></g>`,
  part("trays", trayFront(FAIL_TRAY)),
  part("dial", consoleSvg() + `<g data-needle>${needleSvg(0)}</g>` + hubSvg() + `<path class="ev-band" data-band d=""/>`),
].join("");
// heads and cards are placed by the live script into their slots; build them here
const HEAD_SVG = HEADS.map((h, i) => `<g data-part="grader"><g data-head="${i}">${headSvg(i)}</g></g>`);
const CARD_SVG = CARDS.map((_, i) => `<g data-card="${i}" style="opacity:0">${cardSvg(i)}</g>`);
const svg = k.figureSvg({ width: W, height: H, label: FIGURE_LABEL, body: [BODY] })
  .replace(`<g data-heads="back"></g>`, `<g data-heads="back">${HEAD_SVG[0]}</g>`)
  .replace(`<g data-heads="front"></g>`, `<g data-heads="front">${HEAD_SVG[1]}${HEAD_SVG[2]}</g>`);

// ---------- parts ----------
const PARTS = [
  { id: "set", title: "Golden set", fact: "test set · inputs with the answers you expect", text: "The test cases: real questions your users ask, each with a reference answer or a rule for what counts as right. Switch to 4 cards and the rate looks perfect; 12 cards tell a different story. A real set has hundreds, including the hard and the rude ones." },
  { id: "sut", title: "System under test", fact: "system under test · model + prompt, run on every card", text: "The feature you want to ship: a model and a prompt (here, v1 in production and a candidate v2). It answers every card the same way it would answer a user. Change the prompt or the model and you run the whole set again." },
  { id: "grader", title: "Grading station", fact: "grader · exact match, rule, or LLM judge", text: "Decides pass or fail. Exact match is cheap and strict: a correct answer in other words fails. A rule (regex) checks for key facts but not meaning: it passes a wrong answer that mentions the right number. An LLM judge reads a rubric and copes with wording, but it is itself a model: it can be wrong, and at temperature above 0 it can change its mind." },
  { id: "diverter", title: "Diverter", fact: "verdict · pass → PASS tray, fail → FAIL tray", text: "Each card is sorted by the selected grader's verdict. The FAIL tray is the most useful output of an eval: read those cards before you read the number." },
  { id: "trays", title: "Pass and fail trays", fact: "trays · pass count ÷ cards = pass rate", text: "The pass rate is just the PASS stack over all the cards. It says nothing about which cards failed, or why." },
  { id: "board", title: "Peg board", fact: "per card · every grader, and v1 → v2", text: "One column per card. The top three rows show where the graders disagree on the same answer. The last row compares v2 with v1 under the selected grader: a tall pin is a regression, a card v1 got right that v2 now gets wrong. An average can rise while users who asked those questions get worse answers." },
  { id: "dial", title: "Dial and ship lamps", fact: "pass rate · ship at 80% with no regressions", text: "The needle is the pass rate, the band is its 95% range (Wilson) for this many cards, and the tick is the ship line. On 4 cards a perfect score still leaves the band reaching down to about 50%. SHIP needs the rate over the line and no regressions." },
];

const unit = (vector) => { const o = at([0, 0, 0]); const p = at(vector); return [p[0] - o[0], p[1] - o[1]]; };
const DATA = {
  EX: unit([1, 0, 0]), EY: unit([0, 1, 0]), EZ: unit([0, 0, 1]),
  P, n: N, tiny: TINY, ship: SHIP, table: TABLE,
  cards: CARDS.map((c) => ({ q: c.q, ref: c.ref, v1: c.v1[0], v2: c.v2[0], rule: ruleText(c) })),
  ly: LY, lz: LZ, magX: MAG_X, stack: STACK, sutIn: SUT.x, sutMid: SUT.x + SUT.w / 2, sutOut: SUT.x + SUT.w + CARD.w / 2, gx: GX, jx: JX,
  laneEnd: LANE.x + LANE.w - CARD.w / 2, sideEnd: SIDE.y + SIDE.d - CARD.d / 2 - 1, sideIn: SIDE.y,
  passAt: PASS_AT, failAt: FAIL_AT, passIn: PASS_TRAY.x - 4, trayFloor: TRAY_FLOOR, trayStep: TRAY_STEP,
  headGap: HEAD_GAP, drop: DROP, rodZ: ROD_Z, carriageZ: CARRIAGE_Z, pivot: PIVOT, blade: BLADE, rampPush: 12,
  dial: DIAL, dialZ: DIAL_Z + 0.02, th0: TH0, span: SPAN,
  parts: Object.fromEntries(PARTS.map(({ id, fact }) => [id, fact])),
  W, H,
  // where the readable labels point, in world coordinates (the live ones are worked out per frame)
  callAt: {
    set: [MAG_X - 6, LY - 7.4, LZ + MPOST_H + 2.2],
    prompt: [CART.x + 4, CART.y + CART.d / 2, SUT_H + CART_H],
    card: [GX + 7, LY + 2, LZ + CARD.h],
    head: [GX, LY + 3.2, FOOT_Z + 5],
    board: [BOARD.x + 4, ROWS[0].y - 3, BOARD_H],
    delta: [BOARD.x + 18, DELTA_Y, BOARD_H],
    lamp: [LAMP_X, LAMPS[2].y, CONSOLE_H + 1.2],
    pass: [PASS_AT[0] + 8, PASS_AT[1] + 6, TRAY_H],
    fail: [FAIL_AT[0] - 8, FAIL_AT[1] + 6, TRAY_H],
  },
  colX0: COL_X(0), colStep: COL_X(1) - COL_X(0), deltaY: DELTA_Y, boardZ: BOARD_H,
  qs: CARDS.map((c) => c.q),
};

const live = `
${CALLOUT_JS}
const D = ${JSON.stringify(DATA)};
const stage = ROOT.querySelector(".iso-stage");
const readout = ROOT.querySelector("[data-readout]");
const liveText = ROOT.querySelector("[data-live]");
const statsEl = ROOT.querySelector("[data-stats]");
const items = [...ROOT.querySelectorAll("[data-select]")];
const cardItems = [...ROOT.querySelectorAll("[data-case]")];
const still = matchMedia("(prefers-reduced-motion: reduce)");
const q = (s) => stage.querySelector(s);
const qa = (s) => [...stage.querySelectorAll(s)];
const slots = { feed: q('[data-slot="feed"]'), in: q('[data-slot="in"]'), out: q('[data-slot="out"]'), pass: q('[data-slot="pass"]'), side: q('[data-slot="side"]') };
const headsBack = q('[data-heads="back"]'), headsFront = q('[data-heads="front"]');
const heads = [0, 1, 2].map((i) => q('[data-head="' + i + '"]'));
const headWraps = heads.map((h) => h.parentNode);
const dropEls = heads.map((h) => h.querySelector("[data-drop]")), rodEls = heads.map((h) => h.querySelector("[data-rod]"));
const cardEls = ${JSON.stringify(CARD_SVG)}.map((html) => { const t = document.createElementNS("http://www.w3.org/2000/svg", "g"); t.innerHTML = html; return t.firstChild; });
const tagEls = cardEls.map((c) => c.querySelector("[data-tag]"));
const stackEls = qa("[data-stack]").sort((a, b) => a.dataset.stack - b.dataset.stack);
const passEls = qa("[data-pass]").sort((a, b) => a.dataset.pass - b.dataset.pass);
const failEls = qa("[data-fail]").sort((a, b) => a.dataset.fail - b.dataset.fail);
const pegEls = ROWS3(), flagEls = qa("[data-flag]").sort((a, b) => a.dataset.flag - b.dataset.flag), fixedEls = qa("[data-fixed]").sort((a, b) => a.dataset.fixed - b.dataset.fixed);
function ROWS3() { const m = {}; for (const el of stage.querySelectorAll("[data-peg]")) m[el.dataset.peg] = el; return m; }
const colNums = qa("[data-colnum]").sort((a, b) => a.dataset.colnum - b.dataset.colnum);
const rowLabels = qa("[data-rowlabel]").sort((a, b) => a.dataset.rowlabel - b.dataset.rowlabel);
const lampEls = qa("[data-lamp]").sort((a, b) => a.dataset.lamp - b.dataset.lamp);
const busyEl = q("[data-busy]"), ramEl = q("[data-ram]"), cartEl = q("[data-cart]"), versionEl = q("[data-version]");
const carriageEl = q("[data-carriage]"), bladeEl = q("[data-blade]"), needleEl = q("[data-needle]"), bandEl = q("[data-band]");
const judgeLamp = q("[data-judge-lamp]");
const co = Callouts(stage, D.W, D.H);
const P3 = (p) => iso(p, D.P);
const short = (t, n) => (t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t);
const btn = (s) => ROOT.querySelector(s);
const buttons = { v1: btn('[data-set-prompt="v1"]'), v2: btn('[data-set-prompt="v2"]'), exact: btn('[data-set-grader="exact"]'), rule: btn('[data-set-grader="rule"]'), judge: btn('[data-set-grader="judge"]'), n4: btn('[data-set-n="4"]'), n12: btn('[data-set-n="12"]'), noisy: btn("[data-noisy]"), again: btn("[data-again]") };

const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const shift = (dx, dy, dz) => [D.EX[0] * dx + D.EY[0] * dy + D.EZ[0] * dz, D.EX[1] * dx + D.EY[1] * dy + D.EZ[1] * dz];
const setT = (el, [x, y]) => { const t = Math.abs(x) < 0.005 && Math.abs(y) < 0.005 ? "" : "translate(" + x.toFixed(2) + " " + y.toFixed(2) + ")"; if (el._t !== t) { el._t = t; t ? el.setAttribute("transform", t) : el.removeAttribute("transform"); } };
const setO = (el, o) => { const v = o >= 0.999 ? "" : o.toFixed(2); if (el._o !== v) { el._o = v; el.style.opacity = v; } };
const setLit = (el, on) => { const s = el.querySelector(".iso-solid") || el; if (on) s.setAttribute("data-lit", ""); else s.removeAttribute("data-lit"); };
const follow = (x, target, rate, dt) => { const nx = target + (x - target) * Math.exp(-rate * dt); return Math.abs(nx - target) < 0.002 ? target : nx; };
const pct = (x) => Math.round(x * 100) + "%";

// ---------- the eval ----------
const GRADERS = ["exact", "rule", "judge"], NAMES = { exact: "exact match", rule: "rule check", judge: "LLM judge" };
let s = { prompt: "v1", grader: "judge", n: 12, noisy: false }, runNo = 1, result = null, lastJudge = null;
// a small seeded random number, so a noisy run can be replayed
function rand(a, b, c) { let h = (a * 374761393 + b * 668265263 + c * 2147483647) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
// the judge: a scripted rubric score; noisy, a borderline score (3 or 4) lands on the other side 35% of the time
function judge(i, v) { let sc = D.table[i][v].score; if (s.noisy && (sc === 3 || sc === 4) && rand(runNo, i, v === "v1" ? 1 : 2) < 0.35) sc = sc === 3 ? 4 : 3; return sc >= 4; }
const verdict = (i, v, g) => (g === "judge" ? judge(i, v) : D.table[i][v][g]);
function wilson(k, n) { if (!n) return [0, 1]; const z = 1.96, p = k / n, z2 = z * z, d = 1 + z2 / n, c = (p + z2 / (2 * n)) / d, h = (z * Math.sqrt(p * (1 - p) / n + z2 / (4 * n * n))) / d; return [Math.max(0, c - h), Math.min(1, c + h)]; }
function evaluate() {
  const n = s.n, rows = [];
  for (let i = 0; i < n; i++) {
    const all = GRADERS.map((g) => verdict(i, s.prompt, g));
    const pass = all[GRADERS.indexOf(s.grader)];
    // v1 -> v2 under the selected grader; only meaningful when the candidate is selected
    const was = verdict(i, "v1", s.grader), now = verdict(i, "v2", s.grader);
    rows.push({ all, pass, regressed: s.prompt === "v2" && was && !now, fixed: s.prompt === "v2" && !was && now });
  }
  const passed = rows.filter((r) => r.pass).length;
  const regressed = rows.filter((r) => r.regressed).length;
  const disagree = rows.filter((r) => !r.all.every((x) => x === r.all[0])).length;
  const judgeNow = rows.map((r) => r.all[2]);
  const flipped = lastJudge && lastJudge.key === key() ? judgeNow.filter((x, i) => x !== lastJudge.v[i]).length : null;
  lastJudge = { key: key(), v: judgeNow };
  // the order each card lands in its tray
  let p = 0, f = 0;
  rows.forEach((r) => { r.slot = r.pass ? p++ : f++; });
  return { rows, passed, n, rate: passed / n, band: wilson(passed, n), regressed, disagree, flipped, ship: passed / n >= D.ship && regressed === 0 };
}
const key = () => s.prompt + s.grader + s.n + s.noisy;

// ---------- one card's trip, as a function of its own clock ----------
const V = 150, GAP = 0.62, THINK = 0.3, GRADE = 0.45, FALL = 0.34;
const T1 = (D.sutMid - D.magX) / V, T2 = T1 + THINK, T3 = T2 + (D.gx - D.sutMid) / V, T4 = T3 + GRADE, T5 = T4 + (D.jx - D.gx) / V;
const T6P = T5 + (D.laneEnd - D.jx) / V, T6F = T5 + (D.sideEnd - D.ly) / V;
const TV = T3 + 0.22; // the verdict, once the head is down
const tLand = (r) => (r.pass ? T6P : T6F) + FALL;
const runLength = (n) => (n - 1) * GAP + T6P + FALL + 0.1;
function pose(tau, r) {
  const ly = D.ly, lz = D.lz;
  if (tau < 0) return null;
  if (tau < T1) return [D.magX + V * tau, ly, lz];
  if (tau < T2) return [D.sutMid, ly, lz];
  if (tau < T3) return [D.sutMid + V * (tau - T2), ly, lz];
  if (tau < T4) return [D.gx, ly, lz];
  if (tau < T5) return [D.gx + V * (tau - T4), ly, lz];
  if (r.pass) {
    if (tau < T6P) return [D.jx + V * (tau - T5), ly, lz];
    const f = clamp((tau - T6P) / FALL), z = D.trayFloor + r.slot * D.trayStep;
    return [D.laneEnd + (D.passAt[0] - D.laneEnd) * Math.sin(f * Math.PI / 2), ly, lz + (z - lz) * f * f];
  }
  if (tau < T6F) return [D.jx, ly + V * (tau - T5), lz];
  const f = clamp((tau - T6F) / FALL), z = D.trayFloor + r.slot * D.trayStep;
  return [D.jx, D.sideEnd + (D.failAt[1] - D.sideEnd) * Math.sin(f * Math.PI / 2), lz + (z - lz) * f * f];
}

// ---------- state ----------
let t = 0, running = false, selected = null, frame = 0, last = 0, visible = false;
let carriage = 2, cartLift = 0, cartSwap = 0, needle = 0, band = 0, blade = 0, push = 0;
let touring = !still.matches, tourStep = 0, tourClock = 0, idleTimer = 0;
const TOUR = [
  { prompt: "v1", grader: "judge", n: 12, noisy: false, say: "v1, the prompt in production, graded by the LLM judge" },
  { prompt: "v2", grader: "judge", n: 12, noisy: false, say: "v2: the rate goes up, but two cards regressed" },
  { prompt: "v2", grader: "judge", n: 4, noisy: false, say: "only 4 cards: 100% and SHIP, with a band down to 51%" },
  { prompt: "v2", grader: "exact", n: 12, noisy: false, say: "exact match fails correct answers in other words" },
  { prompt: "v2", grader: "rule", n: 12, noisy: false, say: "the rule check: right keywords, not always right meaning" },
  { prompt: "v2", grader: "judge", n: 12, noisy: true, say: "a noisy judge: same answers, different verdicts" },
  { prompt: "v2", grader: "judge", n: 12, noisy: true, again: true, say: "the same run again" },
];

function start(again) {
  if (again) runNo++;
  result = evaluate();
  t = still.matches ? 1e3 : 0;
  running = true;
  cartItemsRefresh();
  controls();
  run();
}
function set(patch, quiet) {
  const before = s.prompt;
  s = { ...s, ...patch };
  if (s.prompt !== before) cartSwap = 1;
  runNo++;
  start(false);
  if (!quiet) announceSoon();
}
let announceTimer = 0;
function announceSoon() { clearTimeout(announceTimer); announceTimer = setTimeout(() => announce(summary(true)), still.matches ? 50 : Math.min(9000, runLength(s.n) * 1000)); }
function announce(text) { if (liveText.textContent !== text) liveText.textContent = text; }

function summary(long) {
  const r = result, head = s.prompt + " · " + NAMES[s.grader] + (s.grader === "judge" && s.noisy ? " (noisy)" : "");
  const rate = r.passed + "/" + r.n + " = " + pct(r.rate);
  if (!long) return head + " · " + rate + " · " + (r.ship ? "SHIP" : "HOLD");
  return head + ": " + rate + " pass, 95% range " + pct(r.band[0]) + " to " + pct(r.band[1]) + (s.prompt === "v2" ? ", " + r.regressed + " regressed against v1" : "") + ". Graders disagree on " + r.disagree + " of " + r.n + " cards. " + (r.ship ? "SHIP." : "HOLD.");
}
function statsText() {
  const r = result;
  const parts = ["<b>" + r.passed + "/" + r.n + " = " + pct(r.rate) + "</b> pass (95% range " + pct(r.band[0]) + "–" + pct(r.band[1]) + ")"];
  parts.push(s.prompt === "v2" ? "<b>" + r.regressed + "</b> regressed vs v1" : "v1 is the baseline");
  parts.push("graders disagree on <b>" + r.disagree + "</b> of " + r.n);
  if (s.grader === "judge" && s.noisy && r.flipped !== null) parts.push("the judge changed <b>" + r.flipped + "</b> verdict" + (r.flipped === 1 ? "" : "s") + " since the last run");
  parts.push(r.ship ? "<b>SHIP</b>" : "<b>HOLD</b>");
  return parts.join(" · ");
}

function controls() {
  for (const v of ["v1", "v2"]) buttons[v].setAttribute("aria-pressed", String(s.prompt === v));
  for (const g of GRADERS) buttons[g].setAttribute("aria-pressed", String(s.grader === g));
  buttons.n4.setAttribute("aria-pressed", String(s.n === 4));
  buttons.n12.setAttribute("aria-pressed", String(s.n === 12));
  buttons.noisy.setAttribute("aria-pressed", String(s.noisy));
  rowLabels.forEach((el, r) => el.setAttribute("data-tone", GRADERS[r] === s.grader ? "hi" : "lo"));
  colNums.forEach((el, i) => el.setAttribute("data-tone", i < s.n ? "lo" : "faint"));
}
function cartItemsRefresh() {
  cardItems.forEach((li, i) => {
    const on = i < s.n;
    li.toggleAttribute("data-out", !on);
    li.querySelector("[data-answer]").textContent = D.cards[i][s.prompt];
    li.querySelector("[data-which]").textContent = s.prompt;
    const all = GRADERS.map((g) => verdict(i, s.prompt, g));
    li.querySelectorAll("[data-mark]").forEach((m) => { const g = m.dataset.mark, ok = all[GRADERS.indexOf(g)]; m.textContent = (ok ? "✓ " : "✗ ") + (g === "exact" ? "exact" : g === "rule" ? "rule" : "judge"); m.toggleAttribute("data-ok", ok); m.toggleAttribute("data-sel", g === s.grader); });
    const was = verdict(i, "v1", s.grader), now = verdict(i, "v2", s.grader);
    const reg = li.querySelector("[data-reg]");
    reg.textContent = s.prompt === "v2" && was && !now ? "▲ regressed" : s.prompt === "v2" && !was && now ? "fixed" : "";
  });
}

function select(id) {
  if (selected === id) return;
  selected = id;
  for (const g of stage.querySelectorAll("[data-part]")) { if (id && g.dataset.part === id) g.setAttribute("data-on", ""); else g.removeAttribute("data-on"); }
  if (id) stage.setAttribute("data-focus", ""); else stage.removeAttribute("data-focus");
  for (const item of items) { if (item.dataset.select === id) item.setAttribute("data-on", ""); else item.removeAttribute("data-on"); }
  if (id) announce(D.parts[id]);
  place();
}

// ---------- frame ----------
function update(dt, calm) {
  let busy = false;
  const go = (x, target, rate) => { const nx = calm ? target : follow(x, target, rate, dt); if (nx !== target) busy = true; return nx; };
  if (running) { t += calm ? 1e3 : dt; if (t > runLength(s.n)) { running = false; t = Math.max(t, runLength(s.n)); } else busy = true; }
  carriage = go(carriage, GRADERS.indexOf(s.grader), 4);
  // the cartridge lifts, swaps its label at the top, and drops back
  if (cartSwap > 0) { cartLift = go(cartLift, 1, 9); if (cartLift > 0.97 || calm) { cartSwap = 0; versionEl.textContent = s.prompt; } busy = true; }
  else cartLift = go(cartLift, 0, 7);
  if (calm) versionEl.textContent = s.prompt;
  // the needle follows the pass rate of the cards graded so far
  const graded = result.rows.filter((r, i) => t - i * GAP >= TV);
  const target = graded.length ? graded.filter((r) => r.pass).length / graded.length : needle;
  needle = go(needle, target, 5);
  band = go(band, running ? 0 : 1, 4);
  // the diverter: turned for a failing card between the grader and the side lane
  let want = 0;
  result.rows.forEach((r, i) => { const tau = t - i * GAP; if (!r.pass && tau > T4 - 0.05 && tau < T5 + 0.2) want = 1; });
  blade = go(blade, want, 12);
  // the pusher strokes as each card leaves the magazine
  let ram = 0;
  result.rows.forEach((r, i) => { const tau = t - i * GAP; if (tau > -0.12 && tau < 0.2) ram = Math.max(ram, Math.sin(clamp((tau + 0.12) / 0.32) * Math.PI)); });
  push = calm ? 0 : ram;
  return busy;
}

function headDrop() {
  let d = 0;
  result.rows.forEach((r, i) => { const tau = t - i * GAP; if (tau > T3 - 0.05 && tau < T4) d = Math.max(d, Math.sin(clamp((tau - T3 + 0.05) / (GRADE + 0.05)) * Math.PI)); });
  return d;
}

function place() {
  const rows = result.rows;
  let launched = 0, inSut = false, inPass = 0, inFail = 0;
  rows.forEach((r, i) => {
    const tau = t - i * GAP, el = cardEls[i];
    if (tau >= 0) launched++;
    const landed = tau >= tLand(r);
    if (landed) { if (r.pass) inPass++; else inFail++; }
    const p = landed ? null : pose(tau, r);
    if (!p) { if (el.parentNode) el.remove(); return; }
    const [x, y, z] = p;
    let slot = x < D.magX + 12 ? "feed" : x < D.sutOut - 2 ? "in" : "out";
    if (r.pass && x > D.passIn) slot = "pass";
    if (!r.pass && y > D.sideIn) slot = "side";
    if (el.parentNode !== slots[slot]) slots[slot].appendChild(el);
    if (tau > T1 - 0.1 && tau < T2 + 0.05) inSut = true;
    setT(el, shift(x, y - D.ly, z - D.lz));
    // hidden inside the box; it fades in once it has cleared the exit slot
    const shown = tau < T2 ? 1 : clamp((x - D.sutOut) / 4);
    setO(el, shown);
    setO(tagEls[i], tau > T2 ? 1 : 0);
  });
  stackEls.forEach((el, j) => setO(el, j < s.n - launched ? 1 : 0));
  passEls.forEach((el, j) => setO(el, j < inPass ? 1 : 0));
  failEls.forEach((el, j) => setO(el, j < inFail ? 1 : 0));
  setLit(busyEl, inSut);
  setT(ramEl, shift(D.rampPush * ease(push), 0, 0));
  // the board: pegs appear as each card is graded
  for (let i = 0; i < D.n; i++) {
    const r = rows[i], done = r && t - i * GAP >= TV;
    for (let g = 0; g < 3; g++) {
      const el = pegEls[g + "-" + i];
      setO(el, done && r.all[g] ? 1 : 0);
      setLit(el, done && r.all[g] && GRADERS[g] === s.grader);
    }
    setO(flagEls[i], done && r.regressed ? 1 : 0);
    setLit(flagEls[i], done && r.regressed);
    setO(fixedEls[i], done && r.fixed ? 1 : 0);
  }
  // heads: the carriage puts the selected one over the belt; it drops onto the card
  const dy = -(carriage - 1) * D.headGap, drop = headDrop();
  setT(carriageEl, shift(0, D.ly + dy, 0));
  heads.forEach((h, i) => {
    const y = D.ly + dy + (i - 1) * D.headGap;
    const wrap = headWraps[i], home = y < D.ly - 0.5 ? headsBack : headsFront;
    if (wrap.parentNode !== home) home.appendChild(wrap);
    const down = i === GRADERS.indexOf(s.grader) ? drop * D.drop : 0;
    setT(h, shift(0, y, 0));
    setT(dropEls[i], shift(0, 0, -down));
    const rk = down.toFixed(2);
    if (rodEls[i]._k !== rk) { rodEls[i]._k = rk; rodEls[i].innerHTML = solidSvg(cylinder(D.gx, 0, 0.9, D.rodZ - down, D.carriageZ - D.rodZ + down, D.P, 12), { tone: "mid" }); }
  });
  setLit(judgeLamp, s.grader === "judge" && drop > 0.3);
  // blade, cartridge, needle, band
  const bk = blade.toFixed(3);
  if (bladeEl._k !== bk) { bladeEl._k = bk; bladeEl.innerHTML = solidSvg(extrude(bladeRing(D.blade.deflect * ease(blade)), D.lz, D.blade.h, D.P), { tone: "hi" }); }
  setT(cartEl, shift(0, 0, 9 * ease(cartLift)));
  const nk = needle.toFixed(4);
  if (needleEl._k !== nk) { needleEl._k = nk; needleEl.innerHTML = solidSvg(extrude(needleRing(needle), D.dialZ, 0.5, D.P), { tone: "hi", lit: true }); }
  const [lo, hi] = result.band;
  const bandKey = lo.toFixed(3) + hi.toFixed(3);
  if (bandEl._k !== bandKey) { bandEl._k = bandKey; bandEl.setAttribute("d", bandPath(lo, hi)); }
  setO(bandEl, band);
  const finished = !running;
  setLit(lampEls[0], finished && result.rate >= D.ship);
  setLit(lampEls[1], finished && result.regressed === 0);
  setLit(lampEls[2], finished && result.ship);
  const doneCards = rows.filter((r, i) => t - i * GAP >= TV).length;
  const text = selected ? D.parts[selected] : finished ? summary(false) : "grading " + Math.min(doneCards + 1, s.n) + "/" + s.n + " · " + NAMES[s.grader];
  if (readout.textContent !== text) readout.textContent = text;
  const html = finished ? statsText() : "Running " + s.n + " cards through " + s.prompt + "…";
  if (statsEl._h !== html) { statsEl._h = html; statsEl.innerHTML = html; }
  // the list under the figure follows the card under the grader
  const current = running ? rows.findIndex((r, i) => { const tau = t - i * GAP; return tau >= T2 && tau < T5; }) : -1;
  cardItems.forEach((li, i) => li.toggleAttribute("data-now", i === current));
  labels(rows, finished, doneCards, current, inPass, inFail);
}
// readable labels: the card under the grader and its verdict, the prompt, the rate against the ship line
function labels(rows, finished, doneCards, current, inPass, inFail) {
  const A = D.callAt;
  // to(anchor, world point): the dx, dy that put the label's end at that point of the bench
  const to = (a, w) => { const p = P3(w); return { at: a, dx: p[0] - a[0], dy: p[1] - a[1] }; };
  // off(anchor, x, y): the label's end at a fixed offset from the dial's centre, so it holds still as the needle moves
  const dc = P3([D.dial.x, D.dial.y, D.dialZ]);
  const off = (a, x, y) => ({ at: a, dx: dc[0] + x - a[0], dy: dc[1] + y - a[1] });
  // on a phone the labels are wide for the drawing: the board's and the dial's go in a column under the plate
  const narrow = stage.clientWidth < 520;
  const below = (a, row) => ({ at: a, dx: 10 - a[0], dy: 318 + row * 40 - a[1], side: "right" });
  co.begin();
  co.put("prompt", { at: P3(A.prompt), dx: 50, dy: -26, side: "right", text: "prompt " + s.prompt + (s.prompt === "v1" ? " · in production" : " · candidate") });
  co.put("set", { at: P3(A.set), dx: -14, dy: -12, side: "left", text: "golden set · " + s.n + " cards", minor: true });
  if (current >= 0) {
    co.put("card", { ...(narrow ? below(P3(A.card), -1) : { at: P3(A.card), dx: 42, dy: -8, side: "right" }), text: "#" + String(current + 1).padStart(2, "0") + " “" + short(D.qs[current], narrow ? 15 : 28) + "”", strong: true });
    const tau = t - current * GAP, r = rows[current];
    co.put("head", { at: P3(A.head), dx: 48, dy: -34, side: "right", text: NAMES[s.grader] + (s.grader === "judge" && s.noisy ? " (noisy)" : "") + (tau >= TV ? (r.pass ? " → pass ✓" : " → fail ✗") : " → …") });
  } else {
    co.put("head", { at: P3(A.head), dx: 48, dy: -34, side: "right", text: "grader · " + NAMES[s.grader] + (s.grader === "judge" && s.noisy ? " (noisy)" : "") });
  }
  // the dial: the needle tip carries the rate; finished, the 95% range too
  const [sx, sy] = dirOf(needle), tip = P3([D.dial.x + sx * (D.dial.r - 4), D.dial.y + sy * (D.dial.r - 4), D.dialZ]);
  const graded = rows.filter((r, i) => t - i * GAP >= TV), passed = graded.filter((r) => r.pass).length;
  co.put("rate", { ...(narrow ? below(tip, 1) : { ...off(tip, -56, 40), side: "left" }), strong: finished, text: finished ? pct(result.rate) + " pass · 95% range " + pct(result.band[0]) + "–" + pct(result.band[1]) : "so far " + passed + "/" + graded.length + " pass" });
  const why = [result.rate < D.ship ? "under 80%" : "", result.regressed ? result.regressed + " regressed" : ""].filter(Boolean).join(", ");
  co.put("ship", { ...(narrow ? below(P3(A.lamp), 2) : { ...off(P3(A.lamp), 25.5, 70), side: "left" }), strong: finished, text: finished ? (result.ship ? "SHIP · ≥ 80%, 0 regressed" : "HOLD · " + why) : "SHIP: ≥ 80%, 0 regressed" });
  // the v1 -> v2 row: pinned to the first regression flag once one is up
  if (s.prompt === "v2") {
    const first = rows.findIndex((r, i) => r.regressed && t - i * GAP >= TV);
    const nReg = rows.filter((r, i) => r.regressed && t - i * GAP >= TV).length;
    const at = first >= 0 ? P3([D.colX0 + first * D.colStep, D.deltaY, D.boardZ + 4.2]) : P3(A.delta);
    co.put("delta", { ...(narrow ? below(at, 0) : { ...to(at, [-80, 34, 0]), side: "left" }), text: nReg ? "▲ " + nReg + " regressed vs v1" : "0 regressed vs v1" });
  }
  co.put("board", { at: P3(A.board), dx: -14, dy: -24, side: "left", text: "verdicts per card", minor: true });
  co.put("pass", { at: P3(A.pass), dx: 20, dy: -18, side: "right", text: "PASS " + inPass, minor: true });
  co.put("fail", { at: P3(A.fail), dx: -20, dy: 10, side: "left", text: "FAIL " + inFail, minor: true });
  co.end();
}
const dirOf = (p) => { const a = D.th0 + D.span * p; return [Math.sin(a), -Math.cos(a)]; };
function needleRing(p) {
  const [sx, sy] = dirOf(p), nx = -sy, ny = sx, len = D.dial.r - 3.4, tail = 3.4, w = 0.8;
  const tip = [D.dial.x + sx * len, D.dial.y + sy * len], back = [D.dial.x - sx * tail, D.dial.y - sy * tail];
  return [[back[0] + nx * w, back[1] + ny * w], tip, [back[0] - nx * w, back[1] - ny * w]];
}
function bandPath(lo, hi) {
  const r0 = D.dial.r - 8.6, r1 = D.dial.r - 6.4, n = Math.max(2, Math.ceil((hi - lo) * 40)), pts = [];
  for (let j = 0; j <= n; j++) { const [sx, sy] = dirOf(lo + (hi - lo) * j / n); pts.push(iso([D.dial.x + sx * r1, D.dial.y + sy * r1, D.dialZ], D.P)); }
  for (let j = n; j >= 0; j--) { const [sx, sy] = dirOf(lo + (hi - lo) * j / n); pts.push(iso([D.dial.x + sx * r0, D.dial.y + sy * r0, D.dialZ], D.P)); }
  return "M" + pts.map((p) => p[0].toFixed(2) + " " + p[1].toFixed(2)).join("L") + "Z";
}
function bladeRing(angle) {
  const [px, py] = D.pivot, c = Math.cos(angle), s2 = Math.sin(angle), th = D.blade.t, n = [-s2, c];
  const a = [px - n[0] * th / 2, py - n[1] * th / 2], b = [a[0] + c * D.blade.len, a[1] + s2 * D.blade.len];
  return [a, b, [b[0] + n[0] * th, b[1] + n[1] * th], [a[0] + n[0] * th, a[1] + n[1] * th]];
}

function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
  last = now;
  if (touring) {
    tourClock += dt;
    if (!running && tourClock > 3.2) {
      tourClock = 0;
      tourStep = (tourStep + 1) % TOUR.length;
      const st = TOUR[tourStep];
      if (st.again) start(true); else set({ prompt: st.prompt, grader: st.grader, n: st.n, noisy: st.noisy }, true);
    }
  }
  const busy = update(dt, still.matches);
  place();
  frame = visible && (busy || touring) ? requestAnimationFrame(tick) : 0;
}
function run() { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } }
function hold() {
  touring = false;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (still.matches || selected || stage.matches(":hover, :focus-within") || ROOT.matches(":focus-within")) return hold();
    touring = true; tourClock = 0; run();
  }, 12000);
}
new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "120px 0px" }).observe(stage);

const act = (patch) => () => { hold(); set(patch); };
const again = () => { hold(); start(true); announceSoon(); };
const cycleGrader = () => act({ grader: GRADERS[(GRADERS.indexOf(s.grader) + 1) % 3] })();
buttons.v1.addEventListener("click", act({ prompt: "v1" }));
buttons.v2.addEventListener("click", act({ prompt: "v2" }));
for (const g of GRADERS) buttons[g].addEventListener("click", () => act({ grader: g })());
buttons.n4.addEventListener("click", act({ n: 4 }));
buttons.n12.addEventListener("click", act({ n: 12 }));
buttons.noisy.addEventListener("click", () => act({ noisy: !s.noisy })());
buttons.again.addEventListener("click", again);

const partAt = (target) => target.closest && target.closest("[data-part]");
stage.addEventListener("pointermove", (event) => { if (event.pointerType !== "mouse") return; hold(); const g = partAt(event.target); select(g ? g.dataset.part : null); });
stage.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") select(null); });
stage.addEventListener("click", (event) => { hold(); const g = partAt(event.target); if (!g) return select(null); if (event.pointerType !== "mouse") select(selected === g.dataset.part ? null : g.dataset.part); });
stage.addEventListener("keydown", (event) => {
  const keys = { p: () => act({ prompt: s.prompt === "v1" ? "v2" : "v1" })(), P: () => act({ prompt: s.prompt === "v1" ? "v2" : "v1" })(), g: cycleGrader, G: cycleGrader, "1": act({ grader: "exact" }), "2": act({ grader: "rule" }), "3": act({ grader: "judge" }), t: () => act({ n: s.n === 12 ? 4 : 12 })(), T: () => act({ n: s.n === 12 ? 4 : 12 })(), n: () => act({ noisy: !s.noisy })(), N: () => act({ noisy: !s.noisy })(), " ": again, Enter: again, Escape: () => { hold(); select(null); } };
  if (!keys[event.key]) return;
  event.preventDefault();
  keys[event.key]();
});
for (const item of items) {
  const id = item.dataset.select;
  item.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") { hold(); select(id); } });
  item.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") select(null); });
  item.addEventListener("click", () => { hold(); select(selected === id ? null : id); });
  item.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); hold(); select(selected === id ? null : id); } });
  item.addEventListener("focus", () => { hold(); select(id); });
  item.addEventListener("blur", () => select(null));
}
result = evaluate();
update(0, true);
start(false);
place();
`;

const first = "v1 · LLM judge · grading";
const seg = (attr, list) => `<span class="pc-group" role="group">${list.map(([v, label, pressed, extra = ""]) => `<button type="button" class="pc-btn" ${attr}="${v}" aria-pressed="${pressed}"${extra}>${label}</button>`).join("")}</span>`;
const plateBody = k.plateHtml({
  fig: "Fig 12",
  title: "Evals · golden set, graders, ship line",
  hint: "P prompt · G grader · T test set · N noisy · Space run · L labels",
  readout: first,
  keys: [
    { mark: "lit", label: "The needle, the selected grader's passes, and a regression flag" },
    { mark: "raised", label: "Grader heads: exact match, rule, LLM judge" },
  ],
  caption: `Illustrative. Twelve made-up Northwind Outfitters support questions (the same policies as the RAG figure), with outputs written by hand to show the usual failures. The exact-match and rule graders are real code run on those strings; the LLM judge's scores are scripted, and its noise is a seeded coin flip on the borderline cards. The band on the dial is the 95% Wilson interval for the pass rate on this many cards. SHIP needs the rate at 80% or more and no regressions against v1.`,
  body: `<div class="iso-stage" tabindex="0" role="group" aria-label="Eval rig. P switches the prompt between v1 and v2, G or 1 2 3 picks the grader, T switches between 4 and 12 test cards, N makes the judge noisy, Space runs the set again, L shows or hides the labels. Hover or tap a part to read about it.">${svg}${calloutLayer(W, H)}</div>
<div class="pc-controls">${seg("data-set-prompt", [["v1", "Prompt v1", "true", ' aria-keyshortcuts="P"'], ["v2", "v2", "false"]])}${seg("data-set-grader", [["exact", "Exact", "false", ' aria-keyshortcuts="1"'], ["rule", "Rule", "false", ' aria-keyshortcuts="2"'], ["judge", "Judge", "true", ' aria-keyshortcuts="3"']])}${seg("data-set-n", [["4", "4 cards", "false", ' aria-keyshortcuts="T"'], ["12", "12", "true"]])}<button type="button" class="pc-btn" data-noisy aria-pressed="false" aria-keyshortcuts="N" aria-label="Noisy judge" title="Noisy judge (N)">Noisy</button><button type="button" class="pc-btn pc-right" data-again aria-keyshortcuts="Space">Run again</button>${LABELS_BUTTON}${EXPAND_BUTTON}<span class="pc-live" aria-live="polite" data-live></span></div>
<p class="ev-stats" data-stats>Running 12 cards through v1…</p>`,
});

const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const casesHtml = `<details class="ev-cases" open><summary>The test set: 12 cards</summary><p class="tip">Each card is a question and the answer we expect. The marks show what each grader says about the selected prompt's answer; the one in bold decides. Rubric for the judge: “${esc(RUBRIC)}”</p><ol>${CARDS.map((c, i) => `<li data-case="${i}"><span class="num">${String(i + 1).padStart(2, "0")}</span><div><p class="q">${esc(c.q)}</p><p><span class="lab">expected</span> ${esc(c.ref)}</p><p><span class="lab" data-which>v1</span> <span data-answer>${esc(c.v1[0])}</span></p><p class="marks"><span data-mark="exact"></span><span data-mark="rule"></span><span data-mark="judge"></span><span class="reg" data-reg></span></p><p class="rule">rule: <code>${esc(ruleText(c))}</code></p></div></li>`).join("")}</ol></details>`;

const CSS = `${CALLOUT_CSS}
.anatomy-embed .iso-plate{padding-bottom:58px}
.anatomy-embed .iso-plate-corner[data-corner="readout"]{bottom:18px}
@media (max-width:600px){.anatomy-embed .iso-plate{padding-bottom:50px}.anatomy-embed .iso-plate-corner[data-corner="readout"]{bottom:0;left:0;white-space:normal;text-align:right;line-height:1.35}}
.anatomy-embed .ev-band{fill:var(--anatomy-hi);fill-opacity:.28;stroke:var(--anatomy-hi);stroke-width:.4;stroke-opacity:.6;pointer-events:none}
.anatomy-embed .ev-stats{margin:8px 4px 0;font:13px/1.5 var(--anatomy-mono);color:var(--muted)}
.anatomy-embed .ev-stats b{color:var(--text)}
.anatomy-embed .pc-group[role="group"]{gap:0}
.anatomy-embed .pc-group[role="group"] .pc-btn{border-radius:0;margin-left:-1px}
.anatomy-embed .pc-group[role="group"] .pc-btn:first-child{border-radius:6px 0 0 6px;margin-left:0}
.anatomy-embed .pc-group[role="group"] .pc-btn:last-child{border-radius:0 6px 6px 0}
.anatomy-embed .ev-cases{margin-top:14px}
.anatomy-embed .ev-cases summary{cursor:pointer;font-weight:600;color:var(--text);padding:6px 0}
.anatomy-embed .ev-cases .tip{font-size:.88rem;color:var(--muted);margin:4px 0 8px}
.anatomy-embed .ev-cases ol{list-style:none;margin:0;padding:0}
.anatomy-embed .ev-cases li{display:grid;grid-template-columns:34px 1fr;gap:10px;padding:8px;margin:0 -8px;border-top:1px solid var(--border);border-radius:6px}
.anatomy-embed .ev-cases li[data-now]{background:var(--surface2)}
.anatomy-embed .ev-cases li[data-out]{opacity:.45}
.anatomy-embed .ev-cases .num{font:12px var(--anatomy-mono);color:var(--muted);padding-top:3px}
.anatomy-embed .ev-cases p{margin:0;font-size:.93rem;color:var(--muted);overflow-wrap:anywhere}
.anatomy-embed .ev-cases p.q{color:var(--text);font-weight:600}
.anatomy-embed .ev-cases .lab{display:inline-block;min-width:64px;font:11px var(--anatomy-mono);text-transform:uppercase;color:var(--muted)}
.anatomy-embed .ev-cases .marks{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:3px;font:12px var(--anatomy-mono)}
.anatomy-embed .ev-cases .marks [data-mark]{color:var(--muted)}
.anatomy-embed .ev-cases .marks [data-ok]{color:var(--text)}
.anatomy-embed .ev-cases .marks [data-sel]{font-weight:700;text-decoration:underline;text-underline-offset:3px}
.anatomy-embed .ev-cases .reg{color:var(--text);font-weight:700}
.anatomy-embed .ev-cases .rule{font-size:.8rem}
.anatomy-embed .ev-cases code{font:11px var(--anatomy-mono)}
`;

const html = embedHtml({
  slug: "evals",
  plate: plateBody,
  parts: partsHtml(PARTS, { extra: casesHtml, tip: "Point at a part, or focus it, to find it in the figure." }),
  css: CSS,
  task: "Switch to v2: the pass rate goes up, so is it safe to ship? Look at the v1 → v2 row. Then try 4 cards, then the exact-match grader, then turn on the noisy judge and press Run again a few times.",
  live,
});
page("evals", html, {
  title: "Anatomy of evals",
  lede: `An eval rig: a golden set of test cards runs through the system under test, a grader sorts every answer into pass or fail, and a dial says whether to ship. Change the prompt, the grader or the size of the test set and watch which cards move. It is how you know a change to an AI feature, like the <a href="../rag-pipeline/">RAG pipeline</a>'s prompt, made it better.`,
});
