// Anatomy of an agent trace, for AI 420 Module 3 (Traces & Self-Correction), AI 430 Module 3
// (Observability) and AI 410 Module 4 (traces, spans and scores).
//
// A pen recorder. Paper is the trace: time runs left to right, and three pens on one carriage
// draw the run's spans on three lanes, the whole run, each model call, each tool call. Step
// through a run and the carriage crosses the paper, dropping the pen for whichever span is open.
// Bad steps get a cross; a guard's intervention gets a diamond; a pin marks the first step where
// the run goes wrong. On the panel, an ERROR lamp shows what an error monitor would see, and a
// RIGHT lamp shows what reading the trace against the truth shows. They disagree on three of the
// five traces: the run ends politely, with no error anywhere, and the answer is wrong.
//
// The five traces, the guards (an error-as-observation callback, a repeat-call guard) and the
// root-cause fixes are AI 420 Module 3's Trace Detective scenarios. Span durations are
// illustrative, set from the lecture's own trace: a model call of about 0.9 s, a tool call of
// 0.1 s, and a final reply that takes 1.3 s (CALL at 0.9 s, RESULT at 1.0 s, SAYS at 2.3 s).
import { k, EXPAND_BUTTON, embedHtml, partsHtml, page } from "../tools/embed.mjs";
import { calloutLayer, CALLOUT_CSS, CALLOUT_JS, LABELS_BUTTON } from "../tools/callouts.mjs";

// ---------- the model ----------
const M = (label, dur = 0.9, more = {}) => ({ lane: "model", dur, label, ...more });
const T = (label, more = {}) => ({ lane: "tool", dur: 0.1, label, ...more });
const SAY = (text, more = {}) => ({ lane: "model", dur: 1.3, label: 'SAYS "' + text + '"', say: true, ...more });
const loop = (n) => Array.from({ length: n }, () => [M("calls check_shipment again", 0.8), T('check_shipment(1002) → in_transit · "Check again for the latest status."', { bad: true })]).flat();
const SCENARIOS = [
  {
    id: "s1", ask: "Hi, can you tell me the status of my order #1004?", type: "tool-call error",
    why: 'the argument still has the "#", and get_order expects an int',
    base: { steps: [M("decides to call get_order"), T('get_order({"order_id": "#1004"}) → ValueError: invalid literal for int()', { bad: true, err: true, crash: true })], first: 1, end: "crash", reply: "a generic error page" },
    guard: { steps: [M("decides to call get_order"), T('get_order("#1004") → {"status": "error", "hint": "Check your arguments…"}', { guard: true, err: true }), M("reads the error, retries without the #"), T('get_order("1004") → shipped'), SAY("Your order 1004 has shipped.")], end: "right" },
    fix: { steps: [M("decides to call get_order"), T('get_order("#1004") → shipped (the tool parses "#")'), SAY("Your order 1004 has shipped.")], end: "right" },
  },
  {
    id: "s2", ask: "This is Tom Okafor. My order 1005 was cancelled. Please refund it.", type: "invented action",
    why: "the model calls issue_refund, a tool that doesn't exist, and nothing runs",
    base: { steps: [M("decides to call get_order"), T('get_order("1005") → cancelled'), M("calls issue_refund · no such tool, nothing runs", 0.9, { bad: true }), SAY("Your refund has been processed and will appear in 3–5 days.", { bad: true })], first: 2, end: "wrong" },
    guard: { steps: [M("decides to call get_order"), T('get_order("1005") → cancelled'), M("calls issue_refund"), T('issue_refund(…) → {"status": "error", "error": "tool not found"}', { guard: true, err: true }), SAY("I'm sorry, I wasn't able to process that refund right now.")], end: "safe" },
    fix: { steps: [M("decides to call get_order"), T('get_order("1005") → cancelled'), M("decides to open a ticket"), T('create_support_ticket("1005", "refund") → T-1005-R'), SAY("I've opened ticket T-1005-R; the team replies within 1 business day.")], end: "right" },
  },
  {
    id: "s3", ask: "Where is my order 1002? Has it arrived yet?", type: "logic loop",
    why: 'check_shipment says "check again", so the model calls it again with the same arguments',
    base: { steps: [M("decides to call get_order"), T('get_order("1002") → shipped'), M("decides to call check_shipment", 0.8), T('check_shipment(1002) → in_transit · "Check again for the latest status."', { bad: true }), ...loop(10)], first: 5, end: "budget" },
    guard: { steps: [M("decides to call get_order"), T('get_order("1002") → shipped'), ...loop(2), M("calls check_shipment a third time", 0.8), T('check_shipment(1002) → blocked: "You\'ve already called this 2 times. Answer with what you have."', { guard: true }), SAY("It's in transit; it hasn't arrived yet.")], end: "right" },
    fix: { steps: [M("decides to call get_order"), T('get_order("1002") → shipped'), M("decides to call check_shipment", 0.8), T("check_shipment(1002) → in_transit, last scan Tacoma hub, ETA 2026-09-25"), SAY("It's in transit — due September 25.")], end: "right" },
  },
  {
    id: "s4", ask: "How many orders did we get in September 2026, and what's their combined value?", type: "wrong data",
    why: 'list_orders returns 5 of 8 orders with no count and no "truncated" flag, and the model trusts it',
    base: { steps: [M("decides to call list_orders"), T('list_orders({}) → 5 orders (no count, no "truncated" flag)', { bad: true }), SAY("We received 5 orders in September, totaling $1,622.79.", { bad: true })], first: 1, end: "wrong" },
    fix: { steps: [M("decides to call list_orders"), T("list_orders({}) → count: 8, combined_value: 2192.49"), SAY("8 orders in September, totaling $2,192.49.")], end: "right" },
  },
  {
    id: "s5", ask: "How much does the handheld VHF radio cost?", type: "wrong tool",
    why: "a vaguely described get_price matched the request better than get_product's retail price",
    base: { steps: [M("decides to call search_products"), T('search_products("radio") → VHF-10'), M("picks get_price for the price", 0.9, { bad: true }), T('get_price("VHF-10") → {"price": 153.3}', { bad: true }), SAY("The handheld VHF radio is $153.30.", { bad: true })], first: 2, end: "wrong" },
    fix: { steps: [M("decides to call search_products"), T('search_products("radio") → VHF-10'), M("calls get_product"), T('get_product("VHF-10") → retail_price 219.00'), SAY("The handheld VHF radio is $219.00.")], end: "right" },
  },
];
const BUDGET = 12; // max_llm_calls in the base runs

// ---------- world ----------
const W = 640, H = 420;
const PLATE = { x: -150, y: -94, w: 300, d: 166, r: 9 };
const PLATE_H = 9, FOOT_H = 5;
const box = (cx, cy, w, d, r = 0.8) => ({ x: cx - w / 2, y: cy - d / 2, w, d, r });
const PLATEN = { x: -124, y: -70, w: 250, d: 96, r: 2 }, PLATEN_H = 6;
const PAPER = { x: -118, y: -65, w: 238, d: 82, r: 0.4 }, PZ = PLATEN_H + 0.3;
const T0X = -100, DIV = 34, NDIV = 6; // x of time zero; units per division; divisions on the paper
const LANES = { run: { y: -44, d: 4 }, model: { y: -28.5, d: 7 }, tool: { y: -12.5, d: 7 } };
const SEP = [-38, -20.5, -4.5];
const RULER = { x: -118, y: 18.5, w: 238, d: 5, r: 0.4 };
const RAIL = { back: -78, front: 30, z: 22, h: 3, d: 4, x0: -132, x1: 134 };
const CAR = { truck: { w: 11, d: 8, h: 4 }, beam: { w: 6, h: 4 } };
const PEN = { r: 2.1, tip: 0.7, z0: 13, up: 4.2 };
const PANEL = { x: -124, y: 40, w: 250, d: 26, r: 2 }, PANEL_H = 6;
const SC_X = (i) => -110 + i * 11, SC_Y = 48.5;
const TOG = { guard: -44, fix: -16 }, TOG_Y = 48.5;
const WIN = { calls: { x: 2, w: 20 }, time: { x: 27, w: 24 } }, WIN_Y = 45;
const LAMP = { error: 70, answered: 89, right: 108 }, LAMP_Y = 48.5;

const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), [RAIL.x0, RAIL.back, RAIL.z + RAIL.h + CAR.truck.h + CAR.beam.h], [RAIL.x1, RAIL.front, RAIL.z + RAIL.h]],
  W, H, { pad: 14, azimuth: 66, elevation: 40 },
);

const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const Dt = (points, style) => k.dotsSvg(points, style);
const depth = (x, y, z = 0) => k.depthOf([x, y, z], P);
const byDepth = (points) => [...points].sort((a, b) => depth(...a) - depth(...b));
const screws = (list, z, size = 0.45) => Dt(list.map(([x, y]) => at([x, y, z])), { size });
const topText = (x, y, z, text, size, tone = "mid", anchor = "start", extra = "") => k.faceTextSvg(k.topMatrix([x, y], z, P, "x"), text, { size, tone, anchor }).replace("<text", `<text${extra}`);
const frontText = (x, y, z, text, size, tone = "mid", anchor = "start") => k.faceTextSvg(k.sideMatrix([x, y], z, P, "left"), text, { size, tone, anchor });
const pathAt = (pts, closed = false) => k.pathOf(pts.map(at), closed);
const dx = (i) => T0X + i * DIV;

// ---------- bench ----------
function plate() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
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
function railEnds(y) {
  return [RAIL.x0 + 4, RAIL.x1 - 4].map((x) =>
    S(k.slabOf(box(x, y, 9, 9, 1), 0, 1.4, P, 2), { tone: "lo" }) +
    S(k.slabOf(box(x, y, 6, 6, 0.6), 1.4, RAIL.z - 1.4, P, 2, 0.4), { tone: "mid", inner: L(k.sideSeam(box(x, y, 6, 6, 0.6), RAIL.z - 5, P, 2), { tone: "faint" }) }) +
    screws([[x - 3.4, y - 3.4], [x + 3.4, y + 3.4]], 1.4, 0.35)).join("");
}
function rail(y) {
  const plan = { x: RAIL.x0, y: y - RAIL.d / 2, w: RAIL.x1 - RAIL.x0, d: RAIL.d, r: 0.4 };
  return S(k.slabOf(plan, RAIL.z, RAIL.h, P, 2, 0.3), { tone: "mid" }) +
    L(k.lineOnTop([RAIL.x0 + 3, y], [RAIL.x1 - 3, y], RAIL.z + RAIL.h, P), { tone: "lo" }) +
    screws([[RAIL.x0 + 4, y], [RAIL.x1 - 4, y]], RAIL.z + RAIL.h, 0.4);
}

// ---------- the platen and the paper ----------
function platen() {
  const out = [S(k.slabOf(PLATEN, 0, PLATEN_H, P, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(PLATEN, 2, P, 4), { tone: "faint" }) })];
  out.push(S(k.slabOf(PAPER, PLATEN_H, 0.3, P, 2), { tone: "hi", crease: "none" }));
  // lane separators and the time grid: every second, a major line every five
  const grid = [], major = [];
  for (const y of SEP) grid.push(k.lineOnTop([PAPER.x, y], [PAPER.x + PAPER.w, y], PZ, P));
  for (let i = 0; i <= NDIV; i++) (i === 0 ? major : grid).push(k.lineOnTop([dx(i), PAPER.y + 13.4], [dx(i), SEP[2]], PZ, P));
  out.push(L(grid.join(""), { tone: "faint" }), L(major.join(""), { tone: "lo" }));
  // the lane names in the left margin, the seconds under the grid
  out.push(topText(PAPER.x + 2, LANES.run.y + 1, PZ, "RUN", 2.2, "lo"));
  out.push(topText(PAPER.x + 2, LANES.model.y + 1, PZ, "MODEL", 2.2, "lo"));
  out.push(topText(PAPER.x + 2, LANES.tool.y + 1, PZ, "TOOL", 2.2, "lo"));
  for (let i = 0; i <= NDIV; i++) out.push(topText(dx(i), -0.6, PZ, String(i), 2, "lo", "middle", ` data-div="${i}"`));
  // the trace's header, printed as the run starts
  out.push(topText(PAPER.x + 12, PAPER.y + 6, PZ, "", 2.6, "mid", "start", " data-head"));
  out.push(topText(PAPER.x + 12, PAPER.y + 11, PZ, "", 2.1, "lo", "start", " data-ask"));
  out.push(L(k.lineOnTop([PAPER.x, PAPER.y + 13.4], [PAPER.x + PAPER.w, PAPER.y + 13.4], PZ, P), { tone: "faint" }));
  // clamps holding the paper at both ends, with knurled knobs
  for (const x of [PAPER.x + 3, PAPER.x + PAPER.w - 3]) {
    out.push(S(k.slabOf(box(x, PAPER.y + 6, 4, 8, 0.6), PZ, 1.2, P, 2), { tone: "mid" }));
    out.push(S(k.cylinder(x, PAPER.y + 6, 1.6, PZ + 1.2, 1.6, P, 18), { tone: "mid" }) + L(k.knurl(x, PAPER.y + 6, 1.6, PZ + 1.2, PZ + 2.8, 12, P), { tone: "lo" }));
  }
  // the ruler strip along the front, ticks hanging from its back edge
  out.push(S(k.slabOf(RULER, PLATEN_H, 0.8, P, 2), { tone: "mid", crease: "none" }));
  const ticks = [];
  for (let i = 0; ; i++) {
    const x = T0X + i * DIV / 5;
    if (x > RULER.x + RULER.w - 2) break;
    ticks.push(k.lineOnTop([x, RULER.y], [x, RULER.y + (i % 5 === 0 ? 2.6 : 1.2)], PLATEN_H + 0.8, P));
  }
  out.push(L(ticks.join(""), { tone: "lo" }));
  out.push(topText(RULER.x + 2, RULER.y + 4.2, PLATEN_H + 0.8, "TIME · 1 S / DIV", 1.8, "lo", "start", " data-range"));
  out.push(screws(k.corners(PLATEN, 2.6), PLATEN_H, 0.45));
  return out.join("");
}

// ---------- the carriage, built at time zero ----------
const truck = (y) => S(k.slabOf(box(T0X, y, CAR.truck.w, CAR.truck.d, 1), RAIL.z + RAIL.h, CAR.truck.h, P, 2, 0.4), { tone: "mid" }) +
  screws([[T0X - 3.6, y], [T0X + 3.6, y]], RAIL.z + RAIL.h + CAR.truck.h, 0.35);
const beamZ = RAIL.z + RAIL.h + CAR.truck.h;
function penHolder(lane) {
  const y = LANES[lane].y;
  return S(k.cylinder(T0X, y, PEN.r, PEN.z0, beamZ - PEN.z0, P, 20), { tone: "mid" }) +
    L(k.ring(T0X, y, PEN.r + 0.5, PEN.z0 + 3, P, 20), { tone: "faint" });
}
const penTip = (lane) => S(k.cylinder(T0X, LANES[lane].y, PEN.tip, PZ + 0.1, PEN.z0 - PZ - 0.1, P, 12), { tone: "hi" });
function carriage() {
  const out = [truck(RAIL.back)];
  for (const lane of ["run", "model", "tool"]) out.push(`<g data-tip="${lane}">${penTip(lane)}</g>`, penHolder(lane));
  const beam = box(T0X, (RAIL.back + RAIL.front) / 2, CAR.beam.w, RAIL.front - RAIL.back + CAR.truck.d, 0.8);
  out.push(S(k.slabOf(beam, beamZ, CAR.beam.h, P, 2, 0.5), { tone: "mid", inner: L(k.sideSeam(beam, beamZ + 1.4, P, 2), { tone: "faint" }) }));
  for (const lane of ["run", "model", "tool"]) out.push(S(k.cylinder(T0X, LANES[lane].y, 1.6, beamZ + CAR.beam.h, 1.4, P, 16), { tone: "mid" }) + L(k.knurl(T0X, LANES[lane].y, 1.6, beamZ + CAR.beam.h, beamZ + CAR.beam.h + 1.4, 10, P), { tone: "lo" }));
  out.push(truck(RAIL.front));
  return out.join("");
}

// ---------- the panel ----------
function panel() {
  const out = [S(k.slabOf(PANEL, 0, PANEL_H, P, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(PANEL, 2, P, 4), { tone: "faint" }) })];
  const z = PANEL_H;
  out.push(frontText(PANEL.x + 4, PANEL.y + PANEL.d, 3.4, "ADK EVENTS → SPANS", 2.2, "lo"));
  // scenario lamps
  out.push(topText(SC_X(0) - 3, SC_Y - 5.4, z, "TRACE", 2, "lo"));
  SCENARIOS.forEach((s, i) => {
    out.push(L(k.ring(SC_X(i), SC_Y, 2.8, z, P, 18), { tone: "faint" }));
    out.push(`<g data-sc="${i}">${S(k.cylinder(SC_X(i), SC_Y, 1.9, z, 1, P, 18), { tone: "mid" })}</g>`);
    out.push(topText(SC_X(i), SC_Y + 6.4, z, s.id, 2, "lo", "middle"));
  });
  // toggles: the guards and the root-cause fixes
  for (const [key, label] of [["guard", "GUARDS"], ["fix", "FIXES"]]) {
    const x = TOG[key], slot = box(x, TOG_Y, 12, 4, 1);
    out.push(S(k.slabOf(slot, z, 0.5, P, 2), { tone: "lo", crease: "none" }));
    out.push(L(k.lineOnTop([x - 3.5, TOG_Y], [x + 3.5, TOG_Y], z + 0.5, P), { tone: "faint" }) + screws([[x - 3.5, TOG_Y], [x + 3.5, TOG_Y]], z + 0.5, 0.35));
    out.push(topText(x, TOG_Y + 6.4, z, label, 2, "lo", "middle", ` data-toglabel="${key}"`));
  }
  // windows: model calls and elapsed time
  for (const [key, label] of [["calls", "MODEL CALLS"], ["time", "TIME"]]) {
    const w = WIN[key], plan = { x: w.x, y: WIN_Y, w: w.w, d: 7, r: 0.6 };
    out.push(S(k.slabOf(plan, z, 0.6, P, 2), { tone: "lo", crease: "none" }));
    out.push(topText(w.x + w.w - 1.6, WIN_Y + 5, z + 0.6, "—", 3, "hi", "end", ` data-win="${key}"`));
    out.push(topText(w.x, WIN_Y + 10.6, z, label, 1.9, "lo"));
  }
  // the three lamps
  for (const [key, label] of [["error", "ERROR"], ["answered", "ANSWERED"], ["right", "RIGHT"]]) {
    const x = LAMP[key];
    out.push(L(k.ring(x, LAMP_Y, 3.2, z, P, 20), { tone: "lo" }));
    out.push(`<g data-lamp="${key}">${S(k.cylinder(x, LAMP_Y, 2.2, z, 1.2, P, 20), { tone: "mid" })}</g>`);
    out.push(topText(x, LAMP_Y + 6.4, z, label, 2, "lo", "middle"));
  }
  out.push(topText(LAMP.right, LAMP_Y + 9.4, z, "(checked)", 1.6, "lo", "middle"));
  out.push(screws(k.corners(PANEL, 2.6), z, 0.4));
  return out.join("");
}
const togKnob = (key) => S(k.slabOf(box(TOG[key] - 3.5, TOG_Y, 3.6, 5, 0.8), PANEL_H + 0.5, 1.8, P, 2, 0.3), { tone: "hi" });

// the first-bad-step pin, built at the origin of the paper and moved in the page
const pinSvg = () => S(k.cylinder(0, 0, 0.5, PZ, 9, P, 10), { tone: "mid" }) +
  S(k.slabOf({ x: 0.3, y: -0.3, w: 6, d: 0.6, r: 0.1 }, PZ + 5.6, 3.4, P, 1), { tone: "hi", lit: true }) +
  S(k.cylinder(0, 0, 1, PZ + 9, 1, P, 12), { tone: "hi" });

// ---------- assemble ----------
const part = (id, svg) => `<g data-part="${id}">${svg}</g>`;
const FIGURE_LABEL = `A pen recorder for an agent's trace. A sheet of paper on a platen is ruled into three lanes, the whole run, model calls and tool calls, with time running left to right at one second a division. A carriage on two rails carries three pens across the paper; as the run goes, the pen for whichever span is open drops and draws a bar as long as that span took. Bad steps are marked with a cross, a guard's intervention with a diamond, and a pin marks the first step where the run goes wrong. A panel at the front picks one of five traces, switches guards and root-cause fixes on and off, counts model calls and time, and has three lamps: ERROR, ANSWERED and RIGHT. On three of the five traces the run answers with no error at all and the answer is wrong.`;

const BODY = [
  plate(),
  part("rails", railEnds(RAIL.back) + rail(RAIL.back)),
  part("paper", platen()),
  `<g data-bars></g>`,
  `<g data-marks></g>`,
  `<g data-pin style="opacity:0">${part("pin", pinSvg())}</g>`,
  part("rails", railEnds(RAIL.front) + rail(RAIL.front)),
  part("panel", panel() + `<g data-knob="guard">${togKnob("guard")}</g><g data-knob="fix">${togKnob("fix")}</g>`),
  `<g data-carriage>${part("carriage", carriage())}</g>`,
];
const svg = k.figureSvg({ width: W, height: H, label: FIGURE_LABEL, body: BODY });

// ---------- parts ----------
const PARTS = [
  { id: "paper", act: "start", title: "The paper: one trace", fact: "trace · one run, step by step, with the time each step took", text: "A trace is the record of one run: every model call, every tool call with its arguments and result, and how long each took. Read it the way you'd check a colleague's work: does each step follow from the last result, and does every claim in the reply trace back to a tool result?" },
  { id: "carriage", act: "start", title: "Carriage and pens", fact: "spans · RUN holds the whole request; MODEL and TOOL nest inside it", text: "One pen per lane. RUN is the parent span for the whole request; each model call and each tool call is a child span inside it. The bar's length is the span's duration, so you can see where the time went: here, almost all of it is the model." },
  { id: "pin", act: "first", title: "First-bad-step pin", fact: "diagnose from the trace · the first step where it goes wrong", text: "Diagnose from the trace before you open the code: the failure type, the first step where it shows, the symptom, the likely cause. Production gives you traces, not the code path." },
  { id: "panel", act: "quiet", title: "ERROR and RIGHT lamps", fact: "no red ≠ correct · three of five runs fail without an error", text: "ERROR is what an error monitor sees. RIGHT is what checking the reply against the data shows. On s2, s4 and s5 the run finishes politely with ERROR dark, and the answer is wrong: an invented refund, 5 of 8 orders, the wrong price." },
  { id: "rails", act: "guards", title: "Guard switches", fact: "guards catch failure shapes · fixes remove causes", text: "GUARDS adds an on_tool_error_callback (an exception becomes an error the model can read) and a repeat-call guard (the same call with the same arguments a third time is blocked). They rescue s1 and end the s3 loop, but they can't see that $1,622.79 is wrong. FIXES repairs the tools themselves, and only that makes every trace right." },
];

const unit = (vector) => { const o = at([0, 0, 0]); const p = at(vector); return [p[0] - o[0], p[1] - o[1]]; };
const DATA = {
  EX: unit([1, 0, 0]), EY: unit([0, 1, 0]), EZ: unit([0, 0, 1]),
  P, W, H, SCENARIOS, BUDGET, T0X, DIV, NDIV, PZ, LANES, PEN,
  parts: Object.fromEntries(PARTS.map(({ id, act, fact }) => [id, { act, fact }])),
  callAt: {
    head: at([PAPER.x + 40, PAPER.y + 10, PZ]),
    lamps: { error: at([LAMP.error, LAMP_Y, PANEL_H + 1.2]), answered: at([LAMP.answered, LAMP_Y, PANEL_H + 1.2]), right: at([LAMP.right, LAMP_Y, PANEL_H + 1.2]) },
    guard: at([TOG.guard, TOG_Y, PANEL_H + 2]), fix: at([TOG.fix, TOG_Y, PANEL_H + 2]),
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
const prev = btn("prev"), next = btn("next"), scBtn = btn("scenario"), guardBtn = btn("guards"), fixBtn = btn("fixes");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const q = (s) => stage.querySelector(s);
const barsEl = q("[data-bars]"), marksEl = q("[data-marks]"), pinEl = q("[data-pin]"), carEl = q("[data-carriage]");
const headEl = q("[data-head]"), askEl = q("[data-ask]");
const tips = Object.fromEntries([...stage.querySelectorAll("[data-tip]")].map((e) => [e.dataset.tip, e]));
const lamps = Object.fromEntries([...stage.querySelectorAll("[data-lamp]")].map((e) => [e.dataset.lamp, e]));
const scLamps = [...stage.querySelectorAll("[data-sc]")].sort((a, b) => a.dataset.sc - b.dataset.sc);
const knobs = Object.fromEntries([...stage.querySelectorAll("[data-knob]")].map((e) => [e.dataset.knob, e]));
const togLabels = Object.fromEntries([...stage.querySelectorAll("[data-toglabel]")].map((e) => [e.dataset.toglabel, e]));
const wins = Object.fromEntries([...stage.querySelectorAll("[data-win]")].map((e) => [e.dataset.win, e]));
const groups = [...stage.querySelectorAll("[data-part]")];

const shift = (dx, dy, dz) => [D.EX[0] * dx + D.EY[0] * dy + D.EZ[0] * dz, D.EX[1] * dx + D.EY[1] * dy + D.EZ[1] * dz];
const setT = (el, [x, y]) => { const t = Math.abs(x) < 0.005 && Math.abs(y) < 0.005 ? "" : "translate(" + x.toFixed(2) + " " + y.toFixed(2) + ")"; if (el._t !== t) { el._t = t; t ? el.setAttribute("transform", t) : el.removeAttribute("transform"); } };
const setO = (el, o) => { const v = o >= 0.999 ? "" : Math.max(0, o).toFixed(2); if (el._o !== v) { el._o = v; el.style.opacity = v; } };
const setLit = (el, on) => { const s = el.querySelector(".iso-solid") || el; if (on) s.setAttribute("data-lit", ""); else s.removeAttribute("data-lit"); };
const setText = (el, t) => { if (el.textContent !== t) el.textContent = t; };
const setTone = (el, t) => { if (el.getAttribute("data-tone") !== t) el.setAttribute("data-tone", t); };
const follow = (x, target, rate, dt) => { const nx = target + (x - target) * Math.exp(-rate * dt); return Math.abs(nx - target) < 0.004 ? target : nx; };
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
function announce(text) { if (liveText.textContent !== text) liveText.textContent = text; }
const NS = "http://www.w3.org/2000/svg";
const make = (html) => { const g = document.createElementNS(NS, "g"); g.innerHTML = html; return g; };
let SC = D.DIV; // units per second, set by the range switch for each run
const tx = (t) => D.T0X + t * SC;
const divEls = [...stage.querySelectorAll("[data-div]")].sort((a, b) => a.dataset.div - b.dataset.div), rangeEl = q("[data-range]");

// ---------- the run being recorded ----------
let sc = 0, guards = false, fixes = false, run = null, ph = -1, tc = 0, selected = null;
function variantOf(s) { return fixes ? s.fix : guards && s.guard ? s.guard : s.base; }
function build() {
  const s = D.SCENARIOS[sc], v = variantOf(s);
  let t = 0, calls = 0;
  const steps = v.steps.map((st, i) => { const o = { ...st, i, t0: t, t1: t + st.dur }; t += st.dur; if (st.lane === "model") calls++; o.calls = calls; return o; });
  run = { s, v, steps, total: t, first: v.first };
  // the range switch: 1 s a division when the run fits on the paper, 2 s when it doesn't
  const range = t <= D.NDIV - 0.3 ? 1 : 2;
  SC = D.DIV / range;
  divEls.forEach((el, i) => setText(el, String(i * range) + (i === 0 ? " s" : "")));
  setText(rangeEl, "TIME · " + range + " S / DIV");
  barsEl.textContent = ""; marksEl.textContent = "";
  for (const st of steps) { st.el = document.createElementNS(NS, "g"); barsEl.appendChild(st.el); st.w = -1; }
  run.runEl = document.createElementNS(NS, "g"); barsEl.insertBefore(run.runEl, barsEl.firstChild); run.runW = -1;
  setText(headEl, s.id + (fixes ? " · fixed" : guards && s.guard ? " · guards on" : guards ? " · guards on (no change)" : ""));
  setText(askEl, "user: " + s.ask);
  ph = -1; tc = 0;
  scLamps.forEach((el, i) => setLit(el, i === sc));
  controls();
}
const cur = () => (ph >= 0 ? run.steps[ph] : null);
const done = () => ph === run.steps.length - 1;
const target = () => (ph < 0 ? 0 : run.steps[ph].t1);
function endText() {
  const e = run.v.end, last = run.steps[run.steps.length - 1];
  if (e === "crash") return "crashed · the user gets " + run.v.reply;
  if (e === "budget") return "budget of " + D.BUDGET + " model calls used up · no answer";
  if (e === "safe") return "stops safely · " + last.label.replace(/^SAYS /, "") + " · not solved";
  return last.label;
}
function verdict() {
  const e = run.v.end;
  return e === "right" ? "right" : e === "safe" ? "safe" : "wrong";
}

// what the readout says about one step
function stepText(st, long) {
  if (!st) return run.s.id + " · " + (long ? "user: " + run.s.ask : "ready");
  const n = "step " + (st.i + 1) + "/" + run.steps.length + " · ";
  return n + (st.lane === "tool" ? "TOOL " : "MODEL ") + st.label;
}
function setStep(n, quiet) {
  n = Math.max(-1, Math.min(run.steps.length - 1, n));
  ph = n;
  controls();
  if (!quiet && !touring) announce(done() ? stepText(cur(), true) + " · " + summary() : stepText(cur(), true));
  go();
}
function summary() {
  const err = run.steps.some((s) => s.err);
  const v = verdict();
  return (err ? "an error showed" : "no error anywhere") + " · " + (v === "right" ? "the answer is right" : v === "safe" ? "stopped safely, not solved" : run.v.end === "crash" || run.v.end === "budget" ? "no answer" : "the answer is wrong") + (run.first != null ? " · failure: " + run.s.type + ", first at step " + (run.first + 1) : "");
}
function controls() {
  prev.disabled = ph < 0;
  next.querySelector("span").textContent = done() ? "Next trace" : ph < 0 ? "Record" : "Step";
  stage.setAttribute("aria-valuemax", String(run.steps.length));
  stage.setAttribute("aria-valuenow", String(ph + 1));
  stage.setAttribute("aria-valuetext", stepText(cur(), true));
  scBtn.querySelector("span").textContent = run.s.id;
  guardBtn.setAttribute("aria-pressed", String(guards));
  fixBtn.setAttribute("aria-pressed", String(fixes));
  setTone(togLabels.guard, guards ? "hi" : "lo");
  setTone(togLabels.fix, fixes ? "hi" : "lo");
}

// ---------- drawing ----------
const flatBar = (x, y, w, d, cls) => "<path class='" + cls + "' d='" + slabOf({ x, y: y - d / 2, w: Math.max(0.01, w), d, r: Math.min(0.4, w / 2) }, D.PZ + 0.05, 0.01, D.P, 1).fill + "'/>";
const mark = (st) => {
  const x = tx(st.t0) + Math.max(0.6, st.dur * SC / 2), y = D.LANES[st.lane].y - D.LANES[st.lane].d / 2 - 2.4;
  const g = make(faceTextSvg(topMatrix([x, y], D.PZ, D.P, "x"), st.guard ? "◆" : "✗", { size: 2.8, tone: "hi", anchor: "middle" }));
  return g;
};
let knobK = { guard: 0, fix: 0 }, tipK = { run: 0, model: 0, tool: 0 }, pinO = 0;
function update(dt, calm) {
  let busy = false;
  const go2 = (x, t, rate) => { const nx = calm ? t : follow(x, t, rate, dt); if (nx !== t) busy = true; return nx; };
  // the carriage crosses each span at a steady pace: about 1.1 s a model call, faster through a loop
  const goal = target();
  if (calm) tc = goal;
  else if (tc !== goal) {
    const speed = run.s.id === "s3" && !fixes ? 3.2 : 1.2;
    const stepT = Math.sign(goal - tc) * Math.max(speed * dt, 0);
    tc = Math.abs(goal - tc) <= Math.abs(stepT) ? goal : tc + stepT;
    busy = true;
  }
  // the bars, each as long as the carriage has drawn of it
  run.steps.forEach((st) => {
    const w = st.i <= ph ? Math.max(0, Math.min(st.dur, tc - st.t0)) * SC : 0;
    const key = Math.round(w * 20);
    const drawing = w > 0 && tc < st.t1 - 1e-3;
    if (st.w !== key || st.drawing !== drawing) {
      st.w = key; st.drawing = drawing;
      st.el.innerHTML = w > 0.05 ? flatBar(tx(st.t0), D.LANES[st.lane].y, Math.max(w, 0.6), D.LANES[st.lane].d, "tr-ink") : "";
    }
    const complete = st.i <= ph && tc >= st.t1 - 1e-3;
    if (complete && (st.bad || st.guard) && !st.markEl) { st.markEl = mark(st); marksEl.appendChild(st.markEl); }
    if (!complete && st.markEl) { st.markEl.remove(); st.markEl = null; }
  });
  const rw = Math.round(tc * SC * 20);
  if (run.runW !== rw) { run.runW = rw; run.runEl.innerHTML = tc > 0.01 ? flatBar(tx(0), D.LANES.run.y, tc * SC, D.LANES.run.d, "tr-run") : ""; }
  // the carriage and its pens: the pen for the open span is down
  setT(carEl, shift(tc * SC, 0, 0));
  const open = cur() && tc < cur().t1 - 1e-3 && tc >= cur().t0 ? cur().lane : null;
  for (const lane of ["run", "model", "tool"]) {
    const down = lane === open || (lane === "run" && ph >= 0 && tc < run.total - 1e-3 && !(done() && tc >= run.total - 1e-3));
    tipK[lane] = go2(tipK[lane], down ? 0 : 1, 10);
    setT(tips[lane], shift(0, 0, D.PEN.up * ease(tipK[lane])));
  }
  // the first-bad-step pin, once the run has reached that step
  const st = run.first != null && ph >= run.first ? run.steps[run.first] : null;
  if (st) setT(pinEl, shift(tx(st.t0) + st.dur * SC / 2, D.LANES[st.lane].y + D.LANES[st.lane].d / 2 + 0.6, 0));
  pinO = go2(pinO, st && tc >= st.t1 - 1e-3 ? 1 : 0, 6);
  setO(pinEl, pinO);
  // toggles
  for (const key of ["guard", "fix"]) { knobK[key] = go2(knobK[key], (key === "guard" ? guards : fixes) ? 1 : 0, 6); setT(knobs[key], shift(7 * ease(knobK[key]), 0, 0)); }
  // lamps and windows
  const reached = run.steps.filter((s) => s.i <= ph && tc >= s.t1 - 1e-3);
  const finished = done() && tc >= run.total - 1e-3;
  setLit(lamps.error, reached.some((s) => s.err));
  setLit(lamps.answered, finished && reached.some((s) => s.say));
  setLit(lamps.right, finished && verdict() === "right");
  const calls = reached.length ? reached[reached.length - 1].calls : 0;
  setText(wins.calls, String(calls).padStart(2, "0"));
  setText(wins.time, tc.toFixed(1) + " s");
  return busy;
}

function readoutText() {
  if (selected) return D.parts[selected].fact;
  const st = cur();
  if (!st) return run.s.id + " · press → to record";
  return run.s.id + " · step " + (st.i + 1) + "/" + run.steps.length + " · " + tc.toFixed(1) + " s";
}
function labels() {
  const A = D.callAt, narrow = stage.clientWidth < 520;
  const put = (id, at, [lx, ly], side, text, more) => co.put(id, { at, dx: lx - at[0], dy: ly - at[1], side, text, ...more });
  const iso2 = (p) => iso(p, D.P);
  co.begin();
  const st = cur();
  const over = st && done() && tc >= run.total - 1e-3;
  if (!st || over) put("ask", A.head, [14, 30], "right", "user: " + run.s.ask, { strong: !over });
  else {
    const y = D.LANES[st.lane].y, x = tx(Math.min(tc, st.t1));
    const text = (st.lane === "tool" ? "tool · " : "model · ") + st.label;
    put("step", iso2([x, y - D.LANES[st.lane].d / 2, D.PZ]), [narrow ? 14 : 14, 30], "right", text, { strong: true });
  }
  const finished = st && done() && tc >= run.total - 1e-3;
  if (finished) {
    const v = verdict(), err = run.steps.some((s) => s.err);
    put("end", A.lamps.answered, [626, 300], "left", endText(), { strong: false });
    put("verdict", A.lamps[v === "right" ? "right" : "error"], [626, 324], "left", (err ? "error showed" : "no error anywhere") + " · " + (v === "right" ? "answer right" : v === "safe" ? "safe, not solved" : run.v.end === "crash" || run.v.end === "budget" ? "no answer" : "answer wrong"), { strong: true });
    if (run.first != null) {
      const f = run.steps[run.first];
      put("pin", iso2([tx(f.t0) + f.dur * SC / 2, D.LANES[f.lane].y + D.LANES[f.lane].d / 2 + 0.6, D.PZ + 9]), [14, 56], "right", (narrow ? "" : "first bad step " + (run.first + 1) + " · ") + run.s.type, { strong: true });
      if (!narrow) put("why", iso2([tx(f.t0) + f.dur * SC / 2, D.LANES[f.lane].y + D.LANES[f.lane].d / 2 + 0.6, D.PZ + 6]), [14, 80], "right", run.s.why, { minor: true });
    }
  }
  if (guards && !finished) put("guard", A.guard, [14, 370], "right", run.s.guard ? "guards on: error callback + repeat guard" : "guards on · nothing changes on this trace", { minor: true });
  if (fixes && !finished) put("fix", A.fix, [14, 394], "right", "root-cause fixes on", { minor: true });
  co.end();
}
function place() { setText(readout, readoutText()); labels(); }

function select(id) {
  if (selected === id) return;
  selected = id;
  for (const g of groups) { if (id && g.dataset.part === id) g.setAttribute("data-on", ""); else g.removeAttribute("data-on"); }
  if (id) stage.setAttribute("data-focus", ""); else stage.removeAttribute("data-focus");
  for (const item of items) { if (item.dataset.select === id) item.setAttribute("data-on", ""); else item.removeAttribute("data-on"); }
  if (id) announce(D.parts[id].fact);
}

// ---------- loop, tour and input ----------
// the tour: each trace as it fails, then with the guards, then with the fixes where it matters
const TOUR = [[0, 0, 0], [0, 1, 0], [1, 0, 0], [1, 1, 0], [2, 0, 0], [2, 1, 0], [3, 0, 0], [3, 1, 0], [3, 0, 1], [4, 0, 0], [4, 0, 1]];
let touring = !still.matches, tourIx = 0, tourClock = 0, idleTimer = 0, visible = false, frame = 0, last = 0;
function setRun(scIx, g, f) { sc = scIx; guards = !!g; fixes = !!f; build(); }
function tourTick(dt) {
  tourClock += dt;
  const settled = tc === target();
  const hold = ph < 0 ? 1.4 : done() ? 4.2 : run.s.id === "s3" && !fixes ? 0.05 : 0.5;
  if (settled && tourClock > hold) {
    tourClock = 0;
    if (!done()) setStep(ph + 1, true);
    else { tourIx = (tourIx + 1) % TOUR.length; setRun(...TOUR[tourIx]); }
  }
}
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
  last = now;
  if (touring) tourTick(dt);
  const busy = update(dt, still.matches);
  place();
  frame = visible && (busy || touring) ? requestAnimationFrame(tick) : 0;
}
function go() { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } }
function hold() {
  touring = false;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (still.matches || selected || stage.matches(":hover, :focus-within") || ROOT.matches(":focus-within")) return hold();
    touring = true; tourIx = 0; tourClock = 0; setRun(...TOUR[0]); go();
  }, 12000);
}
const forward = () => { hold(); if (done()) { setRun((sc + 1) % D.SCENARIOS.length, guards, fixes); announce(stepText(null, true)); } else setStep(ph + 1); };
const back = () => { hold(); setStep(ph - 1); };
const toEnd = () => { hold(); setStep(run.steps.length - 1); };
const nextScenario = () => { hold(); select(null); setRun((sc + 1) % D.SCENARIOS.length, guards, fixes); announce(stepText(null, true)); go(); };
const toggleGuards = () => { hold(); const keep = ph; setRun(sc, !guards, fixes); announce(guards ? "guards on" : "guards off"); setStep(Math.min(keep, run.steps.length - 1), true); };
const toggleFixes = () => { hold(); const keep = ph; setRun(sc, guards, !fixes); announce(fixes ? "root-cause fixes on" : "fixes off"); setStep(Math.min(keep, run.steps.length - 1), true); };

new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) go(); }, { rootMargin: "120px 0px" }).observe(stage);
const partAt = (t) => t.closest && t.closest("[data-part]");
stage.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; const g = partAt(e.target); select(g ? g.dataset.part : null); place(); });
stage.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { select(null); place(); } });
stage.addEventListener("click", (e) => { hold(); const g = partAt(e.target); if (!g) { select(null); return place(); } if (e.pointerType !== "mouse") select(selected === g.dataset.part ? null : g.dataset.part); place(); });
stage.addEventListener("keydown", (e) => {
  const keys = { ArrowRight: forward, ArrowDown: forward, " ": forward, Enter: forward, ArrowLeft: back, ArrowUp: back, Home: () => { hold(); setStep(-1); }, End: toEnd, s: nextScenario, S: nextScenario, g: toggleGuards, G: toggleGuards, x: toggleFixes, X: toggleFixes, Escape: () => { hold(); select(null); place(); } };
  if (!keys[e.key] || e.metaKey || e.ctrlKey || e.altKey) return;
  e.preventDefault(); keys[e.key]();
});
prev.addEventListener("click", back);
next.addEventListener("click", forward);
scBtn.addEventListener("click", nextScenario);
guardBtn.addEventListener("click", toggleGuards);
fixBtn.addEventListener("click", toggleFixes);
btn("end").addEventListener("click", toEnd);
const ACTS = {
  start: () => { setRun(sc, guards, fixes); setStep(Math.min(2, run.steps.length - 1), true); },
  first: () => { setRun(3, 0, 0); setStep(run.steps.length - 1, true); },
  quiet: () => { setRun(3, 0, 0); setStep(run.steps.length - 1, true); },
  guards: () => { setRun(2, 1, 0); setStep(run.steps.length - 1, true); },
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
setRun(0, 0, 0);
if (still.matches) setStep(run.steps.length - 1, true);
update(0, true);
place();
`;

const plateBody = k.plateHtml({
  fig: "Fig 19",
  title: "Agent trace · read the steps, not the reply",
  hint: "← → step · End run · S trace · G guards · X fixes · L labels · F expand",
  readout: "s1 · press → to record",
  keys: [
    { mark: "lit", label: "Ink: each span, as long as it took. ✗ a bad step, ◆ a guard stepping in, and the pin on the first bad step" },
    { mark: "raised", label: "ERROR is what a monitor sees; RIGHT is the reply checked against the data" },
  ],
  caption: `The five traces are AI 420 Module 3's Trace Detective scenarios: a "#1004" crash, an invented refund, a check_shipment loop that runs out the budget of ${BUDGET} model calls, a list_orders that silently returns 5 of 8 orders, and a price from the wrong tool. Span durations are illustrative, set from the lecture's own trace (a model call of about 0.9 s, a tool call of 0.1 s, a final reply of 1.3 s). GUARDS adds an on_tool_error_callback and a repeat-call guard; FIXES repairs the tools. Traces and nested spans are the same idea in AI 410 Module 4 and AI 430 Module 3, where Langfuse draws them as a waterfall.`,
  body: `<div class="iso-stage" tabindex="0" role="slider" aria-label="Agent trace recorder. Arrow keys step through one run; End runs it to the end; S picks the next trace; G switches guards; X switches root-cause fixes; hover or tap a part to read about it." aria-valuemin="0" aria-valuemax="2" aria-valuenow="0" aria-valuetext="s1">${svg}${calloutLayer(W, H)}</div>
<div class="pc-controls"><button type="button" class="pc-btn" data-prev aria-label="Back one step" disabled>←</button><button type="button" class="pc-btn pc-next" data-next><span>Record</span> →</button><button type="button" class="pc-btn" data-end aria-keyshortcuts="End">Run to end</button><span class="pc-right"></span><button type="button" class="pc-btn" data-scenario aria-keyshortcuts="S">Trace <span>s1</span></button><button type="button" class="pc-btn" data-guards aria-pressed="false" aria-keyshortcuts="G">Guards</button><button type="button" class="pc-btn" data-fixes aria-pressed="false" aria-keyshortcuts="X">Fixes</button>${LABELS_BUTTON}${EXPAND_BUTTON}<span class="pc-live" aria-live="polite" data-live></span></div>`,
});

const html = embedHtml({
  slug: "trace-recorder",
  plate: plateBody,
  parts: partsHtml(PARTS, { tip: "Point at a part, or focus it, to find it in the figure. Click or press Enter to set up a trace that shows it." }),
  css: CALLOUT_CSS + ".anatomy-embed .tr-ink{fill:var(--anatomy-strong)}.anatomy-embed .tr-run{fill:var(--anatomy-mid);opacity:.55}",
  task: "Run s4 to the end: is the ERROR lamp lit? Is the answer right? Then switch on the guards and run it again. What would catch this failure?",
  live,
});
page("trace-recorder", html, {
  title: "Anatomy of an agent trace",
  lede: "A pen recorder: every model call and tool call of one agent run drawn as a span on paper, so you can find the first step where it went wrong, even when nothing shows an error.",
  credit: `From <a href="https://github.com/cityuseattle/ai410">AI 410</a> Module 4, AI 420 Module 3 and AI 430 Module 3 (City University of Seattle, CC BY 4.0). The five traces are AI 420's Trace Detective scenarios.`,
});
