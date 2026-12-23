// Anatomy of a model registry, for AI 430 Module 1 (Pipelines, DataOps & Experiment Tracking).
//
// A key cabinet on a bench. Every training run that is registered hangs a new key on the next
// numbered hook: the key is the model file, and its tag is what MLflow logged with it (the data
// version, the parameters and the MAE). A brass champion fob rides a carriage on a rail above the
// hooks. A cable runs from the rail to a serving box whose code never changes: it loads
// demand@champion, so whichever key wears the fob is the model that serves forecasts. Promote moves
// the fob to the newest key; roll back moves it to the one before. No key is ever changed or
// retrained, and the code is deployed once.
//
// The run is the course's own: scenario 5 of the Module 1 simulator (a normal week, promoted; the
// renamed temp_c batch with validation off, promoted; roll back), with a second normal week before
// the bad batch and a third after it. MAE, data versions and parameters follow the simulator: a
// normal week scores 11.8, then 11.5, then 11.2; the renamed column scores 17.9; every run uses
// n_estimators=200, seed=42; the data version goes up by one with each batch, starting at d2.
import { k, EXPAND_BUTTON, embedHtml, partsHtml, page } from "../tools/embed.mjs";
import { calloutLayer, CALLOUT_CSS, CALLOUT_JS, LABELS_BUTTON } from "../tools/callouts.mjs";

// ---------- the model ----------
const VERSIONS = [
  { v: "v1", data: "d2", mae: 11.8, cuts: [1.6, 0.6, 2.2] },
  { v: "v2", data: "d3", mae: 11.5, cuts: [0.8, 2.2, 1.0] },
  { v: "v3", data: "d4", mae: 17.9, cuts: [2.4, 1.2, 0.4], bad: true },
  { v: "v4", data: "d5", mae: 11.2, cuts: [1.2, 2.0, 1.8] },
];
// one frame per step: how many versions hang, which holds the champion fob, and the action
function simulate() {
  let reg = 0, champ = null;
  const past = [], frames = [];
  const snap = (f) => frames.push({ ...f, reg, champ, past: [...past] });
  const register = (note) => { reg++; snap({ act: "register", note }); };
  const promote = (note) => { const i = reg - 1; if (champ !== null) past.push(champ); champ = i; snap({ act: "promote", note }); };
  const rollback = (note) => { champ = past.pop(); snap({ act: "rollback", note }); };
  snap({ act: "", note: "" });
  register("week d2 trains · registered as demand v1 · MAE 11.8");
  promote("promote: the champion alias moves to v1");
  register("week d3 trains · v2 registered, MAE 11.5 · newest, not yet the champion");
  promote("promote: champion moves to v2 · v1 stays on its hook");
  register("week d4: temp_c renamed, validation off · v3 trains with no error, MAE 17.9");
  promote("promote v3: a worse model is now serving forecasts");
  rollback("roll back: the alias moves to v2 · no retraining, no redeploy of code");
  register("week d5 trains · v4 registered, MAE 11.2 · champion stays on v2 until someone promotes v4");
  return frames;
}
const FRAMES = simulate();
const STEP_TAGS = [["", ""], ["REG", "v1"], ["PROM", "v1"], ["REG", "v2"], ["PROM", "v2"], ["REG", "v3"], ["PROM", "v3"], ["ROLL", "BACK"], ["REG", "v4"]];

// ---------- world ----------
const W = 640, H = 420;
const PLATE = { x: -90, y: -52, w: 222, d: 148, r: 9 };
const PLATE_H = 9, FOOT_H = 5;
const box = (cx, cy, w, d, r = 0.8) => ({ x: cx - w / 2, y: cy - d / 2, w, d, r });
const CAB = { x: -72, y: -42, w: 126, d: 24, r: 0.8 }, CAB_H = 92, WALL = 3;
const BACK = CAB.y + WALL, FRONT = CAB.y + CAB.d; // the back panel's inner face; the open front
const X0 = CAB.x + WALL, X1 = CAB.x + CAB.w - WALL, ZB = 5, ZT = CAB_H - 3; // the inside
const HX = (i) => -45 + i * 25;
const BAR = { z0: 56, z1: 64, d: 2 }, HOOK = { z: 58.6, s: 1.4, len: 7 };
const TAG = { y: BACK + BAR.d + HOOK.len - 1.4, t: 0.8, w: 17, z0: 36.5, z1: 53 };
const RAIL = { y: BACK + 8, z: 82, x0: X0 + 2, x1: X1 - 2 };
const CAR = { w: 12, d: 4.8, z0: 79.6, z1: 84.4 }, PARK = X0 + 8;
const FOB = { y: RAIL.y + CAR.d / 2 + 0.3, t: 0.8, w: 12, z0: 68.4, z1: 77 };
const DOOR = { angle: 82, len: CAB.w - 2, t: 2.4, z0: 3, z1: CAB_H - 2 };
const SRV = { x: 76, y: -34, w: 46, d: 34, r: 1.2 }, SRV_H = 24;
const PANEL = { x: -36, y: 40, w: 162, d: 26, r: 2 }, PANEL_H = 5;
const STEP_X = (i) => -27 + (i - 1) * 11, ROW_Y = 49.5;
const ACT_X = { register: 70, promote: 89, rollback: 108 };

const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), [CAB.x, CAB.y, CAB_H + 1], [CAB.x + CAB.w, CAB.y, CAB_H + 1]],
  W, H, { pad: 18, azimuth: 60, elevation: 27 },
);

const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const Dt = (points, style) => k.dotsSvg(points, style);
const screws = (list, z, size = 0.45) => Dt(list.map(([x, y]) => at([x, y, z])), { size });
const topText = (x, y, z, text, size, tone = "mid", anchor = "start", extra = "") => k.faceTextSvg(k.topMatrix([x, y], z, P, "x"), text, { size, tone, anchor }).replace("<text", `<text${extra}`);
const frontText = (x, y, z, text, size, tone = "mid", anchor = "start", extra = "") => k.faceTextSvg(k.sideMatrix([x, y], z, P, "left"), text, { size, tone, anchor }).replace("<text", `<text${extra}`);
const rightText = (x, y, z, text, size, tone = "mid", anchor = "start") => k.faceTextSvg(k.sideMatrix([x, y], z, P, "right"), text, { size, tone, anchor });

// ---------- a plate standing upright: a polygon in x–z, thick along y ----------
// (tags, keys and the fob hang facing the viewer; the kit's extrude only goes up z)
const cam = k.cameraOf(P);
const view = [cam.cosA * cam.cosE, cam.sinA * cam.cosE, cam.sinE];
const area2 = (pts) => pts.reduce((s, [x, y], i) => { const [u, v] = pts[(i + 1) % pts.length]; return s + x * v - u * y; }, 0);
const oriented = (pts) => (area2(pts) < 0 ? pts : [...pts].reverse());
const pathOf = (pts, closed) => "M" + pts.map(([x, y]) => x.toFixed(2) + " " + y.toFixed(2)).join("L") + (closed ? "Z" : "");
function upright(poly, y0, y1, { tone = "mid", lit = false, inner = "", face = 2 } = {}) {
  const ccw = area2(poly) > 0;
  const n = poly.length;
  const F = poly.map(([x, z]) => at([x, y1, z])), B = poly.map(([x, z]) => at([x, y0, z]));
  const vis = poly.map(([ax, az], i) => {
    const [bx, bz] = poly[(i + 1) % n];
    const [dx, dz] = [bx - ax, bz - az], len = Math.hypot(dx, dz) || 1;
    const [nx, nz] = ccw ? [dz / len, -dx / len] : [-dz / len, dx / len];
    return { on: nx * view[0] + nz * view[2] > 1e-6, nx, nz };
  });
  const fill = [pathOf(oriented(F), true)], shades = [[], [], [], []], tops = [], lines = [pathOf(F, true)];
  vis.forEach(({ on, nx, nz }, i) => {
    if (!on) return;
    const j = (i + 1) % n, quad = pathOf(oriented([F[i], F[j], B[j], B[i]]), true);
    fill.push(quad);
    if (nz > 0.55) tops.push(quad); else shades[nx > 0 ? 0 : 1].push(quad);
    lines.push(pathOf([B[i], B[j]]));
    if (!vis[(i + n - 1) % n].on) lines.push(pathOf([F[i], B[i]]));
    if (!vis[j].on) lines.push(pathOf([F[j], B[j]]));
  });
  const shadeSvg = shades.map((d, s) => (d.length ? `<path class="iso-shade" data-shade="${s}" d="${d.join("")}"/>` : "")).join("");
  return `<g class="iso-solid"${lit ? " data-lit" : ""}><path class="iso-fill" d="${fill.join("")}"/>${shadeSvg}${tops.length ? `<path class="iso-top" d="${tops.join("")}"/>` : ""}<path class="iso-shade" data-shade="${face}" d="${pathOf(oriented(F), true)}"/>${inner}<path class="iso-line iso-edge" data-tone="${tone}" d="${lines.join("")}"/></g>`;
}
const arcXZ = (cx, cz, r, a0, a1, steps = 16) => Array.from({ length: steps + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / steps; return [cx + r * Math.cos(a), cz + r * Math.sin(a)]; });
const ringXZ = (cx, cz, r, y, steps = 28) => pathOf(arcXZ(cx, cz, r, 0, Math.PI * 2, steps).slice(0, -1).map(([x, z]) => at([x, y, z])), true);
const roundRectXZ = (x0, z0, x1, z1, r) => [
  ...arcXZ(x1 - r, z0 + r, r, -Math.PI / 2, 0, 4), ...arcXZ(x1 - r, z1 - r, r, 0, Math.PI / 2, 4),
  ...arcXZ(x0 + r, z1 - r, r, Math.PI / 2, Math.PI, 4), ...arcXZ(x0 + r, z0 + r, r, Math.PI, Math.PI * 1.5, 4),
];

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

// ---------- the cabinet: back, left wall and floor first; what hangs inside; then right wall and top ----------
const wallSeam = (plan, z) => L(k.sideSeam(plan, z, P, 2), { tone: "faint" });
function cabinetBack() {
  const out = [];
  const plinth = { x: CAB.x + 2, y: CAB.y + 2, w: CAB.w - 4, d: CAB.d - 3, r: 0.6 };
  out.push(S(k.slabOf(plinth, 0, 2, P, 2), { tone: "lo" }));
  out.push(S(k.slabOf({ x: CAB.x, y: CAB.y, w: CAB.w, d: CAB.d, r: 0.8 }, 2, ZB - 2, P, 2, 0.4), { tone: "mid" }));
  out.push(S(k.slabOf({ x: CAB.x, y: CAB.y, w: CAB.w, d: WALL, r: 0.4 }, ZB, ZT - ZB, P, 2), { tone: "mid" }));
  out.push(S(k.slabOf({ x: CAB.x, y: CAB.y, w: WALL, d: CAB.d, r: 0.4 }, ZB, ZT - ZB, P, 2), { tone: "mid" }));
  // the back panel's inner face: a routed groove frame and a maker's plate
  const g = 4;
  out.push(L(k.pathOf([at([X0 + g, BACK, ZB + g]), at([X1 - g, BACK, ZB + g]), at([X1 - g, BACK, ZT - g]), at([X0 + g, BACK, ZT - g])], true), { tone: "faint" }));
  // the floor of the cabinet: a ruled lip at the front
  out.push(L(k.lineOnTop([X0, FRONT - 3], [X1, FRONT - 3], ZB, P), { tone: "faint" }));
  return out.join("");
}
function hookBar() {
  const out = [];
  const bar = { x: X0 + 1, y: BACK, w: X1 - X0 - 2, d: BAR.d, r: 0.3 };
  out.push(S(k.slabOf(bar, BAR.z0, BAR.z1 - BAR.z0, P, 2, 0.3), { tone: "mid", inner: wallSeam(bar, BAR.z0 + 1.2) }));
  out.push(Dt([X0 + 4, X1 - 4, (X0 + X1) / 2].map((x) => at([x, BACK + BAR.d, BAR.z1 - 1.6])), { size: 0.45 }));
  VERSIONS.forEach((v, i) => {
    const x = HX(i);
    // the number plate over the hook
    out.push(S(k.slabOf({ x: x - 4.2, y: BACK + BAR.d, w: 8.4, d: 0.5, r: 0.2 }, 60.4, 3.2, P, 1), { tone: "mid", crease: "none" }));
    out.push(frontText(x, BACK + BAR.d + 0.5, 61.3, v.v, 2.3, "hi", "middle", ` data-num="${i}"`));
    // the hook: a square peg with an upturned tip
    const yb = BACK + BAR.d, ye = yb + HOOK.len;
    out.push(S(k.slabOf({ x: x - HOOK.s / 2, y: yb, w: HOOK.s, d: HOOK.len, r: 0.3 }, HOOK.z - HOOK.s / 2, HOOK.s, P, 2), { tone: "mid" }));
    out.push(S(k.slabOf({ x: x - HOOK.s / 2, y: ye - HOOK.s, w: HOOK.s, d: HOOK.s, r: 0.3 }, HOOK.z + HOOK.s / 2, 2, P, 2), { tone: "mid" }));
    out.push(S(k.slabOf({ x: x - 2, y: yb, w: 4, d: 0.5, r: 0.4 }, HOOK.z - 2, 4, P, 2), { tone: "lo" }));
  });
  return out.join("");
}
// one version: a split ring on the hook, the tag of what was logged, and the key (the model file)
function versionSvg(v, i) {
  const x = HX(i), yf = TAG.y + TAG.t, out = [];
  const ringY = TAG.y + TAG.t + 0.3, eyeZ = TAG.z1 - 2;
  const tag = roundRectXZ(x - TAG.w / 2, TAG.z0, x + TAG.w / 2, TAG.z1, 1.6);
  const lines = [];
  lines.push(L(ringXZ(x, eyeZ, 1.1, yf), { tone: "lo" }));
  lines.push(L(k.pathOf([at([x - TAG.w / 2, yf, eyeZ - 2.4]), at([x + TAG.w / 2, yf, eyeZ - 2.4])]), { tone: "faint" }));
  lines.push(frontText(x - TAG.w / 2 + 1.6, yf, eyeZ - 5.2, "data " + v.data, 1.75, "mid"));
  lines.push(frontText(x - TAG.w / 2 + 1.6, yf, eyeZ - 8.6, "MAE " + v.mae.toFixed(1), 2.5, "hi"));
  lines.push(frontText(x - TAG.w / 2 + 1.6, yf, eyeZ - 11.4, "n_est 200", 1.5, "lo"));
  lines.push(frontText(x - TAG.w / 2 + 1.6, yf, eyeZ - 13.6, "seed 42", 1.5, "lo"));
  out.push(`<g data-tag="${i}">${upright(tag, TAG.y, yf, { tone: "mid", inner: lines.join("") })}</g>`);
  // the split ring, through the tag's eyelet and over the hook
  out.push(L(ringXZ(x, eyeZ + 2.9, 3, ringY) + ringXZ(x, eyeZ + 2.9, 2.5, ringY), { tone: "mid" }));
  // the key: a small ring at the tag's foot, then bow, shank and a bit cut for this version
  const kz = TAG.z0 - 1.8, ky0 = TAG.y + 0.1, ky1 = ky0 + 0.7;
  out.push(L(ringXZ(x, kz, 1.6, ky1 + 0.2), { tone: "mid" }));
  const bowZ = kz - 5.6;
  const [c1, c2, c3] = v.cuts;
  const bit = [[x - 1.3, bowZ - 2], [x - 1.3, 11.6], [x - 0.4, 10.6], [x + 1.3, 10.6], [x + 1.3, 12], [x + 5.2, 12], [x + 5.2 - c1, 13.4], [x + 5.2, 14.8], [x + 5.2 - c2, 16.2], [x + 5.2, 17.6], [x + 5.2 - c3, 19], [x + 5.2, 20.4], [x + 1.3, 20.4], [x + 1.3, bowZ - 2]];
  out.push(upright(bit, ky0, ky1, { tone: "mid", inner: L(k.pathOf([at([x, ky1, 10.6]), at([x, ky1, bowZ - 3.2])]), { tone: "faint" }) }));
  const bow = arcXZ(x, bowZ, 4.2, 0, Math.PI * 2, 24).slice(0, -1);
  out.push(upright(bow, ky0, ky1, { tone: "mid", inner: L(ringXZ(x, bowZ + 0.6, 1.3, ky1), { tone: "lo" }) + frontText(x, ky1, bowZ - 2.6, v.v, 1.3, "lo", "middle") }));
  return `<g data-part="keys" data-ver="${i}">${out.join("")}</g>`;
}
function railSvg() {
  const out = [];
  for (const bx of [RAIL.x0 + 2, RAIL.x1 - 2]) {
    out.push(S(k.slabOf({ x: bx - 1.6, y: BACK, w: 3.2, d: RAIL.y - BACK + 1.2, r: 0.3 }, RAIL.z - 2.2, 4.4, P, 2), { tone: "mid" }));
    out.push(Dt([at([bx, BACK + 0.1, RAIL.z + 1.6])], { size: 0.35 }));
  }
  out.push(S(k.slabOf({ x: RAIL.x0, y: RAIL.y - 1, w: RAIL.x1 - RAIL.x0, d: 2, r: 0.6 }, RAIL.z - 1, 2, P, 4), { tone: "mid" }));
  // index ticks along the rail's front, one major per hook
  const ticks = [];
  for (let x = HX(0) - 10; x <= HX(3) + 10.01; x += 2.5) {
    const major = VERSIONS.some((_, i) => Math.abs(HX(i) - x) < 0.01);
    ticks.push([k.pathOf([at([x, RAIL.y + 1, RAIL.z - 1]), at([x, RAIL.y + 1, RAIL.z - (major ? 0.1 : 0.5)])]), major]);
  }
  out.push(L(ticks.filter((t) => !t[1]).map((t) => t[0]).join(""), { tone: "faint" }));
  out.push(L(ticks.filter((t) => t[1]).map((t) => t[0]).join(""), { tone: "lo" }));
  return out.join("");
}
// the carriage and its brass fob, built at x = 0 and slid along the rail in the page
function carriageSvg() {
  const out = [];
  out.push(S(k.slabOf({ x: -CAR.w / 2, y: RAIL.y - CAR.d / 2, w: CAR.w, d: CAR.d, r: 0.6 }, CAR.z0, CAR.z1 - CAR.z0, P, 4, 0.4), { tone: "mid" }));
  const yf = RAIL.y + CAR.d / 2;
  out.push(L(ringXZ(-3.4, RAIL.z, 0.9, yf) + ringXZ(3.4, RAIL.z, 0.9, yf), { tone: "lo" }));
  out.push(Dt([at([-3.4, yf, RAIL.z]), at([3.4, yf, RAIL.z])], { size: 0.35 }));
  out.push(S(k.slabOf({ x: -1, y: RAIL.y - 1, w: 2, d: 2, r: 0.5 }, CAR.z1, 1.4, P, 2), { tone: "lo" }));
  // the link and the fob: a brass tag with a point that names the hook below it
  out.push(k.wireSvg(at([0, FOB.y + FOB.t / 2, CAR.z0]), at([0, FOB.y + FOB.t / 2, FOB.z1 - 1.2]), { tone: "mid", size: 0.6 }));
  const fob = [[-FOB.w / 2, FOB.z0 + 2.4], [0, FOB.z0], [FOB.w / 2, FOB.z0 + 2.4], [FOB.w / 2, FOB.z1 - 1.2], [FOB.w / 2 - 1.2, FOB.z1], [-FOB.w / 2 + 1.2, FOB.z1], [-FOB.w / 2, FOB.z1 - 1.2]];
  const yff = FOB.y + FOB.t;
  const inner = L(ringXZ(0, FOB.z1 - 1.6, 0.7, yff), { tone: "lo" }) +
    frontText(0, yff, FOB.z0 + 4.2, "champion", 1.9, "hi", "middle") +
    L(k.pathOf([at([-FOB.w / 2, yff, FOB.z0 + 3.8]), at([0, yff, FOB.z0 + 1.4]), at([FOB.w / 2, yff, FOB.z0 + 3.8])]), { tone: "faint" });
  out.push(`<g data-fob>${upright(fob, FOB.y, yff, { tone: "hi", lit: true, inner })}</g>`);
  return out.join("");
}
function cabinetFront() {
  const out = [];
  const right = { x: CAB.x + CAB.w - WALL, y: CAB.y, w: WALL, d: CAB.d, r: 0.4 };
  out.push(S(k.slabOf(right, ZB, ZT - ZB, P, 2), { tone: "mid" }));
  // the connector where the rail's cable leaves, on the right wall
  out.push(S(k.slabOf({ x: right.x + WALL, y: RAIL.y - 3, w: 1.6, d: 6, r: 0.3 }, RAIL.z - 4, 6, P, 1), { tone: "mid" }));
  const top = { x: CAB.x - 1.4, y: CAB.y - 0.6, w: CAB.w + 2.8, d: CAB.d + 2, r: 1 };
  out.push(S(k.slabOf(top, ZT, CAB_H - ZT, P, 2, 0.5), { tone: "mid", inner: wallSeam(top, ZT + 1.2) }));
  out.push(screws(k.corners(top, 2.4), CAB_H, 0.4));
  out.push(frontText(CAB.x + CAB.w / 2, top.y + top.d, ZT + 2.2, "MODEL REGISTRY · demand", 1.9, "mid", "middle"));
  // the cabinet's lock on the right wall's front edge
  out.push(S(k.slabOf({ x: right.x + 0.4, y: FRONT, w: 2.2, d: 0.6, r: 0.2 }, 44, 8, P, 1), { tone: "lo" }));
  return out.join("");
}
// the door: hinged at the left front edge, swung open toward the viewer
const D_ANG = (DOOR.angle * Math.PI) / 180;
const dir = [Math.cos(D_ANG), Math.sin(D_ANG)], nrm = [Math.sin(D_ANG), -Math.cos(D_ANG)]; // along the door; its inside face's normal
const HINGE = [CAB.x - 0.4, FRONT];
const onDoor = (s, t) => [HINGE[0] + dir[0] * s + nrm[0] * t, HINGE[1] + dir[1] * s + nrm[1] * t];
const doorRing = (s0, s1, t0, t1) => [onDoor(s0, t0), onDoor(s1, t0), onDoor(s1, t1), onDoor(s0, t1)];
function doorSvg() {
  const out = [];
  out.push(S(k.extrude(doorRing(1.4, DOOR.len, -DOOR.t, 0), DOOR.z0, DOOR.z1 - DOOR.z0, P, { convex: true, bevel: 0.4 }), { tone: "mid" }));
  // a raised frame on the inside face, and a key index card in it with its ruled rows
  const z0 = DOOR.z0 + 6, z1 = DOOR.z1 - 6, s0 = 8, s1 = DOOR.len - 8;
  const pt = (s, t, z) => at([...onDoor(s, t), z]);
  out.push(L(k.pathOf([pt(s0, 0, z0), pt(s1, 0, z0), pt(s1, 0, z1), pt(s0, 0, z1)], true), { tone: "faint" }));
  out.push(S(k.extrude(doorRing(30, 88, 0, 0.4), 30, 40, P, { convex: true }), { tone: "lo", crease: "none" }));
  const rows = [];
  for (let z = 64; z > 32; z -= 4) rows.push(k.pathOf([pt(33, 0.4, z), pt(85, 0.4, z)]));
  out.push(L(rows.join(""), { tone: "faint", free: true }));
  out.push(Dt([pt(31.5, 0.4, 68.5), pt(86.5, 0.4, 68.5), pt(31.5, 0.4, 31.5), pt(86.5, 0.4, 31.5)], { size: 0.32 }));
  // the latch block on the free edge
  out.push(S(k.extrude(doorRing(DOOR.len - 5, DOOR.len - 1, 0, 1.6), 44, 8, P, { convex: true }), { tone: "lo" }));
  // two hinge knuckles
  for (const z of [12, 76]) out.push(S(k.cylinder(HINGE[0] - 0.6, HINGE[1] + 0.2, 1.5, z, 8, P, 18), { tone: "mid" }));
  return out.join("");
}

// ---------- the serving box ----------
function servingBox() {
  const out = [];
  const base = k.insetPlan(SRV, -2);
  out.push(S(k.slabOf(base, 0, 2, P, 4, 0.4), { tone: "lo" }));
  out.push(S(k.slabOf(SRV, 2, SRV_H - 2, P, 4, 0.8), { tone: "mid", inner: wallSeam(SRV, 6) }));
  const z = SRV_H;
  // vents on the front: closed slots
  for (let i = 0; i < 5; i++) {
    const x = SRV.x + 6 + i * 3.2;
    out.push(S(k.slabOf({ x, y: SRV.y + SRV.d, w: 1.4, d: 0.4, r: 0.2 }, 9, 8, P, 1), { tone: "lo", crease: "none" }));
  }
  out.push(frontText(SRV.x + SRV.w - 4, SRV.y + SRV.d, 13.6, "SERVING", 2.2, "mid", "end"));
  out.push(frontText(SRV.x + SRV.w - 4, SRV.y + SRV.d, 16.6, "forecast API", 1.6, "lo", "end"));
  // the window: what demand@champion resolves to right now
  const win = { x: SRV.x + 5, y: SRV.y + 5, w: SRV.w - 10, d: 13, r: 0.8 };
  out.push(S(k.slabOf(k.insetPlan(win, -1.2), z, 0.5, P, 2), { tone: "mid", crease: "none" }));
  out.push(S(k.slabOf(win, z + 0.5, 0.3, P, 2), { tone: "lo", crease: "none" }));
  out.push(topText(win.x + 2, win.y + 3.2, z + 0.8, "demand@champion", 1.7, "lo"));
  out.push(topText(win.x + 2, win.y + 7.6, z + 0.8, "—", 3.2, "hi", "start", " data-srv"));
  out.push(topText(win.x + 2, win.y + 11.2, z + 0.8, "no champion yet", 1.6, "lo", "start", " data-srvnote"));
  // the code plate: the one line of code, deployed once
  const cp = { x: SRV.x + 5, y: SRV.y + 21, w: 24, d: 8, r: 0.6 };
  out.push(S(k.slabOf(cp, z, 0.5, P, 2), { tone: "mid", crease: "none" }));
  out.push(topText(cp.x + 1.6, cp.y + 3.2, z + 0.5, "load(demand@champion)", 1.45, "mid"));
  out.push(topText(cp.x + 1.6, cp.y + 6.2, z + 0.5, "CODE DEPLOYS: 1", 1.45, "lo"));
  out.push(screws([[cp.x + cp.w - 1.2, cp.y + 1.2], [cp.x + cp.w - 1.2, cp.y + cp.d - 1.2]], z + 0.5, 0.3));
  // the lamp that warns when the served model scores worse than the line
  const lx = SRV.x + SRV.w - 8, ly = SRV.y + 25;
  out.push(L(k.ring(lx, ly, 3, z, P, 20), { tone: "lo" }));
  out.push(`<g data-worse>${S(k.cylinder(lx, ly, 2.1, z, 1.1, P, 20), { tone: "mid" })}</g>`);
  out.push(topText(lx, ly + 5.4, z, "MAE > 13", 1.5, "lo", "middle"));
  out.push(screws(k.corners(SRV, 2.2), z, 0.4));
  // the cable gland on the top's back edge
  out.push(S(k.cylinder(SRV.x + 4, SRV.y + 2.6, 1.8, z, 2.2, P, 18), { tone: "mid" }));
  return out.join("");
}
const cable = () => k.wireSvg(at([X1 + WALL + 1.6, RAIL.y, RAIL.z - 1]), at([SRV.x + 4, SRV.y + 2.6, SRV_H + 2.2]), { via: [at([X1 + WALL + 12, RAIL.y, RAIL.z - 1])], tone: "lo", size: 1 });

// ---------- the panel ----------
function panel() {
  const out = [S(k.slabOf(PANEL, 0, PANEL_H, P, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(PANEL, 2, P, 4), { tone: "faint" }) })];
  const z = PANEL_H;
  out.push(frontText(PANEL.x + 4, PANEL.y + PANEL.d, 3.2, "MLFLOW MODEL REGISTRY · ONE RUN, STEP BY STEP", 1.9, "lo"));
  out.push(topText(STEP_X(1) - 3, ROW_Y - 5.4, z, "STEP", 1.8, "lo"));
  STEP_TAGS.slice(1).forEach((t, j) => {
    const i = j + 1, x = STEP_X(i);
    out.push(L(k.ring(x, ROW_Y, 2.5, z, P, 16), { tone: "faint" }));
    out.push(`<g data-step="${i}">${S(k.cylinder(x, ROW_Y, 1.7, z, 0.9, P, 16), { tone: "mid" })}</g>`);
    out.push(topText(x, ROW_Y + 5.6, z, t[0], 1.45, "lo", "middle"));
    out.push(topText(x, ROW_Y + 7.9, z, t[1], 1.45, "lo", "middle"));
  });
  out.push(L(k.lineOnTop([ACT_X.register - 9, PANEL.y], [ACT_X.register - 9, PANEL.y + PANEL.d], z, P), { tone: "faint" }));
  out.push(topText(ACT_X.register - 5, ROW_Y - 5.4, z, "ACTION", 1.8, "lo"));
  for (const [key, l1, l2] of [["register", "REGISTER", "new key"], ["promote", "PROMOTE", "newest"], ["rollback", "ROLL BACK", "previous"]]) {
    const x = ACT_X[key];
    out.push(L(k.ring(x, ROW_Y, 3, z, P, 20), { tone: "lo" }));
    out.push(`<g data-act="${key}">${S(k.cylinder(x, ROW_Y, 2.1, z, 1.1, P, 20), { tone: "mid" })}</g>`);
    out.push(topText(x, ROW_Y + 5.6, z, l1, 1.6, "lo", "middle"));
    out.push(topText(x, ROW_Y + 7.9, z, l2, 1.45, "lo", "middle"));
  }
  out.push(screws(k.corners(PANEL, 2.6), z, 0.4));
  return out.join("");
}

// ---------- assemble ----------
const part = (id, svg) => `<g data-part="${id}">${svg}</g>`;
const FIGURE_LABEL = `A key cabinet on a bench, its door open. Inside, four numbered hooks, v1 to v4, each hold a key, the model file of one registered version, with a tag of what was logged with it: the data version, the parameters and the MAE. A brass tag marked champion hangs from a carriage on a rail above the hooks and points at one of them. A cable runs from the rail to a serving box whose code plate reads load(demand@champion) and whose window shows the version it serves. On a panel in front, lamps step through one run of registering, promoting and rolling back.`;

const BODY = [
  plate(),
  part("cabinet", cabinetBack()),
  part("hooks", hookBar()),
  VERSIONS.map(versionSvg).join(""),
  part("champion", railSvg() + `<g data-car>${carriageSvg()}</g>`),
  part("cabinet", cabinetFront() + doorSvg()),
  part("serve", servingBox() + cable()),
  part("panel", panel()),
];
const svg = k.figureSvg({ width: W, height: H, label: FIGURE_LABEL, body: BODY });

// ---------- parts ----------
const PARTS = [
  { id: "hooks", act: 3, title: "Numbered hooks: registered versions", fact: "registered_model_name=\"demand\" · v1, v2, v3 …", text: "Each training run that logs its model with registered_model_name=\"demand\" becomes the next version of demand, on the next hook. Versions are never overwritten: v3 doesn't replace v2, it hangs beside it. The newest hook is just the latest experiment." },
  { id: "keys", act: 5, title: "Keys and tags: the model and what was logged", fact: "log_params · log_metric(\"mae\") · log_model", text: "The key is the model file, and each one is cut differently. Its tag is what MLflow logged with the run: the data version (from DVC), the parameters and the MAE on the test split. The tag lets you trace any version back to the exact batch that trained it, which is how you find that v3's bad MAE came from batch d4." },
  { id: "champion", act: 7, title: "The champion fob", fact: "alias champion → one version", text: "An alias is a name that points at one version. Promoting moves the brass fob to the newest key, and rolling back moves it back to the one before. Moving it changes no key and retrains nothing. Production is a decision, made by moving the alias, not by whichever run finished last." },
  { id: "serve", act: 6, title: "The serving box", fact: "load(demand@champion) · deployed once", text: "The app's code asks for demand@champion, not for a version number, so it never changes: it's deployed once. Whatever key holds the fob is what serves forecasts. That's why promoting v3 put a worse model in production with no code change, and why rolling back fixed it the same way." },
];

const unit = (vector) => { const o = at([0, 0, 0]); const p = at(vector); return [p[0] - o[0], p[1] - o[1]]; };
const DATA = {
  W, H, FRAMES, HX: VERSIONS.map((_, i) => HX(i)), PARK, VERSIONS: VERSIONS.map(({ v, data, mae, bad }) => ({ v, data, mae, bad: !!bad })),
  ex: unit([1, 0, 0]), ez: unit([0, 0, 1]),
  parts: Object.fromEntries(PARTS.map(({ id, act, fact }) => [id, { act, fact }])),
  callAt: {
    tag: VERSIONS.map((_, i) => at([HX(i) + TAG.w / 2 - 1, TAG.y + TAG.t, TAG.z1 - 4])),
    fob: at([0, FOB.y + FOB.t, FOB.z1 - 2]),
    srv: at([SRV.x + SRV.w - 5, SRV.y + 11, SRV_H + 0.8]),
    act: Object.fromEntries(Object.entries(ACT_X).map(([key, x]) => [key, at([x, ROW_Y, PANEL_H + 1.1])])),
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
const prev = btn("prev"), next = btn("next");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const q = (s) => stage.querySelector(s);
const all = (s, key) => Object.fromEntries([...stage.querySelectorAll(s)].map((e) => [e.dataset[key], e]));
const vers = all("[data-ver]", "ver"), tags = all("[data-tag]", "tag"), nums = all("[data-num]", "num");
const steps = all("[data-step]", "step"), acts = all("[data-act]", "act");
const car = q("[data-car]"), srv = q("[data-srv]"), srvNote = q("[data-srvnote]"), worse = q("[data-worse]");
const groups = [...stage.querySelectorAll("[data-part]")];
const setLit = (el, on) => { const s = el.querySelector(".iso-solid") || el; if (on) s.setAttribute("data-lit", ""); else s.removeAttribute("data-lit"); };
const setText = (el, t) => { if (el.textContent !== t) el.textContent = t; };
const setTone = (el, t) => { if (el.getAttribute("data-tone") !== t) el.setAttribute("data-tone", t); };
const setAttr = (el, a, v) => { if (v === null) { if (el.hasAttribute(a)) el.removeAttribute(a); } else if (el.getAttribute(a) !== v) el.setAttribute(a, v); };
const follow = (x, target, rate, dt) => { const nx = target + (x - target) * Math.exp(-rate * dt); return Math.abs(nx - target) < 0.02 ? target : nx; };
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
function announce(text) { if (liveText.textContent !== text) liveText.textContent = text; }

let ph = 0, selected = null;
const F = () => D.FRAMES[ph];
const last = () => D.FRAMES.length - 1;
const carGoal = (f) => (f.champ === null ? D.PARK : D.HX[f.champ]);
let carX = carGoal(F());
const hang = D.VERSIONS.map((_, i) => (i < F().reg ? 1 : 0));

// ---------- update ----------
function update(dt, calm) {
  let busy = false;
  const f = F();
  // keys: a new version drops onto its hook; stepping back lifts it off
  D.VERSIONS.forEach((v, i) => {
    const goal = i < f.reg ? 1 : 0;
    hang[i] = calm ? goal : follow(hang[i], goal, 4.5, dt);
    if (hang[i] !== goal) busy = true;
    const e = ease(hang[i]), lift = (1 - e) * 9;
    setAttr(vers[i], "transform", lift > 0.01 ? "translate(" + (D.ez[0] * lift).toFixed(2) + " " + (D.ez[1] * lift).toFixed(2) + ")" : null);
    setAttr(vers[i], "opacity", e < 0.999 ? e.toFixed(3) : null);
    setAttr(vers[i], "visibility", e < 0.005 ? "hidden" : null);
    setLit(tags[i], f.champ === i);
    setTone(nums[i], i < f.reg ? "hi" : "lo");
  });
  // the carriage glides to the hook the alias names
  const goal = carGoal(f);
  carX = calm ? goal : follow(carX, goal, 3.2, dt);
  if (carX !== goal) busy = true;
  setAttr(car, "transform", "translate(" + (D.ex[0] * carX).toFixed(2) + " " + (D.ex[1] * carX).toFixed(2) + ")");
  // the serving box reads the alias, once the carriage has arrived
  const arrived = Math.abs(carX - goal) < 0.6;
  const served = arrived ? f.champ : null;
  const sv = served === null ? null : D.VERSIONS[served];
  setText(srv, f.champ === null ? "—" : sv ? "→ " + sv.v + " · MAE " + sv.mae.toFixed(1) : "…");
  setText(srvNote, f.champ === null ? "no champion yet" : sv ? "data " + sv.data + " · same code" : "the alias is moving");
  setLit(worse, !!(sv && sv.bad));
  for (let i = 1; i <= last(); i++) setLit(steps[i], i === ph);
  for (const key of ["register", "promote", "rollback"]) setLit(acts[key], f.act === key);
  return busy;
}

// ---------- words ----------
function stepText(f) {
  if (ph === 0) return "an empty registry · press → to run";
  return "step " + ph + "/" + last() + " · " + f.note;
}
function readoutText() {
  if (selected) return D.parts[selected].fact;
  const f = F();
  return f.champ === null ? (f.reg ? f.reg + " version" + (f.reg > 1 ? "s" : "") + " · no champion" : "press → to run") : "champion → " + D.VERSIONS[f.champ].v + " · MAE " + D.VERSIONS[f.champ].mae.toFixed(1);
}
function labels() {
  const A = D.callAt, f = F(), narrow = stage.clientWidth < 520;
  const put = (id, at, [lx, ly], side, text, more) => co.put(id, { at, dx: lx - at[0], dy: ly - at[1], side, text, ...more });
  co.begin();
  if (ph > 0) {
    if (f.act === "register") put("note", A.tag[f.reg - 1], [14, 30], "right", narrow ? D.VERSIONS[f.reg - 1].v + " registered · MAE " + D.VERSIONS[f.reg - 1].mae.toFixed(1) : f.note, { strong: true });
    else {
      const fob = [A.fob[0] + D.ex[0] * carX, A.fob[1] + D.ex[1] * carX];
      put("note", fob, [14, 30], "right", narrow ? (f.act === "rollback" ? "rolled back to " : "champion → ") + D.VERSIONS[f.champ].v : f.note, { strong: true });
    }
    if (f.champ !== null && Math.abs(carX - carGoal(f)) < 0.6) {
      const sv = D.VERSIONS[f.champ];
      put("srv", A.srv, [632, 215], "left", "serving " + sv.v + " · MAE " + sv.mae.toFixed(1), { strong: !!sv.bad });
    }
  }
  co.end();
}
function place() { setText(readout, readoutText()); labels(); }

function controls() {
  prev.disabled = ph === 0;
  next.querySelector("span").textContent = ph === last() ? "Again" : ph === 0 ? "Run" : "Step";
  stage.setAttribute("aria-valuenow", String(ph));
  stage.setAttribute("aria-valuetext", stepText(F()));
}
function setStep(n, quiet) {
  ph = Math.max(0, Math.min(last(), n));
  controls();
  if (!quiet && !touring) announce(stepText(F()));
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
let touring = !still.matches, tourClock = 0, idleTimer = 0, visible = false, frame = 0, lastT = 0;
function settled() { const f = F(); return carX === carGoal(f) && hang.every((h, i) => h === (i < f.reg ? 1 : 0)); }
function tourTick(dt) {
  tourClock += dt;
  const hold = ph === 0 ? 1.6 : ph === last() ? 5.5 : 3.2;
  if (settled() && tourClock > hold) { tourClock = 0; setStep(ph === last() ? 0 : ph + 1, true); }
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
    touring = true; tourClock = 0; setStep(0, true); go();
  }, 12000);
}
const forward = () => { hold(); setStep(ph === last() ? 0 : ph + 1); };
const back = () => { hold(); setStep(ph - 1); };
const toEnd = () => { hold(); setStep(last()); };

new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) go(); }, { rootMargin: "120px 0px" }).observe(stage);
const partAt = (t) => t.closest && t.closest("[data-part]");
stage.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; const g = partAt(e.target); select(g ? g.dataset.part : null); place(); });
stage.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { select(null); place(); } });
stage.addEventListener("click", (e) => { hold(); const g = partAt(e.target); if (!g) { select(null); return place(); } if (e.pointerType !== "mouse") select(selected === g.dataset.part ? null : g.dataset.part); place(); });
stage.addEventListener("keydown", (e) => {
  const keys = { ArrowRight: forward, ArrowDown: forward, " ": forward, Enter: forward, ArrowLeft: back, ArrowUp: back, Home: () => { hold(); setStep(0); }, End: toEnd, Escape: () => { hold(); select(null); place(); } };
  if (!keys[e.key] || e.metaKey || e.ctrlKey || e.altKey) return;
  e.preventDefault(); keys[e.key]();
});
prev.addEventListener("click", back);
next.addEventListener("click", forward);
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
controls();
if (still.matches) { ph = 7; controls(); }
carX = carGoal(F());
D.VERSIONS.forEach((_, i) => { hang[i] = i < F().reg ? 1 : 0; });
update(0, true);
place();
`;

const plateBody = k.plateHtml({
  fig: "Fig 24",
  title: "Model registry · the champion alias",
  hint: "← → step · L labels · F expand",
  readout: "press → to run",
  keys: [
    { mark: "lit", label: "Lit: the champion fob, the tag of the version it names, and the step running" },
    { mark: "raised", label: "One key per registered version, never changed; only the fob moves" },
  ],
  caption: `The run is AI 430 Module 1's registry scenario, from its simulator: normal weeks, then a batch whose temp_c column was renamed, trained with validation off and promoted, then rolled back. MAE, data versions and parameters (n_estimators=200, seed=42) are the simulator's, which is a simplified model of the pipeline, so treat the numbers as illustrative. The serving box stands for the app, which loads demand@champion (MLflow's name for a model's alias) rather than a version number. The MAE > 13 lamp uses the line the simulator marks a run bad at.`,
  body: `<div class="iso-stage" tabindex="0" role="slider" aria-label="Model registry key cabinet. Arrow keys step through registering, promoting and rolling back; End jumps to the last step; hover or tap a part to read about it." aria-valuemin="0" aria-valuemax="${FRAMES.length - 1}" aria-valuenow="0" aria-valuetext="ready">${svg}${calloutLayer(W, H)}</div>
<div class="pc-controls"><button type="button" class="pc-btn" data-prev aria-label="Back one step" disabled>←</button><button type="button" class="pc-btn pc-next" data-next><span>Run</span> →</button><button type="button" class="pc-btn" data-end aria-keyshortcuts="End">Run to end</button><span class="pc-right"></span>${LABELS_BUTTON}${EXPAND_BUTTON}<span class="pc-live" aria-live="polite" data-live></span></div>`,
});

const html = embedHtml({
  slug: "model-registry",
  plate: plateBody,
  parts: partsHtml(PARTS, { tip: "Point at a part, or focus it, to find it in the figure. Click or press Enter to step the run to where it matters." }),
  css: CALLOUT_CSS,
  task: "Step to v3's promotion and watch the serving box: what changed in its code? Then step once more. Which key did the rollback retrain?",
  live,
});
page("model-registry", html, {
  title: "Anatomy of a model registry",
  lede: "A key cabinet with one key per registered model version, each tagged with what was logged, and a brass champion fob that the serving code reads: promote and roll back by moving the fob, never the code.",
  credit: `From AI 430 Module 1, Pipelines, DataOps &amp; Experiment Tracking (City University of Seattle, CC BY 4.0). The run is the module simulator's registry scenario.`,
});
