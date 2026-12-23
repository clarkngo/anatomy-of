// Anatomy of multi-agent orchestration, for AI 420 Module 4 (Multi-Agent Orchestration & Evaluation).
//
// A rail switchyard. Each request is a car with its waybill on the roof. It rolls up the lead to a
// signal box, the coordinator, which holds no tools: it reads the waybill (a routing call), throws
// the points (the hand-off, transfer_to_agent), and the car runs down one of three sidings to a
// specialist's platform, where only that specialist's tools stand in their lockers: orders_agent
// (get_order, check_shipment, create_support_ticket), catalog_agent (search_products, get_product)
// and reports_agent (list_orders, behind a staff-only fence). At the locker the specialist spends
// its two calls: the tool call and the reply. A counter on the signal box counts every model call.
//
// The call counts are the module simulator's (Multi-Agent Eval Lab): a team turn costs one routing
// call, one hand-off and two specialist calls, 4 in all, and the second topic of a two-part request
// costs a routing call, two hand-offs (back to the coordinator, then to the next specialist) and two
// specialist calls, 5. A single agent spends 2 calls a turn (3 about a third of the time). The
// requests are the lesson's: "where is order 1004?", "do you sell flares?" and "Where's order 1004,
// and do you sell flares?"; the staff request for a store-wide total is the simulator's
// monthly-total scenario. Routing accuracy is the simulator's setting, 92% by default and 60% for
// "worse routing". At 60% this figure stages one misroute (the flares request sent to orders) to
// show what a wrong route costs: nothing less, and the answer fails.
import { k, EXPAND_BUTTON, embedHtml, partsHtml, page } from "../tools/embed.mjs";
import { calloutLayer, CALLOUT_CSS, CALLOUT_JS, LABELS_BUTTON } from "../tools/callouts.mjs";

// ---------- the model ----------
const SIDINGS = [
  { id: "orders", y: -40, agent: "orders_agent", tools: ["get_order", "check_shipment", "create_support_ticket"], lx: [59, 79, 99] },
  { id: "catalog", y: 0, agent: "catalog_agent", tools: ["search_products", "get_product"], lx: [63, 87] },
  { id: "reports", y: 40, agent: "reports_agent", tools: ["list_orders"], lx: [75], staff: true },
];
const REQS = [
  { id: "1004", ask: "Where is order 1004?", plate: ["ORDER", "1004"], hops: [{ to: "orders", tool: 0, call: "get_order(1004)" }] },
  { id: "flares", ask: "Do you sell flares?", plate: ["FLARES", "?"], hops: [{ to: "catalog", tool: 0, call: 'search_products("flares")' }], mis: { to: "orders" } },
  { id: "total", ask: "What's the store-wide total this month?", plate: ["MONTH", "TOTAL"], staff: true, hops: [{ to: "reports", tool: 0, call: "list_orders()" }] },
  { id: "two", ask: "Where's order 1004, and do you sell flares?", plate: ["1004 +", "FLARES"], hops: [{ to: "orders", tool: 0, call: "get_order(1004)" }, { to: "catalog", tool: 0, call: 'search_products("flares")' }] },
];

// ---------- world ----------
const W = 640, H = 420;
const PLATE = { x: -166, y: -68, w: 304, d: 128, r: 8 };
const PLATE_H = 8, FOOT_H = 5;
const box = (cx, cy, w, d, r = 0.8) => ({ x: cx - w / 2, y: cy - d / 2, w, d, r });
const LEAD = { x0: -158, x1: -50 };       // the lead: from the yard throat to the toe of the points
const LEG = { x0: -50, x1: 20 };          // the turnouts fan out between these
const SID = { x1: 120 };                   // sidings run to the buffer stops
const GAUGE = 3.2, SLEEPER = 11;
const TOWER = { x: -122, y: -34, w: 30, d: 18 }; // the signal box, on the far side of the lead
const CAR_START = -138, CAR_TOWER = -76;
const MAST = { x: -62, y: -12 };
const PLAT = { x: 36, w: 72, off: 9, d: 11, h: 4 };
const PANEL = { x: -150, y: 24, w: 74, d: 22, r: 2 }, PANEL_H = 4;
const REQ_X = (i) => -140 + i * 11, ACC_X = (i) => -94 + i * 11, ROW_Y = 33;

const smooth = (u) => u * u * (3 - 2 * u);
function legPts(y, n = 14) {
  return Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [LEG.x0 + (LEG.x1 - LEG.x0) * u, y * smooth(u)]; });
}
const trackPts = (s) => s.y === 0 ? [[LEAD.x0, 0], [SID.x1, 0]] : [...legPts(s.y), [SID.x1, s.y]];

const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), [TOWER.x, TOWER.y, 34], [MAST.x, MAST.y, 32]],
  W, H, { pad: 10, azimuth: 50, elevation: 38 },
);
const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const Dt = (points, style) => k.dotsSvg(points, style);
const screws = (list, z, size = 0.45) => Dt(list.map(([x, y]) => at([x, y, z])), { size });
const topText = (x, y, z, text, size, tone = "mid", anchor = "start", extra = "") => k.faceTextSvg(k.topMatrix([x, y], z, P, "x"), text, { size, tone, anchor }).replace("<text", `<text${extra}`);
const frontText = (x, y, z, text, size, tone = "mid", anchor = "start", extra = "") => k.faceTextSvg(k.sideMatrix([x, y], z, P, "left"), text, { size, tone, anchor }).replace("<text", `<text${extra}`);
const lamp = (x, y, z, r, attr, ring = true) => (ring ? L(k.ring(x, y, r + 0.8, z, P, 18), { tone: "lo" }) : "") + `<g ${attr}>${S(k.cylinder(x, y, r, z, 0.9, P, 18), { tone: "mid" })}</g>`;

// a band of constant width along a polyline, as one ring (left side out, right side back)
function bandRing(pts, off, half) {
  const nrm = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    return [-dy / l, dx / l];
  });
  const side = (s) => pts.map((p, i) => [p[0] + nrm[i][0] * (off + s * half), p[1] + nrm[i][1] * (off + s * half)]);
  return [...side(-1), ...side(1).reverse()];
}
const band = (pts, off, half, z, h) => k.extrude(bandRing(pts, off, half), z, h, P, { convex: false });
function cumulative(pts) { const c = [0]; for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return c; }
function along(pts, s) {
  const c = cumulative(pts);
  let i = 1; while (i < pts.length - 1 && c[i] < s) i++;
  const a = pts[i - 1], b = pts[i], u = Math.max(0, Math.min(1, (s - c[i - 1]) / (c[i] - c[i - 1] || 1)));
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
  return { p: [a[0] + dx * u, a[1] + dy * u], t: [dx / l, dy / l] };
}

// ---------- baseboard ----------
function plate() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
  const byDepth = (pts) => [...pts].sort((a, b) => k.depthOf([...a, 0], P) - k.depthOf([...b, 0], P));
  for (const [x, y] of byDepth(k.corners(PLATE, 20))) {
    out.push(S(k.cylinder(x, y, 8, -PLATE_H - FOOT_H, 1.6, P, 28), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 6, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, P, 28), { tone: "mid" }));
  }
  out.push(S(k.slabOf(PLATE, -PLATE_H, PLATE_H, P, 8, 1.4), { tone: "mid", inner: L(k.sideSeam(PLATE, -PLATE_H / 2, P, 8), { tone: "faint" }) }));
  out.push(L(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: "lo" }));
  const corners = k.corners(PLATE, 10);
  out.push(L(corners.map(([x, y]) => k.ring(x, y, 2.2, 0, P, 16)).join(""), { tone: "lo" }));
  out.push(Dt(corners.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
  // a chainage ruler along the near edge, ticks hanging from the strip
  const ry = PLATE.y + PLATE.d - 7.5, strip = { x: -40, y: ry, w: 160, d: 3, r: 0.4 };
  out.push(S(k.slabOf(strip, 0, 0.4, P, 2), { tone: "lo", crease: "none" }));
  out.push(L(k.topTicks(-38, 118, 4, 5, ry, 0.4, [1.2, 2.2], P), { tone: "lo" }));
  return out.join("");
}

// ---------- track ----------
function ballast(s) {
  if (s.y === 0) return S(k.slabOf({ x: LEAD.x0 - 4, y: -7, w: SID.x1 - LEAD.x0 + 6, d: 14, r: 1 }, 0, 0.6, P, 2), { tone: "lo", crease: "none" });
  return S(band([...legPts(s.y), [SID.x1 + 2, s.y]], 0, 7, 0, 0.6), { tone: "lo", crease: "none" });
}
function sleepers(s) {
  const pts = s.y === 0 ? [[LEAD.x0, 0], [SID.x1, 0]] : [...legPts(s.y), [SID.x1, s.y]];
  const total = cumulative(pts).at(-1), out = [];
  const start = s.y === 0 ? 2 : 6; // the turnouts start on the lead's own sleepers
  for (let d = start; d < total - 1; d += 6) {
    const { p, t } = along(pts, d);
    if (s.y !== 0 && p[0] < LEG.x0 + 8) continue;
    const n = [-t[1], t[0]], hw = SLEEPER / 2, hl = 1;
    const ring = [[p[0] - t[0] * hl - n[0] * hw, p[1] - t[1] * hl - n[1] * hw], [p[0] + t[0] * hl - n[0] * hw, p[1] + t[1] * hl - n[1] * hw], [p[0] + t[0] * hl + n[0] * hw, p[1] + t[1] * hl + n[1] * hw], [p[0] - t[0] * hl + n[0] * hw, p[1] - t[1] * hl + n[1] * hw]];
    out.push(S(k.extrude(ring, 0.6, 0.7, P), { tone: "lo", crease: "none" }));
  }
  return out.join("");
}
function rails(s) {
  const pts = s.y === 0 ? [[LEAD.x0, 0], [SID.x1, 0]] : [[LEG.x0 + 12, s.y * smooth(12 / 70)], ...legPts(s.y).filter(([x]) => x > LEG.x0 + 12), [SID.x1, s.y]];
  return [-GAUGE, GAUGE].map((o) => S(band(pts, o, 0.5, 1.3, 1), { tone: "mid", crease: "none" })).join("");
}
function bufferStop(s) {
  const x = SID.x1 + 1, y = s.y, out = [];
  out.push(S(k.slabOf({ x: x - 1, y: y - 6, w: 6, d: 12, r: 0.6 }, 0.6, 1.2, P, 2), { tone: "lo" }));
  for (const dy of [-GAUGE, GAUGE]) out.push(S(k.slabOf(box(x + 2.5, y + dy, 2.2, 1.6, 0.3), 1.8, 5.4, P, 1), { tone: "mid" }));
  out.push(S(k.slabOf({ x: x + 0.6, y: y - 6, w: 3, d: 12, r: 0.4 }, 7.2, 2.6, P, 2, 0.3), { tone: "mid" }));
  for (const dy of [-GAUGE, GAUGE]) out.push(S(k.slabOf(box(x - 0.6, y + dy, 2.4, 2, 0.6), 7.6, 1.8, P, 2), { tone: "hi" }));
  out.push(lamp(x + 2.1, y, 9.8, 1.2, `data-res="${s.id}"`, false));
  return out.join("");
}

// ---------- platforms and lockers ----------
function platform(s) {
  const out = [], y0 = s.y - PLAT.off - PLAT.d, pl = { x: PLAT.x, y: y0, w: PLAT.w, d: PLAT.d, r: 0.8 };
  out.push(S(k.slabOf(pl, 0, PLAT.h, P, 2, 0.4), { tone: "mid", inner: L(k.sideSeam(pl, 2, P, 2), { tone: "faint" }) }));
  out.push(S(k.slabOf({ x: PLAT.x, y: s.y - PLAT.off - 1.6, w: PLAT.w, d: 1.6, r: 0.2 }, PLAT.h, 0.4, P, 1), { tone: "lo", crease: "none" }));
  out.push(screws(k.corners(pl, 1.4).filter(([, yy]) => yy < y0 + 4), PLAT.h, 0.35));
  out.push(topText(PLAT.x + 1.6, y0 + 8.8, PLAT.h, s.agent, 1.8, "hi"));
  if (s.staff) {
    // the staff-only fence along the back, with a gate post at each end
    const fy = y0 + 0.8;
    for (let x = PLAT.x + 2; x <= PLAT.x + PLAT.w - 2; x += 10) out.push(S(k.slabOf(box(x, fy, 0.9, 0.9, 0.1), PLAT.h, 9, P, 1), { tone: "mid" }));
    for (const z of [PLAT.h + 4, PLAT.h + 8]) out.push(S(k.slabOf({ x: PLAT.x + 1.5, y: fy - 0.3, w: PLAT.w - 3, d: 0.6, r: 0.1 }, z, 0.8, P, 1), { tone: "lo", crease: "none" }));
  }
  s.lx.forEach((lx, i) => {
    const lk = { x: lx - 6, y: y0 + (s.staff ? 2 : 0.8), w: 12, d: 5, r: 0.4 }, zt = PLAT.h + 11;
    out.push(S(k.slabOf(lk, PLAT.h, 11, P, 2, 0.3), { tone: "mid", inner: L(k.segment([lx, lk.y + lk.d, PLAT.h], [lx, lk.y + lk.d, zt], P), { tone: "faint" }) }));
    out.push(S(k.slabOf({ x: lx - 4.5, y: lk.y + lk.d, w: 9, d: 0.4, r: 0.1 }, PLAT.h + 8, 1.6, P, 1), { tone: "hi", crease: "none" }));
    for (const dx of [-1.6, 1.6]) out.push(S(k.slabOf(box(lx + dx, lk.y + lk.d + 0.3, 0.6, 0.6, 0.1), PLAT.h + 4.5, 2.2, P, 1), { tone: "lo" }));
    out.push(lamp(lx, lk.y + lk.d / 2, zt, 1.4, `data-tool="${s.id}-${i}"`));
    out.push(topText(lx, y0 + 8.8, PLAT.h, s.tools[i], 1.45, "mid", "middle"));
  });
  return out.join("");
}

// ---------- the signal box: the coordinator ----------
function tower() {
  const T = TOWER, out = [];
  const base = { x: T.x, y: T.y, w: T.w, d: T.d, r: 0.6 }, yF = T.y + T.d;
  out.push(S(k.slabOf(base, 0, 14, P, 2, 0.4), { tone: "mid", inner: L(k.sideSeam(base, 4.5, P, 2) + k.sideSeam(base, 9.5, P, 2), { tone: "faint" }) }));
  // the call counter on the front of the base
  const xR = T.x + T.w, rightText = (y, z, text, size, tone, anchor, extra = "") => k.faceTextSvg(k.sideMatrix([xR + 0.5, y], z, P, "right"), text, { size, tone, anchor }).replace("<text", `<text${extra}`);
  out.push(S(k.slabOf({ x: xR, y: T.y + 1.6, w: 0.5, d: T.d - 3.2, r: 0.2 }, 3, 9, P, 1), { tone: "lo", crease: "none" }));
  out.push(rightText(yF - 2.8, 9.8, "MODEL CALLS", 1.5, "lo", "start"));
  out.push(rightText(T.y + 3, 4.4, "0", 4.6, "hi", "end", " data-count"));
  // the cabin, its windows and the roof
  const cab = { x: T.x - 1.5, y: T.y - 1.5, w: T.w + 3, d: T.d + 3, r: 0.4 };
  out.push(S(k.slabOf(cab, 14, 12, P, 2, 0.4), { tone: "mid" }));
  for (let i = 0; i < 4; i++) {
    const x = cab.x + 3 + i * 7.6;
    out.push(S(k.slabOf({ x, y: cab.y + cab.d, w: 5.6, d: 0.4, r: 0.1 }, 16.5, 7.4, P, 1), { tone: "lo", crease: "none", inner: L(k.segment([x, cab.y + cab.d + 0.4, 20.2], [x + 5.6, cab.y + cab.d + 0.4, 20.2], P), { tone: "faint" }) }));
  }
  const roof = { x: cab.x - 2, y: cab.y - 2, w: cab.w + 4, d: cab.d + 4, r: 0.6 };
  out.push(S(k.slabOf(roof, 26, 2, P, 2, 0.5), { tone: "mid" }));
  out.push(S(k.slabOf(k.insetPlan(roof, 4), 28, 1.4, P, 2, 0.3), { tone: "mid" }));
  // the routing lamp: it lights for every routing call
  out.push(S(k.cylinder(T.x + T.w / 2, T.y + T.d / 2, 2.6, 29.4, 1.4, P, 24), { tone: "lo" }));
  out.push(`<g data-towerlamp>${S(k.cylinder(T.x + T.w / 2, T.y + T.d / 2, 1.8, 30.8, 2.2, P, 24, 0.3), { tone: "mid" })}</g>`);
  out.push(topText(roof.x + 2, roof.y + roof.d - 1.4, 28, "COORDINATOR · NO TOOLS", 1.7, "lo"));
  return out.join("");
}
// the lever frame in front of the box and the point rodding to the points
const LF = { x: -116, y: -14, w: 22, d: 5 };
function leverFrame() {
  const out = [S(k.slabOf({ ...LF, r: 0.4 }, 0, 2.4, P, 2, 0.3), { tone: "mid" })];
  out.push(screws(k.corners(LF, 1), 2.4, 0.3));
  for (let i = 0; i < 3; i++) out.push(L(k.ring(LF.x + 6 + i * 5, LF.y + LF.d / 2, 1.3, 2.4, P, 14), { tone: "lo" }));
  return out.join("");
}
function rodding() {
  const y = -10.4, x0 = LF.x + LF.w, x1 = -56, out = [];
  for (let x = x0 + 4; x < x1; x += 8) out.push(S(k.slabOf(box(x, y, 1.6, 2.4, 0.2), 0, 1.4, P, 1), { tone: "lo" }));
  out.push(S(k.slabOf({ x: x0, y: y - 0.35, w: x1 - x0, d: 0.7, r: 0.2 }, 1.4, 0.6, P, 1), { tone: "mid", crease: "none" }));
  return out.join("");
}
// the switch stand at the toe of the points, and the route signal
function switchStand() {
  const out = [S(k.slabOf(box(-55, -10.4, 4, 4, 0.3), 0, 2.4, P, 1, 0.2), { tone: "mid" })];
  out.push(S(k.slabOf(box(-55, -10.4, 1.4, 1.4, 0.2), 2.4, 4, P, 1), { tone: "mid" }));
  return out.join("");
}
function mast() {
  const out = [];
  out.push(S(k.slabOf(box(MAST.x, MAST.y, 6, 6, 0.4), 0, 1.4, P, 2, 0.3), { tone: "lo" }));
  out.push(screws(k.corners(box(MAST.x, MAST.y, 6, 6), 1), 1.4, 0.3));
  out.push(S(k.slabOf(box(MAST.x, MAST.y, 1.6, 1.6, 0.3), 1.4, 20, P, 1), { tone: "mid" }));
  const head = { x: MAST.x - 3, y: MAST.y - 1.2, w: 6, d: 2.4, r: 0.4 };
  out.push(S(k.slabOf(head, 20, 13, P, 2, 0.3), { tone: "mid" }));
  out.push(S(k.slabOf({ x: head.x - 1, y: head.y - 1, w: 8, d: 4.4, r: 0.4 }, 33, 1, P, 2), { tone: "lo" }));
  SIDINGS.forEach((s, i) => {
    const z = 30 - i * 4;
    out.push(`<g data-sig="${s.id}">${S(k.slabOf({ x: MAST.x - 1.4, y: head.y + head.d, w: 2.8, d: 0.6, r: 0.3 }, z - 1.4, 2.8, P, 2), { tone: "mid" })}</g>`);
  });
  return out.join("");
}

// ---------- the panel ----------
function panel() {
  const out = [S(k.slabOf(PANEL, 0, PANEL_H, P, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(PANEL, 2, P, 4), { tone: "faint" }) })];
  const z = PANEL_H;
  out.push(frontText(PANEL.x + 4, PANEL.y + PANEL.d, 3, "AI 420 · M4 · ROUTING", 1.7, "lo"));
  out.push(topText(REQ_X(0) - 2.5, ROW_Y - 4.6, z, "REQUEST", 1.7, "lo"));
  REQS.forEach((r, i) => {
    out.push(lamp(REQ_X(i), ROW_Y, z, 1.7, `data-reqlamp="${i}"`));
    out.push(topText(REQ_X(i), ROW_Y + 5.4, z, String(i + 1), 1.8, "lo", "middle"));
  });
  out.push(topText(ACC_X(0) - 2.5, ROW_Y - 4.6, z, "ROUTING", 1.7, "lo"));
  ["92%", "60%"].forEach((t, i) => {
    out.push(lamp(ACC_X(i), ROW_Y, z, 1.7, `data-acclamp="${i}"`));
    out.push(topText(ACC_X(i), ROW_Y + 5.4, z, t, 1.6, "lo", "middle"));
  });
  out.push(L(k.lineOnTop([PANEL.x, ROW_Y + 8.6], [PANEL.x + PANEL.w, ROW_Y + 8.6], z, P), { tone: "faint" }));
  out.push(screws(k.corners(PANEL, 2.2), z, 0.4));
  return out.join("");
}

// ---------- assemble ----------
const part = (id, svg) => `<g data-part="${id}">${svg}</g>`;
const [O, C, R] = SIDINGS;
const FIGURE_LABEL = `A model rail switchyard on a baseboard. A car carrying a request, its waybill on the roof, rolls up the lead track to a signal box marked coordinator, no tools, with a model-call counter on its front and a lamp on its roof. Past the box, points fan the track into three sidings, each ending at a buffer stop with a lamp. Beside each siding is a platform with tool lockers: orders_agent with get_order, check_shipment and create_support_ticket; catalog_agent with search_products and get_product; and reports_agent with list_orders behind a staff-only fence. A route signal at the points lights the siding chosen. A small panel shows which request is running and whether routing accuracy is 92% or 60%.`;

const BODY = [
  plate(),
  part("orders", ballast(O) + sleepers(O) + rails(O) + platform(O) + bufferStop(O)),
  `<g data-slot="0"></g>`,
  part("tower", tower()),
  part("catalog", platform(C)),
  part("reports", ballast(R)),
  part("catalog", ballast(C) + sleepers(C) + rails(C) + bufferStop(C)),
  part("points", leverFrame() + rodding() + switchStand() + mast() + `<g data-levers></g><g data-blades></g>`),
  part("reports", sleepers(R) + rails(R)),
  `<g data-slot="1"></g>`,
  part("reports", platform(R) + bufferStop(R)),
  `<g data-slot="2"></g>`,
  part("panel", panel()),
];
const svg = k.figureSvg({ width: W, height: H, label: FIGURE_LABEL, body: BODY });

// ---------- parts ----------
const PARTS = [
  { id: "car", act: 0, title: "Car and waybill: the request", fact: "one request · one car · its waybill is the user's message", text: "Each request is a car, and its waybill is what the customer asked. The coordinator reads the waybill and nothing else: it never opens the car to answer it." },
  { id: "tower", act: 0, title: "Signal box: the coordinator", fact: "coordinator · tools: none · routing only", text: "The coordinator holds no tools and never answers. It reads the request (one model call, the roof lamp) and transfers to the specialist that owns that kind of question. The counter on its front counts every model call the team makes." },
  { id: "points", act: 3, title: "Points and route signal: the hand-off", fact: "transfer_to_agent · one hand-off call per route", text: "Throwing the points is the hand-off: ADK's transfer_to_agent, one more model call. A second topic in the same request needs two: back to the coordinator, then out to the next specialist." },
  { id: "orders", act: 0, title: "orders_agent siding", fact: "orders_agent · get_order · check_shipment · create_support_ticket", text: "A customer's own orders, shipping and refunds (by ticket). Its lockers hold only its own three tools. At the locker the specialist spends two calls: the tool call and the reply." },
  { id: "catalog", act: 1, title: "catalog_agent siding", fact: "catalog_agent · search_products · get_product", text: "Products and retail prices, with two tools. Send it an order question and it has nothing to answer with: a wrong route fails, and it still costs every call." },
  { id: "reports", act: 2, title: "reports_agent siding, behind a fence", fact: "reports_agent · list_orders · store-wide numbers, for staff", text: "Store-wide numbers, for staff. Keeping list_orders away from customer-facing agents is the strongest reason the lesson gives for splitting one agent into a team: split on tool access, not on topic." },
];

const DATA = {
  P, W, H, REQS, CAR_START, CAR_TOWER, PLAT, GAUGE,
  sid: Object.fromEntries(SIDINGS.map((s) => [s.id, { y: s.y, agent: s.agent, tools: s.tools, lx: s.lx, path: [[CAR_TOWER, 0], ...(s.y === 0 ? [] : legPts(s.y))] }])),
  order: SIDINGS.map((s) => s.id),
  parts: Object.fromEntries(PARTS.map(({ id, act, fact }) => [id, { act, fact }])),
  LF, MAST, blade: { x0: -50, len: 12 },
  callAt: {
    tower: at([TOWER.x + TOWER.w / 2, TOWER.y + TOWER.d / 2, 33]),
    count: at([TOWER.x + TOWER.w + 0.5, TOWER.y + 4.6, 6]),
    sig: at([MAST.x, MAST.y, 34]),
    tool: Object.fromEntries(SIDINGS.map((s) => [s.id, s.lx.map((lx) => at([lx, s.y - PLAT.off - PLAT.d + 4, PLAT.h + 12.4]))])),
    res: Object.fromEntries(SIDINGS.map((s) => [s.id, at([SID.x1 + 3, s.y, 11])])),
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
const prev = btn("prev"), next = btn("next"), accBtn = btn("accbtn"), replayBtn = btn("replay");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const q = (s) => stage.querySelector(s);
const all = (s, key) => Object.fromEntries([...stage.querySelectorAll(s)].map((e) => [e.dataset[key], e]));
const slots = all("[data-slot]", "slot"), toolLamps = all("[data-tool]", "tool"), resLamps = all("[data-res]", "res"), sigLamps = all("[data-sig]", "sig");
const reqLamps = all("[data-reqlamp]", "reqlamp"), accLamps = all("[data-acclamp]", "acclamp");
const towerLamp = q("[data-towerlamp]"), countEl = q("[data-count]"), leversEl = q("[data-levers]"), bladesEl = q("[data-blades]");
const groups = [...stage.querySelectorAll("[data-part]")];
const setLit = (el, on) => { const s = el.querySelector(".iso-solid") || el; if (on) s.setAttribute("data-lit", ""); else s.removeAttribute("data-lit"); };
const setText = (el, t) => { if (el.textContent !== t) el.textContent = t; };
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const follow = (x, target, rate, dt) => { const nx = target + (x - target) * Math.exp(-rate * dt); return Math.abs(nx - target) < 0.004 ? target : nx; };
function announce(text) { if (liveText.textContent !== text) liveText.textContent = text; }

// ---------- path helpers ----------
function cum(pts) { const c = [0]; for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return c; }
function along(pts, s) {
  const c = cum(pts); let i = 1; while (i < pts.length - 1 && c[i] < s) i++;
  const a = pts[i - 1], b = pts[i], u = Math.max(0, Math.min(1, (s - c[i - 1]) / (c[i] - c[i - 1] || 1)));
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
  return { p: [a[0] + dx * u, a[1] + dy * u], t: [dx / l, dy / l] };
}
const sidingPath = (id, x) => { const s = D.sid[id]; return [...s.path, [x, s.y]]; };

// ---------- the script of one request: moves and model calls ----------
// a team turn: route (the box) · hand-off (the points) · tool call · reply = 4 calls;
// the second topic adds the hand-off back to the coordinator first = 5.
function script(r, acc) {
  const R = D.REQS[r], ev = [];
  let pos = [[D.CAR_START, 0], [D.CAR_TOWER, 0]];
  ev.push({ k: "move", path: pos, dur: 1.6, note: "the request arrives" });
  R.hops.forEach((h, i) => {
    const to = acc === 1 && R.mis && i === 0 ? R.mis.to : h.to, ok = to === h.to;
    if (i > 0) {
      ev.push({ k: "move", path: pos.slice().reverse(), dur: 2.6, note: "back to the coordinator" });
      ev.push({ k: "call", who: "back", dur: 1.1, note: "hand-off back to the coordinator" });
    }
    ev.push({ k: "call", who: "route", dur: 1.2, note: "coordinator reads the request: routing call", hop: i });
    ev.push({ k: "call", who: "hand", to, dur: 1.2, note: "transfer_to_agent → " + D.sid[to].agent, hop: i });
    const x = D.sid[to].lx[ok ? h.tool : 0];
    pos = sidingPath(to, x);
    ev.push({ k: "move", path: pos, dur: 2.8, note: "down to " + D.sid[to].agent });
    ev.push({ k: "call", who: "tool", to, tool: ok ? h.tool : -1, dur: 1.3, note: ok ? h.call : D.sid[to].agent + " has no " + D.sid[h.to].tools[h.tool], hop: i, ok });
    ev.push({ k: "call", who: "reply", to, dur: 1.2, ok, note: ok ? D.sid[to].agent + " replies" : "the reply can't answer it: this request fails", hop: i });
  });
  let t = 0; for (const e of ev) { e.t0 = t; t += e.dur; }
  return { ev, total: t };
}
// the state at time t
function stateAt(sc, t) {
  const st = { calls: 0, lever: "catalog", lit: {}, res: {}, route: false, car: null, ev: null, phase: 0, misroute: false, sig: null };
  let car = { p: [D.CAR_START, 0], t: [1, 0] };
  for (const e of sc.ev) {
    if (t < e.t0) break;
    const u = Math.min(1, (t - e.t0) / e.dur);
    st.ev = e; st.phase = u;
    if (e.k === "move") { const c = cum(e.path).at(-1); car = along(e.path, c * ease(u)); st.lit = {}; st.sig = st.sig; }
    else {
      st.calls++;
      if (e.who === "route") { st.route = u < 0.85; st.sig = null; }
      if (e.who === "back") { st.route = false; st.lit = {}; }
      if (e.who === "hand") { st.lever = e.to; st.sig = e.to; st.route = false; }
      if (e.who === "tool") { st.lit = e.tool >= 0 ? { [e.to + "-" + e.tool]: true } : {}; }
      if (e.who === "reply") { if (e.ok) st.res[e.to] = true; else st.misroute = true; }
    }
  }
  st.car = car;
  return st;
}

// ---------- the car: rebuilt in the page as it rolls ----------
function rect(c, t, n, l0, l1, w0, w1) {
  const P = (a, b) => [c[0] + t[0] * a + n[0] * b, c[1] + t[1] * a + n[1] * b];
  return [P(l0, w0), P(l1, w0), P(l1, w1), P(l0, w1)];
}
function plateMatrix(c, t, n, z) {
  const o = iso([c[0], c[1], z], D.P), u = iso([c[0] + t[0], c[1] + t[1], z], D.P), v = iso([c[0] + n[0], c[1] + n[1], z], D.P);
  return "matrix(" + [u[0] - o[0], u[1] - o[1], v[0] - o[0], v[1] - o[1], o[0], o[1]].map((x) => x.toFixed(3)).join(" ") + ")";
}
function carSvg(car, plate) {
  let t = car.t; if (t[0] < 0) t = [-t[0], -t[1]];
  const n = [-t[1], t[0]], c = car.p, out = [];
  const X = (ring, z, h, tone, more) => solidSvg(extrude(ring, z, h, D.P), { tone, ...more });
  for (const a of [-7.5, 7.5]) out.push(X(rect(c, t, n, a - 3.4, a + 3.4, -4.2, 4.2), 1.6, 1.8, "mid"));
  out.push(X(rect(c, t, n, -12.5, 12.5, -3.6, 3.6), 3.4, 1.4, "lo"));
  out.push(X(rect(c, t, n, -11.5, 11.5, -4.8, 4.8), 4.8, 9, "hi", { lit: true }));
  out.push(X(rect(c, t, n, -12.2, 12.2, -5.4, 5.4), 13.8, 1.1, "mid"));
  out.push(X(rect(c, t, n, -7.5, 7.5, -3.6, 3.6), 14.9, 0.35, "hi", { crease: "none" }));
  const pz = 15.25, tp = (dy) => [c[0] + n[0] * dy, c[1] + n[1] * dy];
  out.push(faceTextSvg(plateMatrix(tp(-0.6), t, n, pz), plate[0], { size: 2.3, tone: "hi", anchor: "middle" }));
  out.push(faceTextSvg(plateMatrix(tp(2.4), t, n, pz), plate[1], { size: 2.3, tone: "hi", anchor: "middle" }));
  return out.join("");
}
// the point blades: two short rails that swing to the road chosen
function bladesSvg(k) {
  const a = k * Math.atan2(D.GAUGE, D.blade.len), x0 = D.blade.x0, len = D.blade.len, out = [];
  for (const o of [-D.GAUGE, D.GAUGE]) {
    const t = [Math.cos(a), Math.sin(a)], n = [-t[1], t[0]], c = [x0 + t[0] * len / 2, o + t[1] * len / 2];
    out.push(solidSvg(extrude(rect(c, t, n, -len / 2, len / 2, -0.5, 0.5), 1.3, 1, D.P), { tone: "hi", crease: "none" }));
  }
  return out.join("");
}
function leversSvg(kk) {
  const out = [];
  D.order.forEach((id, i) => {
    const pulled = Math.max(0, 1 - Math.abs(kk - (i - 1))), x = D.LF.x + 6 + i * 5, y = D.LF.y + D.LF.d / 2 + pulled * 1.2;
    out.push(solidSvg(extrude([[x - 0.5, y - 0.5], [x + 0.5, y - 0.5], [x + 0.5, y + 0.5], [x - 0.5, y + 0.5]], 2.4, 5 + pulled * 1.5, D.P), { tone: pulled > 0.5 ? "hi" : "mid" }));
    out.push(solidSvg(extrude([[x - 0.9, y - 0.7], [x + 0.9, y - 0.7], [x + 0.9, y + 0.7], [x - 0.9, y + 0.7]], 7.4 + pulled * 1.5, 1.2, D.P), { tone: "mid" }));
  });
  return out.join("");
}
// ---------- update ----------
let req = 0, acc = 0, sc = script(req, acc), clock = 0, selected = null, bladeK = 0, carKey = "", bladeKey = "", leverKey = "", slotIx = -1;
const KOF = { orders: -1, catalog: 0, reports: 1 };
function update(dt, calm) {
  if (calm) clock = sc.total; else clock = Math.min(sc.total, clock + dt);
  const st = stateAt(sc, clock);
  const want = KOF[st.lever];
  bladeK = calm ? want : follow(bladeK, want, 5, dt);
  // the car, in the slot of the band it is in
  const cy = st.car.p[1], slot = cy < -20 ? 0 : cy < 20 ? 1 : 2;
  const key = st.car.p.map((v) => v.toFixed(2)).join(",") + req;
  if (key !== carKey || slot !== slotIx) {
    carKey = key;
    if (slot !== slotIx) { for (const s of Object.values(slots)) s.innerHTML = ""; slotIx = slot; }
    slots[slot].innerHTML = carSvg(st.car, D.REQS[req].plate);
  }
  const bk = bladeK.toFixed(3);
  if (bk !== bladeKey) { bladeKey = bk; bladesEl.innerHTML = bladesSvg(bladeK); }
  if (bk !== leverKey) { leverKey = bk; leversEl.innerHTML = leversSvg(bladeK); }
  setText(countEl, String(st.calls));
  setLit(towerLamp, st.route || (st.ev && st.ev.who === "back" && st.phase < 0.85));
  for (const [id, el] of Object.entries(toolLamps)) setLit(el, !!st.lit[id]);
  for (const [id, el] of Object.entries(resLamps)) setLit(el, !!st.res[id]);
  for (const [id, el] of Object.entries(sigLamps)) setLit(el, st.sig === id);
  for (const [i, el] of Object.entries(reqLamps)) setLit(el, +i === req);
  for (const [i, el] of Object.entries(accLamps)) setLit(el, +i === acc);
  return { busy: clock < sc.total || bladeK !== want, st };
}

// ---------- words ----------
const single = () => D.REQS[req].hops.length === 1 ? "2–3" : "4–6";
function verdict(st) {
  const R = D.REQS[req];
  if (st.misroute) return "misrouted: " + st.calls + " model calls spent, and the answer fails";
  return st.calls + " model calls · a single agent: " + single();
}
function stepText(st) {
  const R = D.REQS[req], head = "request " + (req + 1) + "/4 · routing " + (acc ? "60%" : "92%") + " · ";
  if (clock >= sc.total) return head + '"' + R.ask + '" · ' + verdict(st);
  return head + '"' + R.ask + '"' + (st.ev ? " · " + st.ev.note : "");
}
function readoutText(st) {
  if (selected) return D.parts[selected].fact;
  if (clock >= sc.total) return verdict(st).replace(" · a single agent: ", " · single agent ");
  return "request " + (req + 1) + "/4 · calls " + st.calls;
}
let lastSt = null;
function labels(st) {
  const A = D.callAt, R = D.REQS[req], narrow = stage.clientWidth < 520;
  const put = (id, at, [lx, ly], side, text, more) => co.put(id, { at, dx: lx - at[0], dy: ly - at[1], side, text, ...more });
  co.begin();
  const carAt = iso([st.car.p[0], st.car.p[1], 15.5], D.P);
  put("ask", carAt, [626, 42], "left", '"' + R.ask + '"', { strong: true });
  const e = st.ev, done = clock >= sc.total;
  if (e && !done) {
    if (e.who === "route" || e.who === "back") put("box", A.tower, [14, 30], "right", e.note, { minor: true });
    if (e.who === "hand") put("hand", A.sig, [14, 30], "right", e.note, { minor: true });
    if (e.who === "tool") put("tool", e.tool >= 0 ? A.tool[e.to][e.tool] : A.tool[e.to][0], [626, 68], "left", e.note, { strong: !e.ok, minor: e.ok });
    if (e.who === "reply") put("reply", A.res[e.to], [626, 68], "left", e.note, { strong: !e.ok });
  }
  if (done) {
    const last = sc.ev[sc.ev.length - 1];
    if (st.misroute) put("end", carAt, [626, 68], "left", "wrong siding: " + D.sid[last.to].agent + " has no " + D.sid[D.REQS[req].hops[0].to].tools[0], { strong: true });
    else put("end", A.res[last.to], [626, 68], "left", "answered by " + D.REQS[req].hops.map((h) => D.sid[h.to].agent).join(" + "), {});
  }
  put("count", A.count, [14, 150], "right", st.calls + (st.calls === 1 ? " model call" : " model calls") + (done ? " · single agent " + single() : ""), { strong: done, minor: !done });
  co.end();
}
function place(st) { setText(readout, readoutText(st)); labels(st); }

function controls() {
  prev.disabled = req === 0;
  accBtn.querySelector("span").textContent = acc ? "60%" : "92%";
  accBtn.setAttribute("aria-pressed", String(acc === 1));
  stage.setAttribute("aria-valuenow", String(req));
}
function setRun(r, a, calm) {
  req = (r + 4) % 4; acc = a; sc = script(req, acc); clock = calm ? sc.total : 0; carKey = "";
  controls();
  const st = stateAt(sc, sc.total);
  stage.setAttribute("aria-valuetext", "request " + (req + 1) + ': "' + D.REQS[req].ask + '" · ' + verdict(st));
  if (!touring) announce('request ' + (req + 1) + ': "' + D.REQS[req].ask + '" · routing ' + (acc ? "60%" : "92%") + " · " + verdict(st));
  go();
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
const TOUR = [[0, 0], [1, 0], [2, 0], [3, 0], [1, 1]];
let touring = !still.matches, tourIx = 0, hold2 = 0, idleTimer = 0, visible = false, frame = 0, lastT = 0;
function tourTick(dt, busy) {
  if (busy) { hold2 = 0; return; }
  hold2 += dt;
  if (hold2 > 3.2) { hold2 = 0; tourIx = (tourIx + 1) % TOUR.length; setRun(TOUR[tourIx][0], TOUR[tourIx][1]); }
}
function tick(now) {
  const dt = lastT ? Math.min((now - lastT) / 1000, 1 / 30) : 1 / 60;
  lastT = now;
  const { busy, st } = update(dt, still.matches);
  if (touring) tourTick(dt, busy);
  lastSt = st; place(st);
  frame = visible && (busy || touring) ? requestAnimationFrame(tick) : 0;
}
function go() { if (!frame && visible) { lastT = 0; frame = requestAnimationFrame(tick); } }
function hold() {
  touring = false;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (still.matches || selected || stage.matches(":hover, :focus-within") || ROOT.matches(":focus-within")) return hold();
    touring = true; tourIx = 0; hold2 = 0; setRun(...TOUR[0]); go();
  }, 12000);
}
const forward = () => { hold(); setRun(req + 1, acc, still.matches); };
const back = () => { if (req === 0) return; hold(); setRun(req - 1, acc, still.matches); };
const replay = () => { hold(); setRun(req, acc, still.matches); };
const toggleAcc = () => { hold(); setRun(acc ? req : 1, acc ? 0 : 1, still.matches); };

new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) go(); }, { rootMargin: "120px 0px" }).observe(stage);
const partAt = (t) => t.closest && t.closest("[data-part]");
const refresh = () => { if (lastSt) place(lastSt); };
stage.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; const g = partAt(e.target); select(g ? g.dataset.part : null); refresh(); });
stage.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { select(null); refresh(); } });
stage.addEventListener("click", (e) => { hold(); const g = partAt(e.target); if (!g) { select(null); return refresh(); } if (e.pointerType !== "mouse") select(selected === g.dataset.part ? null : g.dataset.part); refresh(); });
stage.addEventListener("keydown", (e) => {
  const keys = { ArrowRight: forward, ArrowDown: forward, " ": replay, Enter: replay, ArrowLeft: back, ArrowUp: back, r: toggleAcc, R: toggleAcc, Escape: () => { hold(); select(null); refresh(); } };
  if (!keys[e.key] || e.metaKey || e.ctrlKey || e.altKey) return;
  e.preventDefault(); keys[e.key]();
});
prev.addEventListener("click", back);
next.addEventListener("click", forward);
replayBtn.addEventListener("click", replay);
accBtn.addEventListener("click", toggleAcc);
for (const item of items) {
  const id = item.dataset.select;
  item.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { hold(); select(id); refresh(); } });
  item.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { select(null); refresh(); } });
  const pick = () => { hold(); select(id); setRun(D.parts[id].act, id === "catalog" && acc ? 1 : acc, still.matches); refresh(); };
  item.addEventListener("click", pick);
  item.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
  item.addEventListener("focus", () => { hold(); select(id); refresh(); });
  item.addEventListener("blur", () => { select(null); refresh(); });
}
// the car is part "car": hovering it shows the request
stage.querySelectorAll("[data-slot]").forEach((s) => s.setAttribute("data-part", "car"));
groups.push(...stage.querySelectorAll("[data-slot]"));
setRun(0, 0, still.matches);
{ const r = update(0, still.matches); lastSt = r.st; place(r.st); }
`;

const plateBody = k.plateHtml({
  fig: "Fig 21",
  title: "Multi-agent orchestration · route, hand off, answer",
  hint: "← → request · R routing · L labels",
  readout: "request 1/4",
  keys: [
    { mark: "lit", label: "Lit: the request car, the coordinator's routing call, the route set, and the tool in use" },
    { mark: "raised", label: "One siding per specialist, each with only its own tools" },
  ],
  caption: `The team is AI 420 Module 4's: a coordinator with no tools that routes each request to orders_agent, catalog_agent or reports_agent. The call counts are the module simulator's: each turn costs a routing call, a hand-off and the specialist's two calls (4); a second topic adds the hand-off back to the coordinator (5); a single agent spends 2 calls a turn, 3 about a third of the time. Routing accuracy is the simulator's setting (92%, or 60% for worse routing); the misroute at 60% is staged here on request 2. Orchestration can also be fixed in code, in sequence, in parallel or in a loop (SequentialAgent, ParallelAgent), with no model call to route; this yard shows the LLM-routed team the AIC builds.`,
  body: `<div class="iso-stage" tabindex="0" role="slider" aria-label="Rail switchyard for a coordinator and three specialists. Left and right arrows choose the request; R switches routing accuracy between 92% and 60%; Enter replays; hover or tap a part to read about it." aria-valuemin="0" aria-valuemax="3" aria-valuenow="0" aria-valuetext="ready">${svg}${calloutLayer(W, H)}</div>
<div class="pc-controls"><button type="button" class="pc-btn" data-prev aria-label="Previous request" disabled>←</button><button type="button" class="pc-btn pc-next" data-next aria-label="Next request">Next request →</button><button type="button" class="pc-btn" data-replay aria-keyshortcuts="Enter">Replay</button><span class="pc-right"></span><button type="button" class="pc-btn" data-accbtn aria-pressed="false" aria-keyshortcuts="R">Routing <span>92%</span></button>${LABELS_BUTTON}${EXPAND_BUTTON}<span class="pc-live" aria-live="polite" data-live></span></div>`,
});

const html = embedHtml({
  slug: "switchyard",
  plate: plateBody,
  parts: partsHtml(PARTS, { tip: "Point at a part, or focus it, to find it in the figure. Click or press Enter to send a request that shows it." }),
  css: CALLOUT_CSS,
  task: "Count the model calls for “where is order 1004?”, then for the two-part request. Where does each extra call come from? Then set routing to 60% and send request 2: does the misroute cost any fewer calls?",
  live,
});
page("switchyard", html, {
  title: "Anatomy of multi-agent orchestration",
  lede: "A rail switchyard where a signal box with no tools routes each request to one specialist's siding: count the model calls a team spends on routing and hand-offs, and see what a misroute costs.",
  credit: `From AI 420 Module 4, Multi-Agent Orchestration &amp; Evaluation (City University of Seattle, CC BY 4.0). The call counts and routing accuracy are the module's Multi-Agent Eval Lab simulator.`,
});
