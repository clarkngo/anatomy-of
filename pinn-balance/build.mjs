// Anatomy of a physics-informed neural network's loss, for AI 440 Module 2 (Physics-Informed
// Neural Networks).
//
// A curve-fitting bench: a flexible batten on an upright board is the trained model's temperature
// profile through a 20 cm wall at one hour of a cold snap. Its ends are clamped at the two known
// surfaces, 21 °C inside and −5 °C outside (the boundary term). Three pegs stand at the sensors
// (4, 10 and 16 cm) at the hour's readings, and a data spring joins each peg to the batten: the data
// term. Along the batten hang ten physics springs, one per collocation station, each stretched by
// the heat-equation residual there: the physics term. The λ knob sets how stiff the physics springs
// are; a slide switch sets the diffusivity the model assumes; the hour wheel picks which hour of the
// twelve the batten shows. Two panel meters read how far the readings are missed and how far the
// whole fit is from the true temperature.
//
// Every curve comes from model.mjs: the lesson's loss (data MSE + λ · mean squared residual at 600
// random collocation points, boundaries met exactly) minimised exactly for a model that is linear in
// its weights. The true temperature is the lesson simulator's series solution, and the readings are
// the simulator's own (same noise, same seed). The beam proposed first was swapped for this batten:
// a beam's angle shows one number, and the lesson's point lives in a curve, between the sensors and
// past the data.
import { readFileSync } from "node:fs";
import { k, EXPAND_BUTTON, embedHtml, partsHtml, page } from "../tools/embed.mjs";
import { calloutLayer, CALLOUT_CSS, CALLOUT_JS, LABELS_BUTTON } from "../tools/callouts.mjs";
import * as M from "./model.mjs";

// ---------- the model, checked here and shipped to the page ----------
const MODEL_SRC = readFileSync(new URL("./model.mjs", import.meta.url), "utf8").replace(/^export /gm, "");
if (/[\\`]|\$\{/.test(MODEL_SRC)) throw new Error("model.mjs must stay free of backslashes, backticks and ${ to be inlined");
const HOURS_AT = [0.5, 1, 2, 3, 4.5, 6, 9, 12];
const R0 = M.readings(), C0 = M.collocation();
const fitStats = (lam, a) => {
  const m = M.train(lam, a, R0, C0);
  let off = 0, n = 0;
  for (let t = 0.25; t <= M.TEND + 1e-9; t += 0.25) for (let i = 1; i < 20; i++) { off += Math.abs(m.u(i / 20, t) - M.truth(i / 20, t)); n++; }
  const miss = R0.reduce((s, [x, t, y]) => s + Math.abs(m.u(x, t) - y), 0) / R0.length;
  return { off: off / n, miss };
};
// the claims the caption and the tour make, checked against the model on every build
{
  const right = M.LAMS.map((l) => fitStats(l, 1)), wrong = M.LAMS.map((l) => fitStats(l, 1.5)), low = M.LAMS.map((l) => fitStats(l, 0.5));
  const best = (rows) => Math.min(...rows.slice(1).map((r) => r.off));
  const ok = right[0].off > 1 && right[6].off < 0.05 && best(wrong) > 3 * best(right) && best(low) > 3 * best(right) && wrong[6].miss > 0.8 && right[6].miss < 0.3;
  console.log("off true, right α:", right.map((r) => r.off.toFixed(2)).join(" "));
  console.log("off true, α 150%:", wrong.map((r) => r.off.toFixed(2)).join(" "), " misses:", wrong.map((r) => r.miss.toFixed(2)).join(" "));
  console.log("off true, α 50%: ", low.map((r) => r.off.toFixed(2)).join(" "));
  if (!ok) throw new Error("the model no longer shows what the caption says");
}

// ---------- world ----------
const W = 640, H = 420;
const PLATE = { x: -152, y: -32, w: 322, d: 96, r: 8 }, PLATE_H = 9, FOOT_H = 5;
const BOARD = { x: -130, y: -12, w: 290, d: 6, r: 0.8 }, BZ0 = 5, BZ1 = 152, YF = BOARD.y + BOARD.d;
const RAIL = { x: -136, y: -16, w: 302, d: 14, r: 1.2 }, RAIL_H = 9;
const XC = (x) => -100 + x * 200; // wall depth (0 inside … 1 outside) → world x
const ZT = (T) => 36 + (T + 10) * 3; // temperature → world z
const FRAME = { x0: -110, x1: 110, z0: ZT(-12), z1: ZT(27) };
const YB = YF + 3; // the batten's plane, in front of the board
const METER = { x: 118, w: 34, h: 38, zs: [ZT(10.5), ZT(-6)], d: 4 };
const KNOB = { hour: { x: -48, y: 38, r: 8.5 }, lam: { x: 6, y: 38, r: 9.5 } };
const SW = { x0: 48, x1: 84, y: 38 };
const LABEL = { x: -140, y: 26, w: 52, d: 24, r: 1 };
const box = (cx, cy, w, d, r = 0.8) => ({ x: cx - w / 2, y: cy - d / 2, w, d, r });

const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), [BOARD.x, BOARD.y, BZ1], [BOARD.x + BOARD.w, BOARD.y, BZ1]],
  W, H, { pad: 14, headroom: 30, azimuth: 72, elevation: 30 },
);
const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const Dt = (points, style) => k.dotsSvg(points, style);
const path = (pts, closed = false) => k.pathOf(pts.map(at), closed);
const screws = (list, z, size = 0.45) => Dt(list.map(([x, y]) => at([x, y, z])), { size });
const topText = (x, y, z, text, size, tone = "mid", anchor = "start") => k.faceTextSvg(k.topMatrix([x, y], z, P, "x"), text, { size, tone, anchor });
const faceText = (x, y, z, text, size, tone = "mid", anchor = "start") => k.faceTextSvg(k.sideMatrix([x, y], z, P, "left"), text, { size, tone, anchor });
// a circle standing in a plane of constant y
const faceCircle = (cx, y, cz, r, n = 28) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos((i / n) * 2 * Math.PI), y, cz + r * Math.sin((i / n) * 2 * Math.PI)]);
const fill = (pts) => `<path class="iso-fill" d="${path(pts, true)}"/>`;

// ---------- bench ----------
function plate() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
  const byDepth = (pts) => [...pts].sort((a, b) => k.depthOf([...a, 0], P) - k.depthOf([...b, 0], P));
  for (const [x, y] of byDepth(k.corners(PLATE, 20))) {
    out.push(S(k.cylinder(x, y, 8, -PLATE_H - FOOT_H, 1.6, P, 28), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 6, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, P, 28), { tone: "mid" }));
  }
  out.push(S(k.slabOf(PLATE, -PLATE_H, PLATE_H, P, 8, 1.4), { tone: "mid", inner: L(k.sideSeam(PLATE, -PLATE_H + 3, P, 8), { tone: "faint" }) }));
  out.push(L(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: "lo" }));
  const corners = k.corners(PLATE, 11);
  out.push(L(corners.map(([x, y]) => k.ring(x, y, 2.3, 0, P, 16)).join(""), { tone: "lo" }));
  out.push(Dt(corners.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
  // the label plate
  out.push(S(k.slabOf(LABEL, 0, 0.8, P, 2), { tone: "mid", crease: "none" }));
  const zl = 0.8;
  out.push(topText(LABEL.x + 3, LABEL.y + 6, zl, "PINN LOSS BENCH", 2.4, "hi"));
  out.push(topText(LABEL.x + 3, LABEL.y + 10.5, zl, "data + λ · physics", 2.1, "mid"));
  out.push(L([0, 1, 2].map((r) => k.lineOnTop([LABEL.x + 3, LABEL.y + 14 + r * 2.6], [LABEL.x + LABEL.w - 3, LABEL.y + 14 + r * 2.6], zl, P)).join(""), { tone: "faint", free: true }));
  out.push(screws(k.corners(LABEL, 1.4), zl, 0.32));
  return out.join("");
}

// ---------- the rail the board stands in ----------
const railBack = () => S(k.slabOf({ ...RAIL, d: BOARD.y - RAIL.y + 0.01 }, 0, RAIL_H, P, 2, 0.4), { tone: "lo" });
function railFront() {
  const plan = { x: RAIL.x, y: YF, w: RAIL.w, d: RAIL.y + RAIL.d - YF, r: 0.4 };
  const out = [S(k.slabOf(plan, 0, RAIL_H, P, 2, 0.4), { tone: "lo" })];
  out.push(screws([-120, -40, 40, 120, 150].map((x) => [x, plan.y + plan.d / 2]), RAIL_H, 0.4));
  return out.join("");
}

// ---------- the board ----------
function board() {
  const out = [S(k.slabOf(BOARD, BZ0, BZ1 - BZ0, P, 2, 0.4), { tone: "mid" })];
  const y = YF, F = FRAME;
  const seg = (a, b) => path([[a[0], y, a[1]], [b[0], y, b[1]]]);
  // the chart frame, a groove
  out.push(L(path([[F.x0, y, F.z0], [F.x1, y, F.z0], [F.x1, y, F.z1], [F.x0, y, F.z1]], true), { tone: "lo" }));
  // grid: a line every 5 °C, and the two limits the maximum principle sets
  const grid = [], limits = [];
  for (let T = -10; T <= 25; T += 5) grid.push(seg([F.x0, ZT(T)], [F.x1, ZT(T)]));
  for (const T of [21, -5]) limits.push(seg([F.x0, ZT(T)], [F.x1, ZT(T)]));
  for (let x = 0.1; x < 1; x += 0.1) if (![0.2, 0.5, 0.8].some((s) => Math.abs(s - x) < 0.01)) grid.push(seg([XC(x), F.z0], [XC(x), F.z1]));
  out.push(L(grid.join(""), { tone: "faint" }));
  out.push(L(limits.join(""), { tone: "mid" }));
  // the temperature ruler on the left, ticks hanging from its edge
  const RX = F.x0 - 12;
  out.push(S(k.slabOf({ x: RX, y: YF - 0.01, w: 10, d: 0.6, r: 0.2 }, F.z0, F.z1 - F.z0, P, 1), { tone: "mid", crease: "none" }));
  const ticks = { minor: [], major: [] };
  for (let T = -12; T <= 27; T++) (T % 5 === 0 ? ticks.major : ticks.minor).push(path([[RX + 10, y + 0.6, ZT(T)], [RX + 10 - (T % 5 === 0 ? 3.6 : 1.8), y + 0.6, ZT(T)]]));
  out.push(L(ticks.minor.join(""), { tone: "lo" }) + L(ticks.major.join(""), { tone: "mid" }));
  for (let T = -10; T <= 25; T += 5) out.push(faceText(RX + 5.6, y + 0.6, ZT(T) - 0.9, String(T).replace("-", "−"), 2.4, "mid", "end"));
  out.push(faceText(RX + 1, y + 0.6, F.z1 + 3, "°C", 2.4, "mid"));
  // the depth ruler along the bottom
  const RZ = F.z0 - 10;
  out.push(S(k.slabOf({ x: F.x0, y: YF - 0.01, w: F.x1 - F.x0, d: 0.6, r: 0.2 }, RZ, 8, P, 1), { tone: "mid", crease: "none" }));
  const dt = { minor: [], major: [] };
  for (let c = 0; c <= 20; c++) (c % 5 === 0 ? dt.major : dt.minor).push(path([[XC(c / 20), y + 0.6, RZ + 8], [XC(c / 20), y + 0.6, RZ + 8 - (c % 5 === 0 ? 3.4 : 1.8)]]));
  out.push(L(dt.minor.join(""), { tone: "lo" }) + L(dt.major.join(""), { tone: "mid" }));
  for (const c of [0, 4, 10, 16, 20]) out.push(faceText(XC(c / 20), y + 0.6, RZ + 1.6, String(c), 2.3, [4, 10, 16].includes(c) ? "hi" : "mid", "middle"));
  out.push(faceText(XC(0) + 4, y + 0.6, RZ + 1.6, "cm · INSIDE", 2, "lo"));
  out.push(faceText(XC(1) - 4, y + 0.6, RZ + 1.6, "OUTSIDE", 2, "lo", "end"));
  // the three sensor slots: closed grooves the pegs ride in
  for (const s of M.XS) {
    const x = XC(s), z0 = F.z0 + 3, z1 = F.z1 - 3, r = 1.3, arc = (zc, from) => Array.from({ length: 9 }, (_, i) => { const a = from + (i / 8) * Math.PI; return [x + r * Math.cos(a), y, zc + r * Math.sin(a)]; });
    out.push(L(path([...arc(z1, 0), ...arc(z0, Math.PI)], true), { tone: "lo" }));
  }
  return out.join("");
}
// corner screws on the board face (separate: they sit on the vertical face)
const boardScrews = () => Dt([[BOARD.x + 5, BZ1 - 5], [BOARD.x + BOARD.w - 5, BZ1 - 5], [BOARD.x + 5, RAIL_H + 5], [BOARD.x + BOARD.w - 5, RAIL_H + 5]].map(([x, z]) => at([x, YF, z])), { size: 0.5 });

// ---------- the end clamps: the boundary term ----------
function clamp(x, T, side) {
  const z = ZT(T), w = 12, h = 12, out = [];
  const plan = { x: x - w / 2, y: YF, w, d: 6, r: 0.6 };
  out.push(S(k.slabOf(plan, z - h / 2, h, P, 2, 0.4), { tone: "mid", inner: L(k.sideSeam(plan, z, P, 2), { tone: "faint" }) }));
  // a thumb screw on top
  out.push(S(k.cylinder(x, YF + 3, 2.2, z + h / 2, 2.2, P, 20, 0.3), { tone: "mid" }));
  out.push(L(k.knurl(x, YF + 3, 2.2, z + h / 2, z + h / 2 + 2.2, 16, P), { tone: "lo" }));
  out.push(Dt([at([x, YF + 3, z + h / 2 + 2.2])], { size: 0.45 }));
  out.push(faceText(x, YF + 6, z - 4.4, (T < 0 ? "−" : "") + Math.abs(T) + "°", 2.6, "hi", "middle"));
  return `<g data-part="clamps" data-clamp="${side}">${out.join("")}</g>`;
}

// ---------- the panel meters ----------
const METERS = [
  { id: "off", title: "OFF TRUE", sub: "°C, whole wall · 12 h" },
  { id: "miss", title: "MISSES READINGS", sub: "°C, mean" },
];
const MV = { max: 2, from: -50, span: 100 }; // a square-root scale, 0 … 2 °C
const meterAngle = (v) => (MV.from + MV.span * Math.sqrt(Math.max(0, Math.min(MV.max, v)) / MV.max)) * Math.PI / 180;
function meter(i) {
  const m = METERS[i], z0 = METER.zs[i], x0 = METER.x, out = [];
  const plan = { x: x0, y: YF - 0.01, w: METER.w, d: METER.d, r: 0.8 };
  out.push(S(k.slabOf(plan, z0, METER.h, P, 2, 0.6), { tone: "mid" }));
  const yf = YF + METER.d, cx = x0 + METER.w / 2, pz = z0 + 8, R = 17;
  // the dial card
  const card = [[x0 + 2.5, yf, z0 + 2.5], [x0 + METER.w - 2.5, yf, z0 + 2.5], [x0 + METER.w - 2.5, yf, z0 + METER.h - 2.5], [x0 + 2.5, yf, z0 + METER.h - 2.5]];
  out.push(fill(card) + L(path(card, true), { tone: "lo" }));
  const pt = (a, r) => [cx + r * Math.sin(a), yf, pz + r * Math.cos(a)];
  const arc = Array.from({ length: 25 }, (_, j) => pt(meterAngle((j / 24) ** 2 * MV.max), R));
  out.push(L(path(arc), { tone: "mid" }));
  const minor = [], major = [];
  for (const v of [0.05, 0.1, 0.2, 0.3, 0.4, 0.5, 0.75, 1, 1.5, 2, 0]) {
    const big = [0, 0.1, 0.5, 1, 2].includes(v);
    (big ? major : minor).push(path([pt(meterAngle(v), R), pt(meterAngle(v), R + (big ? 2.6 : 1.4))]));
  }
  out.push(L(minor.join(""), { tone: "lo" }) + L(major.join(""), { tone: "mid" }));
  for (const [v, t] of [[0, "0"], [0.1, ".1"], [0.5, ".5"], [1, "1"], [2, "2"]]) { const p = pt(meterAngle(v), R + 4.6); out.push(faceText(p[0], yf, p[2] - 0.8, t, 2, "mid", "middle")); }
  out.push(faceText(cx, yf, z0 + METER.h - 5.4, m.title, 2.1, "hi", "middle"));
  out.push(faceText(cx, yf, pz - 3.8, m.sub, 1.6, "lo", "middle"));
  out.push(Dt(card.map(([x, , z]) => at([x + (x < cx ? -1.2 : 1.2), yf, z + (z < pz ? -1.2 : 1.2)])), { size: 0.35 }));
  out.push(`<g data-needle="${m.id}"></g>`);
  return out.join("");
}

// ---------- the controls on the bench ----------
const LAM_STOP = (i) => (-120 + i * 40) * Math.PI / 180; // seven stops over 240°
const HOUR_STOP = (i) => (-126 + i * 36) * Math.PI / 180; // eight stops over 252°
function knob(id, K, stops, angleOf, labels) {
  const out = [];
  out.push(L(k.ring(K.x, K.y, K.r + 2, 0, P, 40), { tone: "lo" }));
  // stops engraved around it, each a tick hanging out from the ring
  const ticks = stops.map((_, i) => { const a = angleOf(i); return k.lineOnTop([K.x + Math.sin(a) * (K.r + 2), K.y - Math.cos(a) * (K.r + 2)], [K.x + Math.sin(a) * (K.r + 4.4), K.y - Math.cos(a) * (K.r + 4.4)], 0, P); });
  out.push(L(ticks.join(""), { tone: "mid" }));
  labels.forEach((t, i) => { const a = angleOf(i); out.push(topText(K.x + Math.sin(a) * (K.r + 8.4), K.y - Math.cos(a) * (K.r + 8.4) + 1, 0, t, 2, "mid", "middle")); });
  out.push(S(k.cylinder(K.x, K.y, K.r + 1, 0, 1.4, P, 40, 0.3), { tone: "lo" }));
  out.push(S(k.cylinder(K.x, K.y, K.r, 1.4, 6, P, 40, 0.6), { tone: "mid" }));
  out.push(L(k.knurl(K.x, K.y, K.r, 1.4, 7.4, 44, P), { tone: "lo" }));
  out.push(L(k.ring(K.x, K.y, K.r - 2.4, 7.4, P, 36), { tone: "faint" }));
  out.push(`<g data-pointer="${id}"></g>`);
  return out.join("");
}
function slideSwitch() {
  const out = [], slot = { x: SW.x0 - 4, y: SW.y - 3, w: SW.x1 - SW.x0 + 8, d: 6, r: 2.6 };
  out.push(S(k.slabOf(box(slot.x + slot.w / 2, SW.y, slot.w + 6, 11, 1.4), 0, 1, P, 2), { tone: "mid", crease: "none" }));
  out.push(S(k.slabOf(slot, 1, 0.3, P, 6), { tone: "lo", crease: "none" }));
  out.push(screws([[slot.x - 1.2, SW.y], [slot.x + slot.w + 1.2, SW.y]], 1, 0.38));
  ["50", "100", "150"].forEach((t, i) => {
    const x = SW.x0 + (i * (SW.x1 - SW.x0)) / 2;
    out.push(L(k.lineOnTop([x, SW.y + 5.5], [x, SW.y + 3], 1, P), { tone: "mid" }));
    out.push(topText(x, SW.y + 8.6, 1, t + "%", 2, i === 1 ? "hi" : "mid", "middle"));
  });
  out.push(topText(slot.x + slot.w / 2, SW.y - 6.2, 1, "α ASSUMED", 2.1, "hi", "middle"));
  out.push(`<g data-slider></g>`);
  return out.join("");
}

// ---------- the first pose, drawn at build time (the page redraws it live) ----------
function firstPose() {
  const m = M.train(0, 1, R0, C0), h = 1, xs = Array.from({ length: 61 }, (_, i) => i / 60);
  const out = [L(path(xs.map((x) => [XC(x), YF, ZT(M.truth(x, h))])), { tone: "mid" }).replace('class="iso-line"', 'class="iso-line pb-true"')];
  for (const [x, , y] of R0.filter(([, t]) => t === h)) out.push(`<path class="pb-peg" style="fill:var(--anatomy-face);stroke:var(--anatomy-mid);stroke-width:var(--anatomy-weight)" d="${path(faceCircle(XC(x), YF + 1, ZT(y), 2.6, 24), true)}"/>`);
  const d = path(xs.map((x) => [XC(x), YB, ZT(m.u(x, h))]));
  const st = (c, w) => `style="fill:none;stroke:var(--anatomy-${c});stroke-width:${w};stroke-linejoin:round"`;
  out.push(`<path class="pb-batten-under" ${st("card", 5.2)} d="${d}"/><path class="pb-batten" ${st("lit", 3.4)} d="${d}"/><path class="pb-batten-core" ${st("face", 1.4)} d="${d}"/>`);
  return out.join("");
}

// ---------- assemble ----------
const part = (id, svg) => `<g data-part="${id}">${svg}</g>`;
const FIGURE_LABEL = `A curve-fitting bench. A flexible strip, the batten, runs across an upright board marked with temperature up the side and depth through a 20 cm wall along the bottom. Its left end is clamped at 21 °C, the inside surface, and its right end at −5 °C, the outside surface. At 4, 10 and 16 cm, pegs set at the sensor readings pull the batten with data springs. Ten physics springs hang from the batten, each stretched by how badly the heat equation fails at that point. On the bench in front, an hour wheel, a λ knob that sets how stiff the physics springs are, and a slide switch for the diffusivity the model assumes. Two panel meters on the board read how far the fit misses the readings and how far it is from the true temperature.`;

const BODY = [
  plate(),
  railBack(),
  part("board", board() + boardScrews()),
  railFront(),
  `<g data-live>${firstPose()}</g>`,
  clamp(XC(0), 21, "in"),
  clamp(XC(1), -5, "out"),
  part("meters", meter(0) + meter(1)),
  part("hour", knob("hour", KNOB.hour, HOURS_AT, HOUR_STOP, ["½", "1", "2", "3", "4½", "6", "9", "12"]) + topText(KNOB.hour.x, KNOB.hour.y + KNOB.hour.r + 13, 0, "HOUR", 2.1, "hi", "middle")),
  part("lambda", knob("lam", KNOB.lam, M.LAMS, LAM_STOP, ["0", ".01", ".1", "1", "10", "100", "1k"]) + topText(KNOB.lam.x, KNOB.lam.y + KNOB.lam.r + 13, 0, "λ PHYSICS", 2.1, "hi", "middle")),
  part("alpha", slideSwitch()),
];
const svg = k.figureSvg({ width: W, height: H, label: FIGURE_LABEL, body: BODY });

// ---------- parts ----------
const PARTS = [
  { id: "board", act: [6, 1, 3], title: "The board: the wall and the true temperature", fact: "depth 0–20 cm across · °C up · thin line: true", text: "Across the board is depth through the wall, inside at the left; up is temperature. The two heavier rules are 21 °C and −5 °C: with no heat source, nothing inside the wall can go warmer or colder (the maximum principle). The thin line is the true temperature at the hour shown." },
  { id: "batten", act: [3, 1, 1], title: "The batten: the trained model", fact: "the batten · u(x, t), the network's prediction", text: "The flexible strip is the model's temperature profile through the wall at the hour the wheel shows. It rests where the pulls on it balance: training finds the weights where the loss is lowest, and a sum of squares is a set of springs at rest." },
  { id: "data", act: [0, 1, 1], title: "Pegs and data springs: the data term", fact: "data term · mean (u − reading)², 39 readings", text: "Three sensors at 4, 10 and 16 cm read every 15 minutes for the first three hours. A peg stands at each reading and a spring joins it to the batten, stretched by the miss. After hour 3 there are no readings, and no pegs." },
  { id: "physics", act: [0, 1, 1], title: "Physics springs: the residual term", fact: "physics term · λ · mean (∂u/∂t − α ∂²u/∂x²)²", text: "Each hanging spring is stretched by the heat-equation residual at its station: zero where the profile obeys the law. Training checks the residual at 600 random collocation points over the whole wall and all twelve hours, nowhere near a sensor." },
  { id: "lambda", act: [5, 1, 1], title: "λ knob", fact: "λ · 0, 0.01, 0.1, 1, 10, 100, 1000", text: "λ sets how stiff the physics springs are. At 0 they go slack and the batten is a data-only fit. Turn it up and broken physics costs more than a missed reading." },
  { id: "alpha", act: [6, 2, 1], title: "Diffusivity switch", fact: "α assumed · 50%, 100% or 150% of the real wall's", text: "The diffusivity the physics term assumes. At 100% the law is right; at 50% or 150% it is a little wrong, like a spec sheet for a damp wall, and no setting of λ puts the batten on the true line." },
  { id: "clamps", act: [3, 1, 2], title: "End clamps: the boundary term", fact: "boundaries · u(0, t) = 21 °C, u(20 cm, t) = −5 °C", text: "The inside surface is held at 21 °C and the outside at −5 °C. Here they are met exactly, so the boundary term is always zero." },
  { id: "meters", act: [6, 2, 2], title: "Panel meters", fact: "off true (wall, 12 h) · mean miss at readings", text: "OFF TRUE is the mean distance from the true temperature over the whole wall and all twelve hours. MISSES READINGS is the mean distance from the 39 readings, which carry about ±0.3 °C of noise." },
  { id: "hour", act: [3, 1, 6], title: "Hour wheel", fact: "the hour shown · readings for hours 0–3 only", text: "Picks which hour of the cold snap the batten shows. The fit is trained once on all twelve hours; the wheel only chooses where to look." },
];

const DATA = {
  P, W, H, YF, YB, FRAME, METER, METERS, MV, KNOB, SW, HOURS_AT,
  xc: { a: -100, b: 200 }, zt: { a: 36, b: 3 },
  stations: Array.from({ length: 10 }, (_, i) => 0.05 + i * 0.1),
  parts: Object.fromEntries(PARTS.map(({ id, act, fact }) => [id, { act, fact }])),
  callAt: {
    lam: at([KNOB.lam.x, KNOB.lam.y, 7.4]), hour: at([KNOB.hour.x, KNOB.hour.y, 7.4]), alpha: at([(SW.x0 + SW.x1) / 2, SW.y, 3]),
  },
};

const live = MODEL_SRC.replace(/^/, "const MODEL = (() => {\n") + "\nreturn { TI, TO, A0, TEND, XS, LAMS, ALPHAS, truth, readings, collocation, train };\n})();\n" + `
${CALLOUT_JS}
const D = ${JSON.stringify(DATA)};
const stage = ROOT.querySelector(".iso-stage");
const co = Callouts(stage, D.W, D.H);
const readout = ROOT.querySelector("[data-readout]");
const liveText = ROOT.querySelector(".pc-live");
const items = [...ROOT.querySelectorAll("[data-select]")];
const btn = (n) => ROOT.querySelector("[data-" + n + "]");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const q = (s) => stage.querySelector(s);
const liveEl = q("[data-live]"), sliderEl = q("[data-slider]");
const needles = { off: q('[data-needle="off"]'), miss: q('[data-needle="miss"]') };
const pointers = { hour: q('[data-pointer="hour"]'), lam: q('[data-pointer="lam"]') };
const groups = [...stage.querySelectorAll("[data-part]")];
const P = D.P;
const at = (p) => iso(p, P);
const pathOf2 = (pts, closed) => pts.length ? "M" + pts.map((p) => { const s = at(p); return s[0].toFixed(2) + " " + s[1].toFixed(2); }).join("L") + (closed ? "Z" : "") : "";
const XC = (x) => D.xc.a + x * D.xc.b;
const ZT = (T) => D.zt.a + (Math.max(-12.5, Math.min(27.5, T)) + 10) * D.zt.b;
const follow = (x, target, rate, dt) => { const nx = target + (x - target) * Math.exp(-rate * dt); return Math.abs(nx - target) < 0.002 ? target : nx; };
const setText = (el, t) => { if (el && el.textContent !== t) el.textContent = t; };
function announce(text) { setText(liveText, text); }
const deg = (T) => (T < 0 ? "−" : "") + Math.abs(T).toFixed(1);

// ---------- the fits: the lesson's loss, minimised in the page, one per setting ----------
const R = MODEL.readings(), C = MODEL.collocation();
const FITS = new Map();
function fitOf(li, ai) {
  const key = li + "|" + ai;
  if (!FITS.has(key)) {
    const m = MODEL.train(MODEL.LAMS[li], MODEL.ALPHAS[ai], R, C);
    let off = 0, n = 0;
    for (let t = 0.25; t <= MODEL.TEND + 1e-9; t += 0.25) for (let i = 1; i < 20; i++) { off += Math.abs(m.u(i / 20, t) - MODEL.truth(i / 20, t)); n++; }
    m.off = off / n;
    m.miss = R.reduce((s, [x, t, y]) => s + Math.abs(m.u(x, t) - y), 0) / R.length;
    FITS.set(key, m);
  }
  return FITS.get(key);
}

// ---------- the setting, and what is drawn ----------
const XS_N = 61;
const xsGrid = Array.from({ length: XS_N }, (_, i) => i / (XS_N - 1));
let li = 0, ai = 1, hi = 1;             // λ stop, α stop, hour stop
const show = { h: D.HOURS_AT[hi], u: null, r: null, off: 0, miss: 0, lam: 0, hour: hi, sw: ai, pegs: 0 };
function targets(h) {
  const m = fitOf(li, ai);
  return { u: xsGrid.map((x) => m.u(x, h)), r: D.stations.map((x) => m.res(x, h)), off: m.off, miss: m.miss };
}
// readings at this hour (every 15 minutes, hours 0–3 only)
function readingsAt(h) {
  if (h > 3 + 1e-6 || Math.abs(h * 4 - Math.round(h * 4)) > 1e-6) return [];
  return R.filter(([, t]) => Math.abs(t - h) < 1e-6);
}

// a coil spring standing along z, split into its back and front halves
function springZ(cx, cy, z0, z1, r, turns) {
  const n = Math.max(8, Math.round(turns * 14)), back = [], front = [];
  let run = [], near = null;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * turns * Math.PI * 2, p = [cx + r * Math.cos(a), cy + r * Math.sin(a), z0 + (z1 - z0) * (i / n)];
    const facing = depthOf([Math.cos(a), Math.sin(a), 0], P) > 0;
    if (near === null) near = facing;
    if (facing !== near) { run.push(p); (near ? front : back).push(pathOf2(run)); run = [p]; near = facing; continue; }
    run.push(p);
  }
  if (run.length > 1) (near ? front : back).push(pathOf2(run));
  return { back: back.join(""), front: front.join("") };
}
const line = (d, tone, extra = "") => d ? '<path class="iso-line' + extra + '" data-tone="' + tone + '" d="' + d + '"/>' : "";
const ring2 = (cx, y, cz, r, cls, tone) => { const pts = []; for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; pts.push([cx + r * Math.cos(a), y, cz + r * Math.sin(a)]); } return '<path class="' + cls + '" data-tone="' + tone + '" d="' + pathOf2(pts, true) + '"/>'; };
// how far a physics spring stretches: grows with the residual on a log scale (°C per hour)
const stretch = (r) => 7 + 22 * Math.min(1, Math.log10(1 + Math.abs(r) / 0.03) / Math.log10(1 + 30 / 0.03));
const LAM_TONE = ["faint", "lo", "lo", "mid", "mid", "hi", "hi"];

function drawLive() {
  const h = show.h, F = D.FRAME, out = [];
  const truthPts = xsGrid.map((x) => [XC(x), D.YF, ZT(MODEL.truth(x, h))]);
  out.push('<g data-part="board">' + line(pathOf2(truthPts), "mid", " pb-true") + "</g>");
  // physics springs
  const tone = LAM_TONE[Math.round(show.lam)];
  const ph = [];
  D.stations.forEach((x, i) => {
    const u = interp(show.u, x), zt = ZT(u), len = stretch(show.r[i]), zb = zt - len;
    const c = springZ(XC(x), D.YB, zb + 1.4, zt - 1.2, 1.5, 4);
    ph.push(line(c.back, "faint") + line(path1([[XC(x), D.YB, zt], [XC(x) + 1.5, D.YB, zt - 1.2]]), tone) + line(c.front, tone) + line(path1([[XC(x) + 1.5, D.YB, zb + 1.4], [XC(x), D.YB, zb]]), tone));
    ph.push('<circle class="pb-bob" data-tone="' + tone + '" cx="' + at([XC(x), D.YB, zb])[0].toFixed(2) + '" cy="' + at([XC(x), D.YB, zb])[1].toFixed(2) + '" r="1.5"/>');
  });
  out.push('<g data-part="physics">' + ph.join("") + "</g>");
  // pegs and data springs
  const dp = [];
  if (show.pegs > 0.02) {
    for (const [x, , y] of show.readings) {
      const u = interp(show.u, x), zp = ZT(y), zu = ZT(u), X = XC(x);
      dp.push('<g style="opacity:' + show.pegs.toFixed(2) + '">');
      dp.push(ring2(X, D.YF + 1, zp, 2.6, "pb-peg", "mid") + '<circle class="pb-pin" cx="' + at([X, D.YF + 1, zp])[0].toFixed(2) + '" cy="' + at([X, D.YF + 1, zp])[1].toFixed(2) + '" r="0.7"/>');
      const gap = Math.abs(zu - zp);
      if (gap > 1.6) {
        const s = Math.sign(zu - zp), c = springZ(X, D.YF + 2, zp + s * 2.6, zu - s * 0.9, 1.6, Math.max(1.5, Math.min(9, gap / 2.2)));
        dp.push(line(c.back, "lo") + line(c.front, "hi"));
      }
      dp.push("</g>");
    }
  }
  out.push('<g data-part="data">' + dp.join("") + "</g>");
  // the batten: a strip with two edges
  const bp = pathOf2(xsGrid.map((x, i) => [XC(x), D.YB, ZT(show.u[i])]));
  out.push('<g data-part="batten"><path class="pb-batten-under" d="' + bp + '"/><path class="pb-batten" d="' + bp + '"/><path class="pb-batten-core" d="' + bp + '"/></g>');
  liveEl.innerHTML = out.join("");
}
const path1 = (pts) => pathOf2(pts);
function interp(arr, x) { const f = x * (XS_N - 1), i = Math.min(XS_N - 2, Math.floor(f)), w = f - i; return arr[i] * (1 - w) + arr[i + 1] * w; }

function drawDials() {
  // meter needles
  for (const [i, id] of [[0, "off"], [1, "miss"]]) {
    const z0 = D.METER.zs[i], cx = D.METER.x + D.METER.w / 2, pz = z0 + 8, yf = D.YF + D.METER.d + 0.2, v = show[id];
    const a = (D.MV.from + D.MV.span * Math.sqrt(Math.max(0, Math.min(D.MV.max, v)) / D.MV.max)) * Math.PI / 180;
    const tip = [cx + 16 * Math.sin(a), yf, pz + 16 * Math.cos(a)];
    const p = at([cx, yf, pz]);
    needles[id].innerHTML = line(pathOf2([[cx, yf, pz], tip]), "lit", '" data-free="end') + '<circle class="pb-hub" cx="' + p[0].toFixed(2) + '" cy="' + p[1].toFixed(2) + '" r="1.3"/>';
  }
  // knob pointers: a line across the knob's top, from the hub toward the stop
  const ptr = (K, ang) => { const z = 7.4, s = Math.sin(ang), c = -Math.cos(ang); return line(pathOf2([[K.x, K.y, z], [K.x + s * (K.r - 2.4), K.y + c * (K.r - 2.4), z]]), "lit") + dot(at([K.x, K.y, z]), 1); };
  pointers.lam.innerHTML = ptr(D.KNOB.lam, (-120 + show.lam * 40) * Math.PI / 180);
  pointers.hour.innerHTML = ptr(D.KNOB.hour, (-126 + show.hour * 36) * Math.PI / 180);
  // the switch's slider
  const sx = D.SW.x0 + show.sw * (D.SW.x1 - D.SW.x0) / 2;
  sliderEl.innerHTML = solidSvg(slabOf({ x: sx - 3.5, y: D.SW.y - 4, w: 7, d: 8, r: 1.2 }, 1.3, 3.2, P, 3, 0.5), { tone: "hi", lit: true });
}
const dot = (p, r) => '<circle class="pb-hub" cx="' + p[0].toFixed(2) + '" cy="' + p[1].toFixed(2) + '" r="' + r + '"/>';

// ---------- the tour: the lesson's cases, one after another ----------
const STEPS = [
  { l: 0, a: 1, h: 1, note: "λ = 0: a data-only fit. It meets every reading and invents a bump between the sensors, above 21 °C" },
  { l: 1, a: 1, h: 1, note: "λ = 0.01: a little physics and the bump is gone" },
  { l: 6, a: 1, h: 1, note: "right physics, λ = 1000: on the true line, and still on the readings" },
  { l: 6, a: 1, h: 6, note: "past the data: no readings after hour 3, and the physics carries the fit" },
  { l: 0, a: 1, h: 6, note: "λ = 0 past the data: nothing tells the fit how heat moves" },
  { l: 6, a: 2, h: 0.5, note: "α assumed 50% too high, λ = 1000: smooth, confident, above 21 °C, and it misses its readings" },
  { l: 2, a: 2, h: 0.5, note: "turn λ down: it meets the readings again, but stays off true. No λ fixes wrong physics" },
];
let stepIx = 0, note = STEPS[0].note;

function setting(l, a, h) { li = l; ai = a; hi = h; controls(); go(); }
function controls() {
  btn("lamdown").disabled = li === 0; btn("lamup").disabled = li === 6;
  btn("hourdown").disabled = hi === 0; btn("hourup").disabled = hi === D.HOURS_AT.length - 1;
  btn("alpha").querySelector("span").textContent = (MODEL.ALPHAS[ai] * 100).toFixed(0) + "%";
  stage.setAttribute("aria-valuetext", stateText());
}
const lamText = (l) => "λ " + (MODEL.LAMS[l] === 1000 ? "1000" : String(MODEL.LAMS[l]));
const hourText = (h) => "hour " + String(D.HOURS_AT[h]);
function stateText() { const m = fitOf(li, ai); return lamText(li) + " · α " + (MODEL.ALPHAS[ai] * 100).toFixed(0) + "% · " + hourText(hi) + " · misses readings by " + m.miss.toFixed(2) + " °C · off true by " + m.off.toFixed(2) + " °C"; }

// ---------- update ----------
function update(dt, calm) {
  const tgtH = D.HOURS_AT[hi];
  let busy = false;
  const f = (k, v, rate) => { const n = calm ? v : follow(show[k], v, rate, dt); if (n !== v) busy = true; show[k] = n; };
  f("h", tgtH, 3.2);
  const T = targets(show.h);
  if (!show.u || calm) { show.u = T.u.slice(); show.r = T.r.slice(); }
  else {
    for (let i = 0; i < XS_N; i++) { const n = follow(show.u[i], T.u[i], 4.2, dt); if (Math.abs(n - T.u[i]) > 0.003) busy = true; show.u[i] = Math.abs(n - T.u[i]) > 0.003 ? n : T.u[i]; }
    for (let i = 0; i < show.r.length; i++) { const lr = (v) => Math.sign(v) * Math.log1p(Math.abs(v) / 0.03); const n = lr(show.r[i]) + (lr(T.r[i]) - lr(show.r[i])) * (1 - Math.exp(-4.2 * dt)); const back = Math.sign(n) * 0.03 * Math.expm1(Math.abs(n)); if (Math.abs(lr(back) - lr(T.r[i])) > 0.01) { busy = true; show.r[i] = back; } else show.r[i] = T.r[i]; }
  }
  f("off", T.off, 3.6); f("miss", T.miss, 3.6);
  f("lam", li, 6); f("hour", hi, 6); f("sw", ai, 6);
  // pegs: only at an hour with readings, and only once the wheel has arrived there
  const rd = readingsAt(tgtH), want = rd.length && Math.abs(show.h - tgtH) < 0.05 ? 1 : 0;
  if (rd.length) show.readings = rd;
  f("pegs", want, 5);
  drawLive();
  drawDials();
  return busy;
}

// ---------- words ----------
function readoutText() {
  if (selected) return D.parts[selected].fact;
  return lamText(li) + " · α " + (MODEL.ALPHAS[ai] * 100).toFixed(0) + "% · " + hourText(hi) + " · off " + fitOf(li, ai).off.toFixed(2) + " °C";
}
function labels() {
  const A = D.callAt, narrow = stage.clientWidth < 520, m = fitOf(li, ai);
  const put = (id, at2, xy, side, text, more) => co.put(id, { at: at2, dx: xy[0] - at2[0], dy: xy[1] - at2[1], side, text, ...more });
  co.begin();
  if (note) {
    const x = 0.35, p = at([XC(x), D.YB, ZT(interp(show.u, x))]);
    put("note", p, [626, 20], "left", note, { strong: true });
  }
  put("lam", A.lam, [A.lam[0] + 40, 404], "right", lamText(li) + (li === 0 ? " · no physics" : ""), {});
  put("alpha", A.alpha, [A.alpha[0] + 26, 386], "right", "assumes α " + (MODEL.ALPHAS[ai] * 100).toFixed(0) + "%" + (ai === 1 ? ", right" : ", wrong"), { minor: true });
  put("hour", A.hour, [A.hour[0] - 40, 404], "left", hourText(hi) + (D.HOURS_AT[hi] <= 3 ? " · readings" : " · past the data"), { minor: true });
  const mtop = at([D.METER.x + D.METER.w / 2, D.YF + D.METER.d, D.METER.zs[0] + D.METER.h]);
  const mbot = at([D.METER.x + D.METER.w / 2, D.YF + D.METER.d, D.METER.zs[1]]);
  put("off", mtop, [mtop[0] + 22, mtop[1] - 22], "left", "off true " + m.off.toFixed(2) + " °C", { minor: true });
  put("miss", mbot, [mbot[0] + 22, mbot[1] + 40], "left", "misses " + m.miss.toFixed(2) + " °C", { minor: true });
  co.end();
}
let selected = null;
function place() { setText(readout, readoutText()); labels(); }

function select(id) {
  if (selected === id) return;
  selected = id;
  for (const g of stage.querySelectorAll("[data-part]")) { if (id && g.dataset.part === id) g.setAttribute("data-on", ""); else g.removeAttribute("data-on"); }
  if (id) stage.setAttribute("data-focus", ""); else stage.removeAttribute("data-focus");
  for (const item of items) { if (item.dataset.select === id) item.setAttribute("data-on", ""); else item.removeAttribute("data-on"); }
  if (id) announce(D.parts[id].fact);
}

// ---------- loop, tour and input ----------
let touring = !still.matches, tourClock = 0, idleTimer = 0, visible = false, frame = 0, lastT = 0, busy = true;
function goStep(i) { stepIx = (i + STEPS.length) % STEPS.length; const s = STEPS[stepIx]; note = s.note; setting(s.l, s.a, D.HOURS_AT.indexOf(s.h)); if (!touring) announce(note + ". " + stateText()); }
function tourTick(dt) {
  tourClock += dt;
  if (!busy && tourClock > 4.6) { tourClock = 0; goStep(stepIx + 1); }
}
function tick(now) {
  const dt = lastT ? Math.min((now - lastT) / 1000, 1 / 30) : 1 / 60;
  lastT = now;
  if (touring) tourTick(dt);
  busy = update(dt, still.matches);
  // keep the moving parts' hover state in step with the selection
  if (selected) for (const g of liveEl.querySelectorAll("[data-part]")) { if (g.dataset.part === selected) g.setAttribute("data-on", ""); }
  place();
  frame = visible && (busy || touring) ? requestAnimationFrame(tick) : 0;
}
function go() { if (!frame && visible) { lastT = 0; frame = requestAnimationFrame(tick); } }
function hold() {
  touring = false;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (still.matches || selected || stage.matches(":hover, :focus-within") || ROOT.matches(":focus-within")) return hold();
    touring = true; tourClock = 0; goStep(0); go();
  }, 12000);
}
const user = (fn) => () => { hold(); note = ""; fn(); controls(); announce(stateText()); go(); place(); };
const lamUp = user(() => { li = Math.min(6, li + 1); }), lamDown = user(() => { li = Math.max(0, li - 1); });
const hourUp = user(() => { hi = Math.min(D.HOURS_AT.length - 1, hi + 1); }), hourDown = user(() => { hi = Math.max(0, hi - 1); });
const alphaNext = user(() => { ai = (ai + 1) % 3; });
const nextStep = () => { hold(); goStep(stepIx + 1); place(); };

new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) go(); }, { rootMargin: "120px 0px" }).observe(stage);
const partAt = (t) => t.closest && t.closest("[data-part]");
stage.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; const g = partAt(e.target); select(g ? g.dataset.part : null); go(); place(); });
stage.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { select(null); place(); } });
stage.addEventListener("click", (e) => { hold(); const g = partAt(e.target); if (!g) { select(null); return place(); } if (e.pointerType !== "mouse") select(selected === g.dataset.part ? null : g.dataset.part); place(); });
stage.addEventListener("keydown", (e) => {
  const keys = { ArrowRight: hourUp, ArrowLeft: hourDown, ArrowUp: lamUp, ArrowDown: lamDown, a: alphaNext, A: alphaNext, n: nextStep, N: nextStep, " ": nextStep, Enter: nextStep, Escape: () => { hold(); select(null); place(); } };
  if (!keys[e.key] || e.metaKey || e.ctrlKey || e.altKey) return;
  e.preventDefault(); keys[e.key]();
});
btn("lamup").addEventListener("click", lamUp);
btn("lamdown").addEventListener("click", lamDown);
btn("hourup").addEventListener("click", hourUp);
btn("hourdown").addEventListener("click", hourDown);
btn("alpha").addEventListener("click", alphaNext);
btn("step").addEventListener("click", nextStep);
for (const item of items) {
  const id = item.dataset.select;
  item.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { hold(); select(id); place(); } });
  item.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { select(null); place(); } });
  const pick = () => { hold(); select(id); const [l, a, h] = D.parts[id].act; note = ""; setting(l, a, h); place(); };
  item.addEventListener("click", pick);
  item.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
  item.addEventListener("focus", () => { hold(); select(id); place(); });
  item.addEventListener("blur", () => { select(null); place(); });
}
goStep(0);
if (still.matches) goStep(STEPS.length - 1);
update(0, true);
place();
`;

const FIG_CSS = `
@media (max-width:560px){.anatomy-embed .iso-callout[data-strong]{white-space:normal;max-width:88%;overflow:visible}}
.anatomy-embed .iso-plate-corner{text-transform:none}
.anatomy-embed .pb-batten-under{fill:none;stroke:var(--anatomy-card);stroke-width:5.2;stroke-linecap:round;stroke-linejoin:round}
.anatomy-embed .pb-batten{fill:none;stroke:var(--anatomy-lit);stroke-width:3.4;stroke-linecap:butt;stroke-linejoin:round}
.anatomy-embed .pb-batten-core{fill:none;stroke:var(--anatomy-face);stroke-width:1.4;stroke-linecap:butt;stroke-linejoin:round}
.anatomy-embed .pb-true{stroke-width:1.1}
.anatomy-embed .pb-peg{fill:var(--anatomy-face);stroke:var(--anatomy-mid);stroke-width:var(--anatomy-weight)}
.anatomy-embed .pb-pin{fill:var(--anatomy-hi)}
.anatomy-embed .pb-bob{fill:var(--anatomy-paper);stroke:var(--anatomy-lo);stroke-width:var(--anatomy-weight)}
.anatomy-embed .pb-bob[data-tone="faint"]{stroke:var(--anatomy-faint)}
.anatomy-embed .pb-bob[data-tone="mid"]{stroke:var(--anatomy-mid)}
.anatomy-embed .pb-bob[data-tone="hi"]{stroke:var(--anatomy-hi)}
.anatomy-embed .pb-hub{fill:var(--anatomy-hi)}
.anatomy-embed .iso-stage[data-focus] [data-part]:not([data-on]) .pb-batten,.anatomy-embed .iso-stage[data-focus] [data-part]:not([data-on]) .pb-batten-core{stroke:var(--anatomy-faint)!important}
`;

const plateBody = k.plateHtml({
  fig: "Fig 27",
  title: "PINN LOSS · DATA + λ · PHYSICS",
  hint: "← → HOUR · ↑ ↓ λ · A α · N NEXT",
  readout: "λ 0 · α 100% · hour 1 · off 1.74 °C",
  keys: [
    { mark: "lit", label: "The batten: the trained model's temperature through the wall at one hour" },
    { mark: "raised", label: "Thin line on the board: the true temperature" },
    { mark: "dim", label: "Springs: data springs pull toward the readings, physics springs stretch with the heat-equation residual" },
  ],
  caption: `AI 440 Module 2's cold snap: a 20 cm wall at 21 °C whose outside surface drops to −5 °C, heat flow ∂u/∂t = α ∂²u/∂x² with the simulator's α, three sensors at 4, 10 and 16 cm read every 15 minutes for three hours with ±0.3 °C noise. Each curve is the minimum of the lesson's loss, mean squared miss at the readings + λ × mean squared residual at 600 random collocation points over the wall and twelve hours, solved exactly for a small model that is linear in its weights (sine modes times free shapes in time) instead of a trained network; the boundaries are met by construction. The true line is the simulator's series solution. Physics springs stretch with the residual on a log scale; the meters use a square-root scale. The numbers are this small model's, not your network's.`,
  body: `<div class="iso-stage" tabindex="0" role="group" aria-roledescription="figure" aria-label="PINN loss bench. Left and right arrows choose the hour; up and down arrows set λ; A changes the assumed diffusivity; N steps through the lesson's cases; hover or tap a part to read about it." aria-valuetext="ready">${svg}${calloutLayer(W, H)}</div>
<div class="pc-controls"><span class="pc-group"><button type="button" class="pc-btn" data-hourdown aria-label="Earlier hour">←</button><span>hour</span><button type="button" class="pc-btn" data-hourup aria-label="Later hour">→</button></span><span class="pc-group"><button type="button" class="pc-btn" data-lamdown aria-label="Less physics: lower λ">−</button><span>λ</span><button type="button" class="pc-btn" data-lamup aria-label="More physics: raise λ">+</button></span><button type="button" class="pc-btn" data-alpha aria-keyshortcuts="A">α <span>100%</span></button><span class="pc-right"></span><button type="button" class="pc-btn" data-step aria-keyshortcuts="N">Next case</button>${LABELS_BUTTON}${EXPAND_BUTTON}<span class="pc-live" aria-live="polite"></span></div>`,
});

const html = embedHtml({
  slug: "pinn-balance",
  plate: plateBody,
  parts: partsHtml(PARTS, { tip: "Point at a part, or focus it, to find it in the figure. Click or press Enter to set up a case that shows it." }),
  css: CALLOUT_CSS + FIG_CSS,
  task: "Set λ to 0 at hour 1 and look between the sensors. Then switch α to 150% and turn λ through every stop: does the OFF TRUE needle ever get back to where it was with the right α?",
  live,
});
page("pinn-balance", html, {
  title: "Anatomy of a physics-informed loss",
  lede: "A batten on a curve-fitting bench, pulled by springs to the sensor readings and by the heat equation everywhere else: turn λ and watch a PINN trade the data against the physics, and see why no λ rescues physics that is a little wrong.",
  credit: `From AI 440 Module 2, Physics-Informed Neural Networks (City University of Seattle, CC BY 4.0). The wall, the readings and the true temperature are the module's Wall Heat PINN Simulator's.`,
});
