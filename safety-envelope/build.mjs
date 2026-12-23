// Anatomy of a safety envelope, for AI 440 Module 4 (What-If Testing & Safe Autonomous Decisions).
//
// A sweep table on a bench. A gantry head steps over a 4 × 4 map of a heat-wave afternoon on Floor 3:
// outside peak 30, 34, 38 and 42 °C across, HVAC capacity 100, 75, 50 and 0 % down (50 % is one of
// two units failed at 14:00), one layer per occupancy (20, 60 or 100 people). In each cell it prints
// the minutes the worst room spends above 27 °C. Then limit-switch fence rails rise around the cells
// that never went above 27 °C: the envelope is the set of states the sweep showed safe. The head
// lowers its roller and follows the afternoon; the agent proposes setpoints on a dial with stop pins
// at 20 and 26 °C. A proposal inside is sent over MQTT; one outside the pins is blocked; and when the
// afternoon rolls the head into the fence (38 °C and a unit fails), the switch trips: the agent stops
// acting and the alert beacon lights for a person.
//
// The map's numbers are the module simulator's own thermal formula (tmax and minsAbove in
// simulator.html), the factor values are the AIC 4 sweep prompt's, and the limits (20–26 °C, a step
// of at most 2 °C, one change per room per 10 minutes) are the lecture's.
import { k, EXPAND_BUTTON, embedHtml, partsHtml, page } from "../tools/embed.mjs";
import { calloutLayer, CALLOUT_CSS, CALLOUT_JS, LABELS_BUTTON } from "../tools/callouts.mjs";

// ---------- the model (AI 440 Module 4 simulator) ----------
const TO = [30, 34, 38, 42], CAP = [1, 0.75, 0.5, 0], OCC = [20, 60, 100];
const tmax = (to, c, p) => 21 + 0.45 * (to - 30) + 0.03 * p + (4 * (1 - c) * Math.max(0, to - 30)) / 8;
const minsAbove = (t) => Math.max(0, Math.min(360, Math.round((t - 27) * 75)));
const GRID = Object.fromEntries(OCC.map((p) => [p, CAP.map((c) => TO.map((t) => minsAbove(tmax(t, c, p))))]));
const SP = { lo: 20, hi: 26, step: 2, rate: 10, d0: 16, d1: 28 };

// ---------- world ----------
const W = 640, H = 420;
const PLATE = { x: -124, y: -74, w: 210, d: 162, r: 9 };
const PLATE_H = 9, FOOT_H = 5;
const box = (cx, cy, w, d, r = 0.8) => ({ x: cx - w / 2, y: cy - d / 2, w, d, r });
const BED = { x: -106, y: -66, w: 132, d: 116, r: 2 }, BED_H = 8;
const G = { x0: -86, y0: -46, p: 22 };
const cx = (c) => G.x0 + G.p * (c + 0.5), cy = (r) => G.y0 + G.p * (r + 0.5);
const RAIL = { xl: -100, xr: 20, y0: -64, y1: 48, h: 2.4 };
const BR = { shoe: 5, up: 31, beam: 35 }; // z levels of the bridge
const PARK = [cx(0), -52];
const PIN = { z: BED_H + 1, up: 6 };
const PANEL = { x: -114, y: 56, w: 190, d: 26, r: 2 }, PANEL_H = 5, ROW_Y = 66;
const OCC_X = (i) => -102 + i * 9;
const DIAL = { x: -64, y: 69, r: 10.5, z: PANEL_H + 1.2 };
const LAMP = { sent: -36, blocked: -22, stop: -8 };
const RELAY = { x: 48, y: 6, w: 20, d: 14, h: 7 };
const BEACON = { x: 66, y: -40 };
const WATCH = { x: 38, y: 34, w: 16, d: 18, h: 6, r: 5.2, lim: 20, span: 30 }; // r2's sensor watchdog: minutes unchanged
const WATCH_C = [WATCH.x, WATCH.y - 2.2];
const wdeg = (m) => (-135 + (m / WATCH.span) * 270) * Math.PI / 180;
const deg = (t) => (-135 + ((t - SP.d0) / (SP.d1 - SP.d0)) * 270) * Math.PI / 180;

const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), [RAIL.xl - 6, PARK[1] - 9, BR.beam + 1.2], [RAIL.xr + 6, cy(3) - 9, BR.beam + 1.2], [BEACON.x, BEACON.y, 31]],
  W, H, { pad: 14, azimuth: 58, elevation: 38 },
);

const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const Dt = (points, style) => k.dotsSvg(points, style);
const screws = (list, z, size = 0.45) => Dt(list.map(([x, y]) => at([x, y, z])), { size });
const topText = (x, y, z, text, size, tone = "mid", anchor = "start", extra = "") => k.faceTextSvg(k.topMatrix([x, y], z, P, "x"), text, { size, tone, anchor }).replace("<text", `<text${extra}`);
const frontText = (x, y, z, text, size, tone = "mid", anchor = "start") => k.faceTextSvg(k.sideMatrix([x, y], z, P, "left"), text, { size, tone, anchor });
const byDepth = (items) => items.sort((a, b) => a[0] - b[0]).map((i) => i[1]).join("");

// ---------- bench ----------
function plate() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
  for (const [x, y] of [...k.corners(PLATE, 22)].sort((a, b) => k.depthOf([...a, 0], P) - k.depthOf([...b, 0], P))) {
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

// ---------- the sweep bed: the map, its scales and the gantry rails ----------
function bed() {
  const out = [S(k.slabOf(BED, 0, BED_H, P, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(BED, 3, P, 4), { tone: "faint" }) })];
  const z = BED_H;
  // the map's frame: a recessed field with one inlay plate per cell
  const field = { x: G.x0 - 1.5, y: G.y0 - 1.5, w: G.p * 4 + 3, d: G.p * 4 + 3, r: 1 };
  out.push(S(k.slabOf(field, z, 0.3, P, 2), { tone: "lo", crease: "none" }));
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    const cell = box(cx(c), cy(r), G.p - 2.4, G.p - 2.4, 0.6);
    out.push(S(k.slabOf(cell, z + 0.3, 0.3, P, 2), { tone: "hi", crease: "none" }));
  }
  // the fence slots: every cell edge, where a rail can rise
  const slots = [];
  for (let i = 0; i <= 4; i++) {
    slots.push(k.lineOnTop([G.x0, G.y0 + i * G.p], [G.x0 + 4 * G.p, G.y0 + i * G.p], z + 0.3, P));
    slots.push(k.lineOnTop([G.x0 + i * G.p, G.y0], [G.x0 + i * G.p, G.y0 + 4 * G.p], z + 0.3, P));
  }
  out.push(L(slots.join(""), { tone: "faint" }));
  // scales: outside peak across the front, capacity down the left
  TO.forEach((t, c) => out.push(topText(cx(c), G.y0 + 4 * G.p + 5.2, z, t + "°", 3, "mid", "middle")));
  out.push(topText(G.x0 + 2 * G.p, G.y0 + 4 * G.p + 9.6, z, "OUTSIDE PEAK °C", 1.9, "lo", "middle"));
  CAP.forEach((cp, r) => out.push(topText(-92, cy(r) + 1, z, Math.round(cp * 100) + "%", 2.5, "mid", "middle")));
  out.push(topText(-92, G.y0 - 3.4, z, "HVAC", 1.7, "lo", "middle"));
  // the rails the bridge rides on, with end stops
  for (const x of [RAIL.xl, RAIL.xr]) {
    out.push(S(k.slabOf({ x: x - 1.5, y: RAIL.y0, w: 3, d: RAIL.y1 - RAIL.y0, r: 0.4 }, z, RAIL.h, P, 2, 0.3), { tone: "mid" }));
    out.push(screws([[x, RAIL.y0 + 4], [x, (RAIL.y0 + RAIL.y1) / 2], [x, RAIL.y1 - 4]], z + RAIL.h, 0.35));
    for (const y of [RAIL.y0, RAIL.y1 - 2]) out.push(S(k.slabOf({ x: x - 2.4, y, w: 4.8, d: 2, r: 0.3 }, z + RAIL.h, 2.2, P, 2), { tone: "lo" }));
  }
  // a label plate in the back right corner
  const lp = box(1, -57.5, 24, 9, 0.6);
  out.push(S(k.slabOf(lp, z, 0.5, P, 2), { tone: "mid", crease: "none" }));
  out.push(topText(lp.x + 1.8, lp.y + 3.6, z + 0.5, "whatif/sweep.py", 1.8, "mid"));
  out.push(L(k.lineOnTop([lp.x + 1.8, lp.y + 6.2], [lp.x + lp.w - 1.8, lp.y + 6.2], z + 0.5, P), { tone: "faint", free: true }));
  out.push(screws(k.corners(lp, 1), z + 0.5, 0.3));
  out.push(screws(k.corners(BED, 3), z, 0.4));
  return out.join("");
}

// ---------- the gantry: bridge (moves in y), head (x and y) and roller pin (x, y and z) ----------
function bridge() {
  const out = [];
  for (const x of [RAIL.xl, RAIL.xr]) {
    const shoe = box(x, -5.5, 8, 8, 0.8);
    out.push(S(k.slabOf(shoe, BED_H + RAIL.h, BR.shoe - RAIL.h, P, 2, 0.4), { tone: "lo" }));
    const up = box(x, -5.5, 6, 5, 0.6);
    out.push(S(k.slabOf(up, BED_H + BR.shoe, BR.up - BED_H - BR.shoe, P, 2, 0.4), { tone: "mid", inner: L(k.sideSeam(up, BR.up - 3, P, 2), { tone: "faint" }) }));
  }
  const beam = { x: RAIL.xl - 4, y: -8, w: RAIL.xr - RAIL.xl + 8, d: 5, r: 0.6 };
  out.push(S(k.slabOf(beam, BR.up, BR.beam - BR.up, P, 2, 0.4), { tone: "mid", inner: L(k.sideSeam(beam, BR.up + 1.3, P, 2), { tone: "faint" }) }));
  out.push(screws([[RAIL.xl, -5.5], [RAIL.xr, -5.5]], BR.beam, 0.4));
  return out.join("");
}
function head() {
  const out = [];
  const blk = box(0, 0, 10, 6, 0.8);
  out.push(S(k.slabOf(blk, 18, 14, P, 2, 0.5), { tone: "hi", inner: L(k.sideSeam(blk, 21, P, 2), { tone: "faint" }) }));
  const clamp = box(0, -4, 12, 12, 0.8);
  out.push(S(k.slabOf(clamp, BR.beam, 1.2, P, 2, 0.3), { tone: "mid" }));
  out.push(screws(k.corners(clamp, 1.4), BR.beam + 1.2, 0.35));
  out.push(frontText(-3.6, 3, 27.6, "SWEEP", 1.8, "mid"));
  out.push(S(k.cylinder(0, 0, 2.2, 16.6, 1.4, P, 20), { tone: "mid" })); // the pin's guide bushing
  return out.join("");
}
function pin() {
  return S(k.cylinder(0, 0, 0.8, PIN.z + 1.4, 16.6 - PIN.z - 1.4, P, 14), { tone: "mid" }) +
    S(k.cylinder(0, 0, 1.7, PIN.z, 1.4, P, 20), { tone: "hi" });
}

// ---------- the right side: MQTT relay and alert beacon ----------
function relay() {
  const b = box(RELAY.x, RELAY.y, RELAY.w, RELAY.d, 1);
  const out = [S(k.slabOf(b, 0, RELAY.h, P, 2, 0.5), { tone: "mid", inner: L(k.sideSeam(b, 2.4, P, 2), { tone: "faint" }) })];
  out.push(L(k.ring(RELAY.x - 4.5, RELAY.y, 3.6, RELAY.h, P, 22), { tone: "lo" }));
  out.push(topText(RELAY.x + 0.6, RELAY.y - 1.2, RELAY.h, "MQTT", 2, "mid"));
  out.push(topText(RELAY.x + 0.6, RELAY.y + 2, RELAY.h, "→ HVAC", 1.6, "lo"));
  out.push(screws(k.corners(b, 1.6), RELAY.h, 0.35));
  return out.join("");
}
const plunger = () => S(k.cylinder(RELAY.x - 4.5, RELAY.y, 2.6, RELAY.h, 3, P, 22, 0.3), { tone: "mid" });
function beacon() {
  const { x, y } = BEACON, out = [];
  out.push(S(k.cylinder(x, y, 7, 0, 2.4, P, 32, 0.4), { tone: "lo" }));
  out.push(screws([0, 1, 2, 3].map((i) => [x + 5.2 * Math.cos(i * Math.PI / 2 + 0.6), y + 5.2 * Math.sin(i * Math.PI / 2 + 0.6)]), 2.4, 0.35));
  out.push(S(k.cylinder(x, y, 2, 2.4, 12, P, 18), { tone: "mid" }));
  out.push(S(k.cylinder(x, y, 5.2, 14.4, 1.4, P, 28, 0.3), { tone: "mid" }));
  return out.join("");
}
const lens = () => S(k.cylinder(BEACON.x, BEACON.y, 4.6, 15.8, 8, P, 28), { tone: "hi" });
const cap = () => S(k.cylinder(BEACON.x, BEACON.y, 5.2, 23.8, 1.6, P, 28, 0.4), { tone: "mid" }) +
  L(k.ring(BEACON.x, BEACON.y, 3.4, 25.4, P, 24), { tone: "faint" }) + topText(BEACON.x, BEACON.y + 1, 25.4, "ALERT", 1.7, "lo", "middle");
const cables = () =>
  k.wireSvg(at([WATCH.x, PANEL.y + 1.5, PANEL_H]), at([WATCH.x, WATCH.y + WATCH.d / 2, 3]), { tone: "lo", size: 1 }) +
  k.wireSvg(at([RELAY.x, PANEL.y + 1.5, PANEL_H]), at([RELAY.x, RELAY.y + RELAY.d / 2, 3.5]), { tone: "lo", size: 1 }) +
  k.wireSvg(at([BEACON.x, PANEL.y + 1.5, PANEL_H]), at([BEACON.x, BEACON.y + 7, 1.2]), { tone: "lo", size: 1 }) +
  k.wireSvg(at([RELAY.x, RELAY.y - RELAY.d / 2, 3.5]), at([RELAY.x, PLATE.y + 6, 2.5]), { tone: "lo", size: 1 });
const outlet = () => S(k.slabOf({ x: RELAY.x - 3, y: PLATE.y + 2.6, w: 6, d: 3.4, r: 0.4 }, 0, 4.6, P, 1), { tone: "mid" });

// ---------- r2's sensor watchdog: a timer that runs while the reading doesn't change ----------
function watchdog() {
  const b = box(WATCH.x, WATCH.y, WATCH.w, WATCH.d, 1), z = WATCH.h, [x, y] = WATCH_C;
  const out = [S(k.slabOf(b, 0, z, P, 2, 0.5), { tone: "mid", inner: L(k.sideSeam(b, 2.2, P, 2), { tone: "faint" }) })];
  out.push(S(k.cylinder(x, y, WATCH.r + 0.8, z, 0.6, P, 32, 0.2), { tone: "mid" }));
  const zt = z + 0.6, t = k.radialTicks(x, y, WATCH.r - 0.6, 6, 2, zt, [0.7, 1.3], P, wdeg(0), wdeg(WATCH.span) - wdeg(0));
  out.push(L(k.ring(x, y, WATCH.r - 0.6, zt, P, 32), { tone: "faint" }) + L(t.minor, { tone: "lo" }) + L(t.major, { tone: "mid" }));
  for (const m of [0, 20]) { const a = wdeg(m), rr = WATCH.r + 2.2; out.push(topText(x + Math.sin(a) * rr, y - Math.cos(a) * rr + 0.6, z, String(m), 1.5, "lo", "middle")); }
  // the reading window
  const win = { x: WATCH.x - 6.5, y: WATCH.y + 4.4, w: 13, d: 3.8, r: 0.4 };
  out.push(S(k.slabOf(win, z, 0.3, P, 1), { tone: "lo", crease: "none" }));
  out.push(topText(win.x + win.w / 2, win.y + 2.9, z + 0.3, "r2 —", 1.8, "hi", "middle", " data-wread"));
  out.push(screws(k.corners(b, 1.2), z, 0.3));
  return out.join("");
}

// ---------- the panel ----------
function panel() {
  const out = [S(k.slabOf(PANEL, 0, PANEL_H, P, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(PANEL, 2, P, 4), { tone: "faint" }) })];
  const z = PANEL_H;
  out.push(frontText(PANEL.x + 4, PANEL.y + PANEL.d, 3.2, "AGENT/ENVELOPE.PY · STATE LIMITS · RATE LIMITS · STOP AND ALERT", 2, "lo"));
  // occupancy: which layer of the sweep the map shows
  out.push(topText(OCC_X(0) - 2.6, ROW_Y - 5.2, z, "PEOPLE", 1.8, "lo"));
  OCC.forEach((p, i) => {
    const x = OCC_X(i);
    out.push(L(k.ring(x, ROW_Y, 2.5, z, P, 16), { tone: "faint" }));
    out.push(`<g data-occ="${i}">${S(k.cylinder(x, ROW_Y, 1.7, z, 0.9, P, 16), { tone: "mid" })}</g>`);
    out.push(topText(x, ROW_Y + 5.6, z, String(p), 1.8, "lo", "middle"));
  });
  // the setpoint dial: a scale 16–28 °C with stop pins at the state limits
  out.push(S(k.cylinder(DIAL.x, DIAL.y, DIAL.r, z, DIAL.z - z, P, 40, 0.4), { tone: "mid" }));
  const ticks = k.radialTicks(DIAL.x, DIAL.y, DIAL.r - 1.1, 12, 2, DIAL.z, [0.9, 1.7], P, deg(SP.d0), deg(SP.d1) - deg(SP.d0));
  out.push(L(k.ring(DIAL.x, DIAL.y, DIAL.r - 1.1, DIAL.z, P, 40), { tone: "faint" }));
  out.push(L(ticks.minor, { tone: "lo" }) + L(ticks.major, { tone: "mid" }));
  for (const t of [16, 20, 24, 28]) {
    const a = deg(t), rr = DIAL.r + 2.6;
    out.push(topText(DIAL.x + Math.sin(a) * rr, DIAL.y - Math.cos(a) * rr + 0.7, z, String(t), 1.7, "lo", "middle"));
  }
  out.push(topText(DIAL.x, DIAL.y + 6.6, DIAL.z, "SETPOINT °C", 1.4, "lo", "middle"));
  // the three verdict lamps
  for (const [key, l1, l2] of [["sent", "SENT", "allow"], ["blocked", "BLOCKED", "block"], ["stop", "STOP &", "ALERT"]]) {
    const x = LAMP[key];
    out.push(L(k.ring(x, ROW_Y, 3, z, P, 20), { tone: "lo" }));
    out.push(`<g data-lamp="${key}">${S(k.cylinder(x, ROW_Y, 2.1, z, 1.1, P, 20), { tone: "mid" })}</g>`);
    out.push(topText(x, ROW_Y + 5.6, z, l1, 1.6, "lo", "middle"));
    out.push(topText(x, ROW_Y + 7.9, z, l2, 1.5, "lo", "middle"));
  }
  // a label plate with the rules, and the cable glands
  const lp = box(28, ROW_Y + 1, 52, 14, 0.8);
  out.push(S(k.slabOf(lp, z, 0.6, P, 2), { tone: "mid", crease: "none" }));
  const zt = z + 0.6;
  out.push(topText(lp.x + 2.2, lp.y + 3.8, zt, "before_tool_callback", 2, "mid"));
  out.push(topText(lp.x + 2.2, lp.y + 7, zt, "setpoint 20–26 °C · step ≤ 2 °C", 1.6, "lo"));
  out.push(topText(lp.x + 2.2, lp.y + 9.6, zt, "one change per room / 10 min", 1.6, "lo"));
  out.push(topText(lp.x + 2.2, lp.y + 12.2, zt, "sensor vs twin > 3 °C: stop", 1.6, "lo"));
  out.push(screws(k.corners(lp, 1.2), zt, 0.3));
  for (const x of [WATCH.x, RELAY.x, BEACON.x]) out.push(S(k.cylinder(x, PANEL.y + 1.5, 1.6, z, 0.8, P, 16), { tone: "lo" }));
  out.push(screws(k.corners(PANEL, 2.6), z, 0.4));
  return out.join("");
}
const knob = () => S(k.cylinder(DIAL.x, DIAL.y, 3.4, DIAL.z, 2.4, P, 28, 0.3), { tone: "mid", inner: L(k.knurl(DIAL.x, DIAL.y, 3.4, DIAL.z + 0.4, DIAL.z + 2, 18, P), { tone: "faint" }) }) +
  Dt([at([DIAL.x, DIAL.y, DIAL.z + 2.4])], { size: 0.45 });

// the printed map at rest, for the static drawing and the thumbnail: 60 people, the sweep done
// (the page script redraws it with the same rules)
function staticPrints(p = 60) {
  const z = BED_H + 0.6, out = [];
  GRID[p].forEach((row, r) => row.forEach((m, c) => {
    const x = cx(c), y = cy(r) - 3.4;
    if (m > 0) {
      const s = 4 + 8 * (m / 360), h = s / 2, gap = m >= 90 ? 1.1 : 2.2, d = [k.onTop([[x - h, y - h], [x + h, y - h], [x + h, y + h], [x - h, y + h]], z, P, true)];
      for (let t = -h + gap; t < h - 0.2; t += gap) d.push(k.lineOnTop([x - h, y + t], [x + h, y + t], z, P));
      out.push(L(d.join(""), { tone: "hi" }));
    } else out.push(L(k.ring(x, y, 2.2, z, P, 20), { tone: "mid" }));
    out.push(k.faceTextSvg(k.topMatrix([x, y + 10.2], z, P, "x"), String(m), { size: 3.2, tone: m ? "hi" : "mid", anchor: "middle" }));
  }));
  return out.join("");
}
const park = (z = 0, hx = PARK[0]) => { const o = at([0, 0, 0]), q = at([hx, PARK[1], z]); return ` transform="translate(${(q[0] - o[0]).toFixed(2)} ${(q[1] - o[1]).toFixed(2)})"`; };

// ---------- assemble ----------
const part = (id, svg) => `<g data-part="${id}">${svg}</g>`;
const FIGURE_LABEL = `A sweep table for a heat-wave afternoon on Floor 3. A gantry head steps over a four by four map, outside peak temperature across and HVAC capacity down, and prints in each cell the minutes the worst room spends above 27 °C. Limit-switch fence rails then rise around the cells that stayed below 27 °C: the safety envelope. On the panel in front, the agent's setpoint dial has stop pins at 20 and 26 °C, and three lamps show the envelope's verdict: sent, blocked, or stop and alert. A relay sends allowed changes over MQTT, and an alert beacon lights when the head's roller trips a fence switch.`;

const BODY = [
  plate(),
  part("beacon", beacon() + `<g data-lens>${lens()}</g>` + cap()),
  part("relay", relay() + `<g data-plunger>${plunger()}</g>`),
  part("map", bed() + `<g data-prints>${staticPrints()}</g>`),
  part("watchdog", watchdog() + `<g data-whand></g>`),
  part("fence", `<g data-fence></g>`),
  part("gantry", `<g data-bridge${park(0, 0)}>${bridge()}</g><g data-pin${park(PIN.up)}>${pin()}</g><g data-tripsw></g><g data-head${park()}>${head()}</g>`),
  part("dial", panel() + `<g data-pointer></g><g>${knob()}</g>`),
  part("relay", cables() + outlet()),
];
const svg = k.figureSvg({ width: W, height: H, label: FIGURE_LABEL, body: BODY });

// ---------- parts ----------
const PARTS = [
  { id: "map", act: 2, title: "The sweep map", fact: "4 temperatures × 4 capacities × 3 occupancies, 10 seeds: 480 runs", text: "Every combination of outside peak (30, 34, 38, 42 °C), HVAC capacity (100, 75, 50, 0 %; 50 % is one of two units failed at 14:00) and occupancy (20, 60, 100 people), each run with 10 seeds. Each cell is the minutes the worst room spends above 27 °C, worst seed, not the average." },
  { id: "gantry", act: 1, title: "Gantry head", fact: "a sweep, not a spot-check: every cell is visited", text: "The head visits every cell and prints what the twin found there. Tested one at a time, 38 °C, a failed unit and a full floor are each fine; only the sweep runs them together. Later the head's roller follows the afternoon across the map." },
  { id: "fence", act: 3, title: "Limit-switch fence", fact: "the envelope: states the sweep showed safe", text: "Fence rails rise around the cells where no room went above 27 °C. Every number in an envelope should point to a sweep result: outside what was tested isn't inside the envelope. A roller that reaches a rail trips its switch." },
  { id: "dial", act: 5, title: "Setpoint dial", fact: "state limit 20–26 °C · step ≤ 2 °C · 10 min per room", text: "The agent proposes setpoints; the envelope is code outside the agent, in a before_tool_callback, so its reasoning can't talk its way past the stop pins at 20 and 26 °C. A request to pre-cool every room to 16 °C stops at the pin and is blocked." },
  { id: "watchdog", act: 6, title: "Sensor watchdog", fact: "stop and alert: a sensor unchanged for 20 min in a heat wave", text: "A timer that runs while r2's reading doesn't change. A real sensor drifts every few minutes; one stuck at 22 °C on a heat-wave afternoon does not. At 20 minutes the watchdog trips stop and alert, so the twin's false calm can't carry a setpoint change past the envelope. Without it, the lecture's log shows r2 raised to 25 °C, allowed, while r2 overheated." },
  { id: "relay", act: 4, title: "MQTT relay", fact: "allowed: the set_setpoint call goes out over MQTT", text: "Only a proposal the envelope allows reaches the building: the relay presses and the setpoint goes out over MQTT. Every proposal, sent or not, is logged with the twin's state, the verdict and the reason." },
  { id: "beacon", act: 7, title: "Alert beacon", fact: "stop and alert: the agent stops, a person is told", text: "When the building is in a state the sweep showed fails, or a sensor and the twin's prediction differ by more than 3 °C, the agent stops acting and a person is told. A stop that tells no one just leaves the room hot." },
];

const unit = (v) => { const o = at([0, 0, 0]); const p = at(v); return [p[0] - o[0], p[1] - o[1]]; };
const DATA = {
  P, W, H, TO, CAP, OCC, GRID, SP, G, BED_H, PARK, PIN, DIAL, LAMP, WATCH, WATCH_C,
  parts: Object.fromEntries(PARTS.map(({ id, act, fact }) => [id, { act, fact }])),
  E: { x: unit([1, 0, 0]), y: unit([0, 1, 0]), z: unit([0, 0, 1]) },
  callAt: {
    relay: at([RELAY.x - 4.5, RELAY.y, RELAY.h + 3]), beacon: at([BEACON.x, BEACON.y, 22]), watch: at([WATCH_C[0], WATCH_C[1], WATCH.h + 1]),
    dial: at([DIAL.x, DIAL.y - 4, DIAL.z + 1]), lamps: Object.fromEntries(Object.entries(LAMP).map(([key, x]) => [key, at([x, ROW_Y, PANEL_H + 1.1])])),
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
const prev = btn("prev"), next = btn("next"), occBtn = btn("occbtn");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const q = (s) => stage.querySelector(s);
const all = (s, key) => Object.fromEntries([...stage.querySelectorAll(s)].map((e) => [e.dataset[key], e]));
const printsEl = q("[data-prints]"), fenceEl = q("[data-fence]"), tripEl = q("[data-tripsw]"), bridgeEl = q("[data-bridge]"), headEl = q("[data-head]"), pinEl = q("[data-pin]");
const whandEl = q("[data-whand]"), wreadEl = q("[data-wread]");
const pointerEl = q("[data-pointer]"), plungerEl = q("[data-plunger]"), lensEl = q("[data-lens]");
const lamps = all("[data-lamp]", "lamp"), occLamps = all("[data-occ]", "occ");
const groups = [...stage.querySelectorAll("[data-part]")];
const setT = (el, v) => { const dx = v[0], dy = v[1]; const t = Math.abs(dx) + Math.abs(dy) < 0.01 ? "" : "translate(" + dx.toFixed(2) + " " + dy.toFixed(2) + ")"; if (el._t !== t) { el._t = t; t ? el.setAttribute("transform", t) : el.removeAttribute("transform"); } };
const mv = (x, y, z) => [D.E.x[0] * x + D.E.y[0] * y + D.E.z[0] * z, D.E.x[1] * x + D.E.y[1] * y + D.E.z[1] * z];
const setLit = (el, on) => { for (const s of el.querySelectorAll(".iso-solid")) { if (on) s.setAttribute("data-lit", ""); else s.removeAttribute("data-lit"); } };
const setText = (el, t) => { if (el.textContent !== t) el.textContent = t; };
const follow = (x, target, rate, dt, eps = 0.02) => { const nx = target + (x - target) * Math.exp(-rate * dt); return Math.abs(nx - target) < eps ? target : nx; };
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
function announce(text) { if (liveText.textContent !== text) liveText.textContent = text; }
const cx = (c) => D.G.x0 + D.G.p * (c + 0.5), cy = (r) => D.G.y0 + D.G.p * (r + 0.5);
const deg = (t) => (-135 + ((t - D.SP.d0) / (D.SP.d1 - D.SP.d0)) * 270) * Math.PI / 180;

// ---------- the sweep: visit order and the map ----------
const ORDER = [];
for (let r = 0; r < 4; r++) for (let j = 0; j < 4; j++) ORDER.push([r, r % 2 ? 3 - j : j]);
let occIx = 1;
const grid = () => D.GRID[D.OCC[occIx]];
const safe = (r, c) => r >= 0 && r < 4 && c >= 0 && c < 4 && grid()[r][c] === 0;
const label = (r, c) => D.TO[c] + " °C · " + Math.round(D.CAP[r] * 100) + "%";

// the afternoon the roller follows, in cells: start at 34 °C with both units, warm to the 38 °C
// peak, then a unit fails at 14:00 and capacity falls to 50 %
const ROUTE = [[0, 1], [0, 2], [1, 2], [2, 2]];
function routeTrip() {
  // walk the route; the first edge into an unsafe cell is where the roller meets the fence
  for (let i = 1; i < ROUTE.length; i++) {
    const [r, c] = ROUTE[i];
    if (!safe(r, c)) { const [r0, c0] = ROUTE[i - 1]; return { i, dist: (i - 1) + 0.5 - 7.1 / D.G.p, edge: [r0, c0, r - r0, c - c0], cell: [r, c] }; }
  }
  return null;
}
const routeAt = (u) => { const i = Math.min(ROUTE.length - 2, Math.floor(u)), f = u - i, a = ROUTE[i], b = ROUTE[i + 1]; return [cx(a[1] + (b[1] - a[1]) * f), cy(a[0] + (b[0] - a[0]) * f)]; };

function printsSvg(n, litCell) {
  // a pen plotter's print: a square as large as the minutes, hatched denser past 90 min, or a ring at 0
  const z = D.BED_H + 0.6, out = [];
  for (let i = 0; i < n; i++) {
    const [r, c] = ORDER[i], m = grid()[r][c], x = cx(c), y = cy(r) - 3.4;
    const lit = !!litCell && litCell[0] === r && litCell[1] === c, tone = lit ? "lit" : "hi";
    if (m > 0) {
      const s = 4 + 8 * (m / 360), h = s / 2, gap = m >= 90 ? 1.1 : 2.2, d = [];
      d.push(onTop([[x - h, y - h], [x + h, y - h], [x + h, y + h], [x - h, y + h]], z, D.P, true));
      for (let t = -h + gap; t < h - 0.2; t += gap) d.push(lineOnTop([x - h, y + t], [x + h, y + t], z, D.P));
      out.push(lineSvg(d.join(""), { tone }));
    } else out.push(lineSvg(ring(x, y, 2.2, z, D.P, 20), { tone: "mid" }));
    out.push(faceTextSvg(topMatrix([x, y + 10.2], z, D.P, "x"), String(m), { size: 3.2, tone: m ? "hi" : "mid", anchor: "middle" }));
  }
  return out.join("");
}
function fenceSvg(rise, tripEdge) {
  if (rise < 0.04) return ["", ""];
  const z = D.BED_H + 0.3, p = D.G.p, x0 = D.G.x0, y0 = D.G.y0, items = [], trip = [], posts = new Map();
  const h = 2.8 * rise, hs = 4.2 * rise;
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    if (!safe(r, c)) continue;
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      if (safe(r + dr, c + dc)) continue;
      const inside = r + dr >= 0 && r + dr < 4 && c + dc >= 0 && c + dc < 4;
      let a, b;
      if (dr) { const y = y0 + p * (r + (dr > 0 ? 1 : 0)); a = [x0 + p * c, y]; b = [x0 + p * (c + 1), y]; }
      else { const x = x0 + p * (c + (dc > 0 ? 1 : 0)); a = [x, y0 + p * r]; b = [x, y0 + p * (r + 1)]; }
      const railPlan = dr ? { x: a[0] + 1, y: a[1] - 0.6, w: p - 2, d: 1.2, r: 0.3 } : { x: a[0] - 0.6, y: a[1] + 1, w: 1.2, d: p - 2, r: 0.3 };
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      items.push([depthOf([mid[0], mid[1], z], D.P), solidSvg(slabOf(railPlan, z, h, D.P, 1, 0.2), { tone: "mid" })]);
      for (const q of [a, b]) posts.set(q.join(","), q);
      if (inside) {
        // a limit switch on the safe side of the rail, its roller arm facing into the cell
        const tripped = tripEdge && tripEdge[0] === r && tripEdge[1] === c && tripEdge[2] === dr && tripEdge[3] === dc;
        const n = [-dr, -dc], sx = mid[0] + n[1] * 2.2, sy = mid[1] + n[0] * 2.2;
        const body = dr ? { x: sx - 3.2, y: sy - 1.6, w: 6.4, d: 3.2, r: 0.4 } : { x: sx - 1.6, y: sy - 3.2, w: 3.2, d: 6.4, r: 0.4 };
        const ax = sx + n[1] * 2.4, ay = sy + n[0] * 2.4, arm = tripped ? 0 : 0.8;
        (tripped ? trip : items).push([depthOf([sx, sy, z], D.P) + 0.01, solidSvg(slabOf(body, z, hs, D.P, 1, 0.3), { tone: "hi", lit: tripped }) +
          solidSvg(cylinder(ax + n[1] * arm, ay + n[0] * arm, 0.8, z + hs * 0.35, hs * 0.4, D.P, 12), { tone: "mid", lit: tripped })]);
      }
    }
  }
  for (const q of posts.values()) items.push([depthOf([q[0], q[1], z], D.P) + 0.02, solidSvg(cylinder(q[0], q[1], 1, z, h + 0.8, D.P, 14), { tone: "lo" })]);
  return [items.sort((a, b) => a[0] - b[0]).map((i) => i[1]).join(""), trip.map((i) => i[1]).join("")];
}
function whandSvg(m) {
  const [x, y] = D.WATCH_C, z = D.WATCH.h + 0.6, wd = (v) => (-135 + (v / D.WATCH.span) * 270) * Math.PI / 180;
  const a = wd(m), len = D.WATCH.r - 1.2, w = 0.55, sx = Math.sin(a), sy = -Math.cos(a), px = Math.cos(a), py = Math.sin(a), hit = m >= D.WATCH.lim;
  const pts = [[x + px * w, y + py * w], [x + sx * len + px * 0.2, y + sy * len + py * 0.2], [x + sx * len - px * 0.2, y + sy * len - py * 0.2], [x - px * w, y - py * w]];
  // the trip pin sits just past the 20-minute mark, where the hand meets it
  const b = wd(D.WATCH.lim) + 0.12, rr = D.WATCH.r - 2.4, pxx = x + Math.sin(b) * rr, pyy = y - Math.cos(b) * rr;
  const items = [[depthOf([x + sx * len * 0.5, y + sy * len * 0.5, z], D.P), solidSvg(extrude(pts, z, 0.5, D.P), { tone: "hi", lit: hit })],
    [depthOf([pxx, pyy, z], D.P), solidSvg(cylinder(pxx, pyy, 0.6, z, 1.4, D.P, 12), { tone: "lo", lit: hit })]];
  return items.sort((p, q) => p[0] - q[0]).map((i) => i[1]).join("") + solidSvg(cylinder(x, y, 1.1, z + 0.5, 0.6, D.P, 14), { tone: "mid" });
}
function pointerSvg(t) {
  const a = deg(t), z = D.DIAL.z + 0.5, len = D.DIAL.r - 1.6, w = 0.75;
  const sx = Math.sin(a), sy = -Math.cos(a), px = Math.cos(a), py = Math.sin(a);
  const ringPts = [[D.DIAL.x + px * w, D.DIAL.y + py * w], [D.DIAL.x + sx * len + px * 0.25, D.DIAL.y + sy * len + py * 0.25], [D.DIAL.x + sx * len - px * 0.25, D.DIAL.y + sy * len - py * 0.25], [D.DIAL.x - px * w, D.DIAL.y - py * w]];
  const items = [[depthOf([D.DIAL.x + sx * len * 0.5, D.DIAL.y + sy * len * 0.5, z], D.P), solidSvg(extrude(ringPts, z, 0.6, D.P), { tone: "hi", lit: true })]];
  for (const lim of [D.SP.lo, D.SP.hi]) {
    const b = deg(lim) + (lim === D.SP.lo ? -1 : 1) * 0.09, rr = D.DIAL.r - 3.4, x = D.DIAL.x + Math.sin(b) * rr, y = D.DIAL.y - Math.cos(b) * rr;
    items.push([depthOf([x, y, z], D.P), solidSvg(cylinder(x, y, 0.75, D.DIAL.z, 1.8, D.P, 12), { tone: "lo" })]);
  }
  return items.sort((p, q) => p[0] - q[0]).map((i) => i[1]).join("");
}

// ---------- steps ----------
const STEPS = 7;
let ph = 0, selected = null;
// the machine's state, eased toward each step's goal
const M = { sweep: 0, hx: D.PARK[0], hy: D.PARK[1], lift: 1, u: 0, onRoute: false, fence: 0, dial: 24, plunger: 0, hold: 0, watch: 0 };
function goal() {
  const trip = routeTrip();
  const uEnd = ph >= 7 ? ROUTE.length - 1 : ph >= 4 ? 1 : 0;
  const stopAt = trip && trip.dist < uEnd ? trip.dist : uEnd;
  const tripped = ph >= 4 && trip && trip.dist < uEnd;
  const blockedTry = ph === 5 && !tripped;
  return { trip, uEnd: stopAt, tripped, edge: tripped ? trip.edge : null,
    sent: ph === 4 && !tripped, blocked: blockedTry, dial: ph === 4 && !tripped ? 23 : ph >= 5 ? 23 : 24 };
}
let pressT = 0, blockT = 0;
function update(dt, calm) {
  let busy = false;
  const g = goal();
  // the sweep timeline
  const sweepGoal = ph >= 1 ? ORDER.length : 0;
  if (ph >= 2 || calm) M.sweep = sweepGoal;
  else if (ph === 0) M.sweep = 0;
  else if (M.sweep < sweepGoal) { M.sweep = Math.min(sweepGoal, M.sweep + dt * 1.5); busy = true; }
  let tx, ty, lift, dip = 0;
  if (ph === 1 && M.sweep < ORDER.length) {
    const i = Math.floor(M.sweep), f = M.sweep - i, [r, c] = ORDER[i];
    const from = i === 0 ? D.PARK : [cx(ORDER[i - 1][1]), cy(ORDER[i - 1][0])];
    const e = ease(f / 0.55);
    tx = from[0] + (cx(c) - from[0]) * e; ty = from[1] + (cy(r) - from[1]) * e;
    lift = 0.5; dip = f > 0.55 ? Math.sin(Math.PI * (f - 0.55) / 0.45) : 0;
    M.hx = tx; M.hy = ty; M.lift = lift - dip * 0.6; M.onRoute = false; M.u = 0;
  } else {
    // parked, or riding the route with the roller down
    const onRoute = ph >= 4;
    if (onRoute) {
      const start = [cx(ROUTE[0][1]), cy(ROUTE[0][0])];
      if (!M.onRoute) {
        const d = Math.hypot(M.hx - start[0], M.hy - start[1]);
        if (calm || d < 0.3) { M.hx = start[0]; M.hy = start[1]; M.lift = calm ? 0 : follow(M.lift, 0, 6, dt); if (M.lift === 0) { M.onRoute = true; M.u = 0; } }
        else { M.lift = follow(M.lift, 1, 6, dt); if (M.lift > 0.8) { M.hx = follow(M.hx, start[0], 4.5, dt, 0.05); M.hy = follow(M.hy, start[1], 4.5, dt, 0.05); } }
        busy = !M.onRoute || busy;
      }
      if (M.onRoute) {
        M.u = calm ? g.uEnd : follow(M.u, g.uEnd, 2.8, dt, 0.004);
        if (M.u !== g.uEnd) busy = true;
        [M.hx, M.hy] = routeAt(M.u);
      }
    } else {
      const parkAt = ph === 1 ? [cx(ORDER[15][1]), cy(ORDER[15][0])] : D.PARK;
      M.onRoute = false;
      M.lift = calm ? 1 : follow(M.lift, 1, 6, dt);
      if (calm || M.lift > 0.8) { M.hx = calm ? parkAt[0] : follow(M.hx, parkAt[0], 3.2, dt, 0.05); M.hy = calm ? parkAt[1] : follow(M.hy, parkAt[1], 3.2, dt, 0.05); }
      if (M.hx !== parkAt[0] || M.hy !== parkAt[1] || M.lift !== 1) busy = true;
    }
  }
  // the fence rises after the sweep
  M.fence = calm ? (ph >= 3 ? 1 : 0) : follow(M.fence, ph >= 3 ? 1 : 0, 3.4, dt, 0.005);
  if (M.fence !== (ph >= 3 ? 1 : 0)) busy = true;
  // the watchdog runs once r2's sensor sticks, until it reaches the 20-minute pin
  const wGoal = ph >= 6 ? D.WATCH.lim : 0;
  M.watch = calm ? wGoal : M.watch < wGoal ? Math.min(wGoal, M.watch + dt * 8) : follow(M.watch, wGoal, 6, dt, 0.05);
  if (M.watch !== wGoal) busy = true;
  const stuck = ph >= 6 && M.watch >= D.WATCH.lim;
  // the dial: a blocked request swings to the stop pin, holds, then springs back
  const arrived = !(ph >= 4) || (M.onRoute && M.u === g.uEnd);
  if (g.blocked && arrived) { blockT += calm ? 9 : dt; if (blockT < 1.6) busy = true; } else blockT = 0;
  const dialGoal = g.blocked && blockT < 1.6 && !calm ? D.SP.lo : g.dial;
  M.dial = calm ? dialGoal : follow(M.dial, dialGoal, blockT > 0 && blockT < 1.6 ? 5 : 4, dt, 0.01);
  if (M.dial !== dialGoal) busy = true;
  // the relay presses once when a change is sent
  if (g.sent && arrived) { pressT += calm ? 9 : dt; if (pressT < 1.2) busy = true; } else pressT = 0;
  const pGoal = g.sent && arrived && (calm || pressT > 0.3) ? 1 : 0;
  M.plunger = calm ? pGoal : follow(M.plunger, pGoal, 9, dt, 0.01);
  if (M.plunger !== pGoal) busy = true;

  // draw
  const n = Math.min(ORDER.length, Math.floor(M.sweep + 0.22));
  const litCell = ph === 2 ? [2, 2] : g.tripped ? g.trip.cell : null;
  const pk = n + "|" + occIx + "|" + (litCell || "");
  if (printsEl._k !== pk) { printsEl._k = pk; printsEl.innerHTML = printsSvg(n, litCell); }
  const tripNow = g.tripped && arrived;
  const fk = Math.round(M.fence * 40) + "|" + occIx + "|" + (tripNow ? g.edge.join(",") : "");
  if (fenceEl._k !== fk) { fenceEl._k = fk; [fenceEl.innerHTML, tripEl.innerHTML] = fenceSvg(M.fence, tripNow ? g.edge : null); }
  setT(bridgeEl, mv(0, M.hy, 0));
  setT(headEl, mv(M.hx, M.hy, 0));
  setT(pinEl, mv(M.hx, M.hy, M.lift * D.PIN.up - (ph === 1 ? 0.4 * dip : 0)));
  const dk = M.dial.toFixed(2);
  if (pointerEl._k !== dk) { pointerEl._k = dk; pointerEl.innerHTML = pointerSvg(M.dial); }
  setT(plungerEl, mv(0, 0, -1.8 * M.plunger));
  setLit(lamps.sent, g.sent && M.plunger > 0.5);
  setLit(lamps.blocked, g.blocked && arrived && (calm || blockT > 0.5));
  const wk = M.watch.toFixed(2);
  if (whandEl._k !== wk) { whandEl._k = wk; whandEl.innerHTML = whandSvg(M.watch); }
  setText(wreadEl, ph >= 6 ? "r2 22.0 °C" : "r2 —");
  setLit(lamps.stop, tripNow || stuck);
  setLit(lensEl, tripNow || stuck);
  D.OCC.forEach((p, i) => setLit(occLamps[i], i === occIx));
  return busy;
}

// ---------- words ----------
function stateText() {
  const g = goal(), gr = grid(), p = D.OCC[occIx];
  switch (ph) {
    case 0: return p + " people · press → to sweep";
    case 1: return "sweep · " + p + " people · 16 cells × 10 seeds";
    case 2: return "38 °C: " + gr[0][2] + " min · 50% at 34 °C: " + gr[2][1] + " min · both: " + gr[2][2] + " min";
    case 3: return "envelope: the cells that never went above 27 °C";
    case 4: return g.tripped ? "38 °C · 100%: outside the envelope · stop & alert" : "38 °C peak · both units · r2 24 → 23 °C · sent";
    case 5: return g.tripped ? "stopped · the pre-cool request is held" : "pre-cool to 16 °C · outside 20–26 °C · blocked";
    case 6: return M.watch < D.WATCH.lim ? "r2 stuck at 22.0 °C · unchanged " + Math.round(M.watch) + " min" : "r2 unchanged 20 min · stop & alert · r2 → 25 °C held";
    default: return "14:00 · a unit fails · " + dest() + " · stop & alert";
  }
}
function stepText() {
  const g = goal(), gr = grid(), p = D.OCC[occIx];
  switch (ph) {
    case 0: return "Floor 3, a heat-wave afternoon, " + p + " people. Press → to run the sweep.";
    case 1: return "Step 1 of 7: the sweep. Every outside peak with every HVAC capacity, worst of 10 seeds, minutes the worst room spends above 27 °C.";
    case 2: return "Step 2 of 7: 38 °C with both units, " + gr[0][2] + " minutes. One failed unit at 34 °C, " + gr[2][1] + " minutes. Both together, " + gr[2][2] + " minutes: a combined failure.";
    case 3: return "Step 3 of 7: limit-switch rails rise around every cell that never went above 27 °C. That is the envelope.";
    case 4: return "Step 4 of 7: " + (g.tripped ? "the afternoon warms to 38 °C and the roller meets the fence: the agent stops and a person is told." : "the afternoon warms to the 38 °C peak, inside the envelope. The agent sets r2 from 24 to 23 °C: inside 20 to 26, a 1 °C step. Sent.");
    case 5: return "Step 5 of 7: " + (g.tripped ? "the agent is stopped, so the pre-cool request is held until a person checks." : "Facilities asks to pre-cool every room to 16 °C. The dial stops at the 20 °C pin: blocked, nothing sent.");
    case 6: return "Step 6 of 7: r2's sensor sticks at 22.0 °C. The twin believes r2 is cool, and the agent wants to raise r2 to 25 °C: inside 20 to 26, a 2 °C step. But the reading hasn't changed for 20 minutes in a heat wave, so the watchdog trips: stop and alert, and the change is held.";
    default: return "Step 7 of 7: at 14:00 a unit fails at the 38 °C peak. Heading for " + dest() + ", outside the envelope, the roller trips the fence switch: the agent stops acting and the beacon alerts a person.";
  }
}
// where the afternoon was heading when the roller stopped
const dest = () => ph >= 7 && routeTrip().i > 1 ? label(2, 2) : label(0, 2);
function readoutText() { return selected ? D.parts[selected].fact : stateText(); }
const at = (x, y, z) => iso([x, y, z], D.P);
function labels() {
  const g = goal(), gr = grid(), narrow = stage.clientWidth < 520, A = D.callAt, z = D.BED_H + 1;
  const put = (id, p, [lx, ly], side, text, more = {}) => co.put(id, { at: p, dx: lx - p[0], dy: ly - p[1], side, text, ...more });
  co.begin();
  if (ph === 1 && M.sweep < 16) { const [r, c] = ORDER[Math.floor(M.sweep)]; put("run", at(cx(c), cy(r), z), [626, 34], "left", label(r, c) + " · " + D.OCC[occIx] + " people"); }
  if (ph === 2) {
    put("a", at(cx(2), cy(0), z), [626, 34], "left", "38 °C, both units: " + gr[0][2] + " min", { minor: true });
    put("b", at(cx(1), cy(2), z), [14, 300], "right", "one unit failed, 34 °C: " + gr[2][1] + " min", { minor: true });
    put("c", at(cx(2), cy(2), z), [626, 300], "left", "both: " + gr[2][2] + " min above 27 °C", { strong: true });
  }
  if (ph === 3) put("fence", at(D.G.x0 + D.G.p * 4, cy(1), z + 2), [626, 150], "left", "the envelope: every cell at 0 min", { strong: true });
  if (ph >= 4) {
    const arrived = M.onRoute && M.u === g.uEnd;
    if (g.tripped && arrived) {
      put("trip", at(M.hx, M.hy, z), [150, 70], "right", "switch tripped: " + dest() + " is outside", { strong: true });
      put("beacon", A.beacon, [626, 40], "left", "stop & alert: a person is told", { strong: true });
    } else if (ph === 4) {
      put("dial", A.dial, [14, 300], "right", "r2: 24 → 23 °C · inside 20–26, step 1", {});
      put("relay", A.relay, [626, 110], "left", "allowed: sent over MQTT", { strong: true });
    } else if (ph === 6) {
      if (M.watch >= D.WATCH.lim) put("dial", A.dial, [14, 300], "right", narrow ? "r2 → 25 °C: held" : "r2 → 25 °C: held, not sent", { minor: true });
    } else if (ph === 5) put("dial", A.dial, [14, 300], "right", narrow ? "16 °C: blocked" : "pre-cool to 16 °C: outside 20–26 °C · blocked", { strong: true });
  }
  if (ph === 6) {
    const hit = M.watch >= D.WATCH.lim;
    put("watch", A.watch, [626, 300], "left", hit ? "r2 unchanged 20 min: stop" : "r2 stuck at 22.0 °C · " + Math.round(M.watch) + " min", { strong: hit });
    if (hit) put("beacon", A.beacon, [626, 40], "left", "stop & alert: a person is told", { strong: true });
  }
  co.end();
}
function place() { setText(readout, readoutText()); labels(); }

function controls() {
  prev.disabled = ph === 0;
  next.querySelector("span").textContent = ph === STEPS ? "Next occupancy" : ph === 0 ? "Sweep" : "Step";
  occBtn.querySelector("span").textContent = D.OCC[occIx] + " people";
  stage.setAttribute("aria-valuenow", String(ph));
  stage.setAttribute("aria-valuetext", stepText());
}
function setStep(n, quiet) {
  ph = Math.max(0, Math.min(STEPS, n));
  controls();
  if (!quiet && !touring) announce(stepText());
  go();
}
function setOcc(i, n = ph) { occIx = i; setStep(n, true); }

function select(id) {
  if (selected === id) return;
  selected = id;
  for (const g of groups) { if (id && g.dataset.part === id) g.setAttribute("data-on", ""); else g.removeAttribute("data-on"); }
  if (id) stage.setAttribute("data-focus", ""); else stage.removeAttribute("data-focus");
  for (const item of items) { if (item.dataset.select === id) item.setAttribute("data-on", ""); else item.removeAttribute("data-on"); }
  if (id) announce(D.parts[id].fact);
}

// ---------- loop, tour and input ----------
const TOUR = [1, 2, 0];
let touring = !still.matches, tourIx = 0, tourClock = 0, idleTimer = 0, visible = false, frame = 0, lastT = 0, busyNow = true;
function tourTick(dt) {
  tourClock += dt;
  const hold = ph === 0 ? 1.4 : ph === STEPS ? 5 : ph === 2 || ph === 6 ? 4.2 : 3;
  if (!busyNow && tourClock > hold) {
    tourClock = 0;
    if (ph < STEPS) setStep(ph + 1, true);
    else { tourIx = (tourIx + 1) % TOUR.length; setOcc(TOUR[tourIx], 0); }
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
    touring = true; tourIx = 0; tourClock = 0; setOcc(TOUR[0], 0); go();
  }, 12000);
}
const forward = () => { hold(); if (ph === STEPS) { setOcc((occIx + 1) % 3, 0); announce(stepText()); } else setStep(ph + 1); };
const back = () => { hold(); setStep(ph - 1); };
const toEnd = () => { hold(); setStep(STEPS); };
const nextOcc = () => { hold(); select(null); setOcc((occIx + 1) % 3); announce(D.OCC[occIx] + " people. " + stepText()); };

new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) go(); }, { rootMargin: "120px 0px" }).observe(stage);
const partAt = (t) => t.closest && t.closest("[data-part]");
stage.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; const g = partAt(e.target); select(g ? g.dataset.part : null); place(); });
stage.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { select(null); place(); } });
stage.addEventListener("click", (e) => { hold(); const g = partAt(e.target); if (!g) { select(null); return place(); } if (e.pointerType !== "mouse") select(selected === g.dataset.part ? null : g.dataset.part); place(); });
stage.addEventListener("keydown", (e) => {
  const keys = { ArrowRight: forward, ArrowDown: forward, " ": forward, Enter: forward, ArrowLeft: back, ArrowUp: back, Home: () => { hold(); setStep(0); }, End: toEnd, p: nextOcc, P: nextOcc, Escape: () => { hold(); select(null); place(); } };
  if (!keys[e.key] || e.metaKey || e.ctrlKey || e.altKey) return;
  e.preventDefault(); keys[e.key]();
});
prev.addEventListener("click", back);
next.addEventListener("click", forward);
occBtn.addEventListener("click", nextOcc);
btn("end").addEventListener("click", toEnd);
for (const item of items) {
  const id = item.dataset.select;
  item.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { hold(); select(id); place(); } });
  item.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { select(null); place(); } });
  const pick = () => { hold(); select(id); setStep(D.parts[id].act, true); go(); place(); };
  item.addEventListener("click", pick);
  item.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
  item.addEventListener("focus", () => { hold(); select(id); place(); });
  item.addEventListener("blur", () => { select(null); place(); });
}
setStep(0, true);
if (still.matches) setStep(STEPS, true);
update(0, true);
place();
`;

const plateBody = k.plateHtml({
  fig: "Fig 28",
  title: "Safety envelope · sweep it, fence it, stop at the edge",
  hint: "← → step · P people · L labels · F expand",
  readout: "press → to sweep",
  keys: [
    { mark: "lit", label: "Lit: the combined-failure cell, the dial's pointer, the verdict, and a tripped switch or watchdog with its beacon" },
    { mark: "raised", label: "Printed squares grow with the minutes the worst room spends above 27 °C; a ring is 0 min" },
  ],
  caption: `The sweep is AIC 4's: outside peak 30–42 °C × HVAC capacity 100–0 % (50 % is one of two units failed at 14:00) × 20, 60 or 100 people, 10 seeds each, 480 runs. Each cell's minutes come from the AI 440 Module 4 simulator's simplified thermal formula, worst seed, so they are illustrative of the build, not its output. The limits are the lecture's: setpoints 20–26 °C, steps of at most 2 °C, one change per room every 10 minutes, and stop and alert when the building is in a state the sweep showed fails or a sensor and the twin disagree by more than 3 °C. The stuck sensor is the lecture's: r2's sensor stuck at 22 °C while the agent raised r2 to 25 °C; the watchdog is the AIC's own example rule, a sensor unchanged for 20 minutes during a heat wave. Drawing the envelope as the cells at 0 minutes, and the afternoon's path across the map, are this figure's simplifications.`,
  body: `<div class="iso-stage" tabindex="0" role="slider" aria-label="Safety envelope sweep table. Arrow keys step through the sweep, the envelope and the agent's afternoon; End runs it to the end; P changes the number of people; hover or tap a part to read about it." aria-valuemin="0" aria-valuemax="7" aria-valuenow="0" aria-valuetext="ready">${svg}${calloutLayer(W, H)}</div>
<div class="pc-controls"><button type="button" class="pc-btn" data-prev aria-label="Back one step" disabled>←</button><button type="button" class="pc-btn pc-next" data-next><span>Sweep</span> →</button><button type="button" class="pc-btn" data-end aria-keyshortcuts="End">Run to end</button><span class="pc-right"></span><button type="button" class="pc-btn" data-occbtn aria-keyshortcuts="P">Floor: <span>60 people</span></button>${LABELS_BUTTON}${EXPAND_BUTTON}<span class="pc-live" aria-live="polite" data-live></span></div>`,
});

const html = embedHtml({
  slug: "safety-envelope",
  plate: plateBody,
  parts: partsHtml(PARTS, { tip: "Point at a part, or focus it, to find it in the figure. Click or press Enter to step the machine to it." }),
  css: CALLOUT_CSS,
  task: "Run it to the end with 60 people: which two conditions trip the switch together? Then switch to 100 people and run it again: where does the roller stop now, and why does the agent never send r2's change?",
  live,
});
page("safety-envelope", html, {
  title: "Anatomy of a safety envelope",
  lede: "A sweep table that maps a heat-wave afternoon, fences the cells it showed safe with limit switches, and stops the agent and calls a person when the afternoon reaches the fence.",
  credit: `From AI 440 Module 4, What-If Testing &amp; Safe Autonomous Decisions (City University of Seattle, CC BY 4.0). The sweep, the cell values and the limits are the module's lecture and its What-If &amp; Safety Envelope Simulator.`,
});
