// Anatomy of git: writes git/index.html (light) and thumb.svg, or dark.html with --dark (not
// committed).
//
// A rail yard. Each commit is a gondola car carrying a snapshot of every file (three crates), and
// a drawbar couples it back to its parent: the parent pointer. Branches are signs clipped to a car;
// they slide from car to car, and a car is never moved. HEAD is the one lit lantern, hung on the
// sign of the branch you are on (or standing on a car by itself when HEAD is detached). In front,
// the working directory is a bench of crates and the staging area (the index) a loading platform.
// Behind a gap, the network, stands a second yard: origin on GitHub. Push copies cars across;
// fetch copies them back. A status board shows what `git status` would say.
//
// Every car, sign, crate and line of terminal output comes from model.mjs: a scripted toy repo
// with fake short hashes.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { k, ROOT, EXPAND_BUTTON, embedHtml, partsHtml, page } from "../tools/embed.mjs";
import { FILES, LETTER, PLACE, ALL } from "./model.mjs";
import { calloutLayer, CALLOUT_CSS, CALLOUT_JS, LABELS_BUTTON } from "../tools/callouts.mjs";

// ---------- world ----------
const W = 640, H = 390;
let THUMB = false; // the thumbnail leaves hidden parts out
const PITCH = 27, X0 = -62;
const X = (col) => X0 + col * PITCH;
const ORIGIN_DY = -70;
const LINE_Y = { main: 0, side: 20, pr: -20 };
const yOf = (yard, line) => (yard === "o" ? ORIGIN_DY : 0) + LINE_Y[line];
const carAt = (yard, id) => [X(PLACE[id][0]), yOf(yard, PLACE[id][1])];
const LOCAL = { x: -92, y: -16, w: 192, d: 92, r: 8 };
const ORIGIN = { x: -92, y: -106, w: 192, d: 64, r: 8 };
const PLATE_H = 8, FOOT_H = 5;
const GAUGE = 3, RAIL_TOP = 1.3;
const CAR = { l: 17, w: 8, wall: 9.2 };
const box = (cx, cy, w, d, r = 0.6) => ({ x: cx - w / 2, y: cy - d / 2, w, d, r });

// signs: pole offset along the car, board bottom above the wall top, the board's width
const SIGN = {
  "l:search": { dx: -8, zb: 16, w: 14.5, tone: "hi" },
  "l:main": { dx: -5, zb: 9.5, w: 11, tone: "hi" },
  "l:origin/main": { dx: -2, zb: 3, w: 20, tone: "mid" },
  "o:main": { dx: -5, zb: 3, w: 11, tone: "hi" },
  "o:typo": { dx: -5, zb: 3, w: 11, tone: "hi" },
};
const BOARD_H = 4.6;
const DETACHED = { dx: 5, z: CAR.wall + 7 };

// stations, front of the local plate
const BENCH = { x: -88, y: 40, w: 44, d: 16, r: 1 }, BENCH_Z = 7;
const DOCK = { x: -38, y: 40, w: 44, d: 16, r: 1 }, DOCK_Z = 4;
const SLOT = (base, i) => ({ x: base.x + 2 + i * 13.6, y: base.y + 4, w: 11.6, d: 8, r: 0.5 });
const CRATE_H = 7;
const HUT = { x: 44, y: 38, w: 46, d: 16, r: 0.8 }, HUT_Z = [2.4, 21];
const LEVERS = ["add", "commit", "switch", "merge", "push", "fetch"];
const LEVER_X = (i) => 49 + i * 7.2, LEVER_Y = 62;

const P = k.fitProjection(
  [...k.boxCorners(LOCAL, -PLATE_H - FOOT_H, 0), ...k.boxCorners(ORIGIN, -PLATE_H - FOOT_H, 0), [X(0) - 8, 0, 34]],
  W, H, { pad: 12, azimuth: 46 },
);
const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const Dt = (points, style) => k.dotsSvg(points, style);
const depth = (x, y, z = 0) => k.depthOf([x, y, z], P);
const byDepth = (points) => [...points].sort((a, b) => depth(...a) - depth(...b));
const screws = (list, z, size = 0.45) => Dt(list.map(([x, y]) => at([x, y, z])), { size });
const topText = (x, y, z, text, size, tone = "mid", anchor = "start", extra = "", along = "x") => k.faceTextSvg(k.topMatrix([x, y], z, P, along), text, { size, tone, anchor }).replace("<text", `<text${extra}`);
const sideText = (x, y, z, text, size, tone = "mid", anchor = "start", face = "left", extra = "") => k.faceTextSvg(k.sideMatrix([x, y], z, P, face), text, { size, tone, anchor }).replace("<text", `<text${extra}`);
const faceRect = (x0, x1, y, z0, z1) => k.pathOf([at([x0, y, z0]), at([x1, y, z0]), at([x1, y, z1]), at([x0, y, z1])], true);
const vline = (x, y, z0, z1) => k.pathOf([at([x, y, z0]), at([x, y, z1])]);
const unit = (v) => { const o = at([0, 0, 0]), p = at(v); return [p[0] - o[0], p[1] - o[1]]; };
const EX = unit([1, 0, 0]), EY = unit([0, 1, 0]), EZ = unit([0, 0, 1]);
const shift = (dx, dy, dz) => [EX[0] * dx + EY[0] * dy + EZ[0] * dz, EX[1] * dx + EY[1] * dy + EZ[1] * dz];
const tr = ([x, y]) => (Math.abs(x) < 0.005 && Math.abs(y) < 0.005 ? "" : ` transform="translate(${x.toFixed(2)} ${y.toFixed(2)})"`);

// a rotated rectangle with clipped corners, for rails, sleepers and drawbars off the axes
function rotRing(cx, cy, a, len, wid, ch) {
  const c = Math.cos(a), s = Math.sin(a), l = len / 2, w = wid / 2;
  if (!ch) return [[l, w], [l, -w], [-l, -w], [-l, w]].map(([p, q]) => [cx + p * c - q * s, cy + p * s + q * c]);
  return [[l - ch, w], [l, w - ch], [l, -w + ch], [l - ch, -w], [-l + ch, -w], [-l, -w + ch], [-l, w - ch], [-l + ch, w]].map(([p, q]) => [cx + p * c - q * s, cy + p * s + q * c]);
}
const prism = (ring, z, h, tone, inner = "") => S(k.extrude(ring, z, h, P, { convex: true }), { tone, inner });

// ---------- plates ----------
function plate(pl, front, right) {
  const out = [`<path class="iso-halo" d="${k.haloOf(pl, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
  for (const [x, y] of byDepth(k.corners(pl, 16))) {
    out.push(S(k.cylinder(x, y, 6.5, -PLATE_H - FOOT_H, 1.4, P, 28), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 5, -PLATE_H - FOOT_H + 1.4, FOOT_H - 1.4, P, 28), { tone: "mid" }));
  }
  const fy = pl.y + pl.d, rx = pl.x + pl.w;
  const inner = L(k.sideSeam(pl, -PLATE_H + 2.6, P, 8), { tone: "faint" }) +
    sideText(pl.x + 14, fy, -5.6, front, 3, "mid") + sideText(rx, fy - 14, -5.6, right, 2.6, "lo", "end", "right");
  out.push(S(k.slabOf(pl, -PLATE_H, PLATE_H, P, 8, 1.2), { tone: "mid", inner }));
  out.push(L(k.planOutline(k.insetPlan(pl, 4), 0, P), { tone: "faint" }));
  const cs = k.corners(pl, 9);
  out.push(L(cs.map(([x, y]) => k.ring(x, y, 2, 0, P, 16)).join(""), { tone: "lo" }));
  out.push(Dt(cs.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
  return out.join("");
}

// ---------- track ----------
// a straight run of track between two floor points: sleepers every 6, two rails
function trackPieces(a, b) {
  const [ax, ay] = a, [bx, by] = b, len = Math.hypot(bx - ax, by - ay), ang = Math.atan2(by - ay, bx - ax);
  const ux = (bx - ax) / len, uy = (by - ay) / len, nx = -uy, ny = ux;
  const sleepers = [];
  for (let s = 3; s <= len - 2; s += 7) sleepers.push(rotRing(ax + ux * s, ay + uy * s, ang, 2.2, 11, 0));
  const rails = [-GAUGE, GAUGE].map((o) => rotRing((ax + bx) / 2 + nx * o, (ay + by) / 2 + ny * o, ang, len, 1.1, 0));
  return { sleepers, rails };
}
function track(runs) {
  const pieces = runs.map(([a, b]) => trackPieces(a, b));
  const sl = pieces.flatMap((p) => p.sleepers).sort((p, q) => depth(...p[0]) - depth(...q[0]));
  const rl = pieces.flatMap((p) => p.rails).sort((p, q) => depth(...p[0]) + depth(...p[2]) - depth(...q[0]) - depth(...q[2]));
  return sl.map((r) => prism(r, 0, 0.5, "lo")).join("") + rl.map((r) => prism(r, 0.5, RAIL_TOP - 0.5, "mid")).join("");
}
function bufferStop(x, y, dir) {
  // an end stop: a block across the track, two sprung pads facing the cars
  const plan = box(x, y, 3, 12);
  const pads = byDepth([[x - dir * 2, y - GAUGE], [x - dir * 2, y + GAUGE]]).map(([px, py]) => S(k.cylinder(px, py, 1, 2.2, 2, P, 12), { tone: "hi" })).join("");
  const block = S(k.slabOf(plan, 0, 5, P, 2, 0.4), { tone: "mid" }) + screws([[plan.x + 1.5, plan.y + 1.5], [plan.x + 1.5, plan.y + plan.d - 1.5]], 5, 0.4);
  return dir > 0 ? pads + block : block + pads;
}
const yardRuns = (dy, pr) => {
  const runs = [
    [[X(0) - 20, dy], [X(5) + 18, dy]],
    [[X(2), dy], [X(3) - 10, dy + 20]], [[X(3) - 10, dy + 20], [X(3) + 10, dy + 20]], [[X(3) + 10, dy + 20], [X(4), dy]],
  ];
  if (pr) runs.push([[X(1), dy], [X(2) - 10, dy - 20]], [[X(2) - 10, dy - 20], [X(3) + 14, dy - 20]]);
  return runs;
};

// ---------- cars ----------
function bogie(bx, cy) {
  const plan = box(bx, cy, 6.4, 7, 0.5), fy = cy + 3.5;
  const rings = [-1.8, 1.8].map((o) => k.sideRing([bx + o, fy, 2.45], 1.05, "y", P, 16)).join("");
  const inner = L(rings, { tone: "mid" }) + Dt([-1.8, 1.8].map((o) => at([bx + o, fy, 2.45])), { size: 0.4 });
  return S(k.slabOf(plan, RAIL_TOP + 0.05, 2.2, P, 2, 0.3), { tone: "lo", inner });
}
function carSvg(yard, id, files, changed) {
  const [cx, cy] = carAt(yard, id), half = CAR.l / 2, out = [];
  out.push(S(k.slabOf(box(cx - half - 0.7, cy, 1.6, 2.2, 0.3), 3.7, 1, P, 1), { tone: "lo" }));
  out.push(bogie(cx - 5.2, cy), bogie(cx + 5.2, cy));
  out.push(S(k.slabOf(box(cx, cy, CAR.l, CAR.w - 0.6, 0.4), 3.6, 1.1, P, 2, 0.3), { tone: "mid" }));
  const z0 = 4.7, z1 = CAR.wall;
  out.push(S(k.slabOf({ x: cx - half, y: cy - CAR.w / 2, w: CAR.l, d: 0.8, r: 0.15 }, z0, z1 - z0, P, 1), { tone: "hi" }));
  out.push(S(k.slabOf({ x: cx - half, y: cy - CAR.w / 2 + 0.8, w: 0.8, d: CAR.w - 1.6, r: 0.1 }, z0, z1 - z0, P, 1), { tone: "hi" }));
  // the snapshot: one crate per file in the commit, the ones this commit changed raised
  FILES.forEach((f, i) => {
    if (!files.includes(f)) return;
    const up = changed.includes(f) ? 1.2 : 0, top = z1 + 0.6 + up;
    out.push(`<g data-crate="${LETTER[f]}"${changed.includes(f) ? " data-changed" : ""}>` + S(k.slabOf(box(cx - 5 + i * 5, cy, 4, 4.6, 0.3), z0, top - z0, P, 2, 0.2), { tone: changed.includes(f) ? "hi" : "mid", inner: topText(cx - 5 + i * 5, cy + 0.9, top, LETTER[f], 2.4, changed.includes(f) ? "hi" : "lo", "middle") }) + "</g>");
  });
  const ex = cx + half - 0.8, fy = cy + CAR.w / 2;
  const ladder = L(vline(ex + 0.8, cy - 1.4, z0, z1) + vline(ex + 0.8, cy + 1.4, z0, z1) + [5.8, 7.1, 8.4].map((z) => k.pathOf([at([ex + 0.8, cy - 1.4, z]), at([ex + 0.8, cy + 1.4, z])])).join(""), { tone: "lo" });
  out.push(S(k.slabOf({ x: ex, y: cy - CAR.w / 2 + 0.8, w: 0.8, d: CAR.w - 1.6, r: 0.1 }, z0, z1 - z0, P, 1), { tone: "hi", inner: ladder }));
  const side = L(vline(cx + 5.2, fy, z0, z1), { tone: "faint" }) + sideText(cx - half + 1.4, fy, z0 + 1.6, "", 2.6, "mid", "start", "left", " data-hash");
  out.push(S(k.slabOf({ x: cx - half, y: fy - 0.8, w: CAR.l, d: 0.8, r: 0.15 }, z0, z1 - z0, P, 1), { tone: "hi", inner: side }));
  out.push(Dt([at([cx - half + 0.6, fy, z1 - 0.6]), at([cx + half - 0.6, fy, z1 - 0.6]), at([cx + 5.2 - 1.2, fy, z1 - 0.6]), at([cx + 5.2 + 1.2, fy, z1 - 0.6])], { size: 0.35 }));
  out.push(S(k.slabOf(box(cx + half + 0.7, cy, 1.6, 2.2, 0.3), 3.7, 1, P, 1), { tone: "lo" }));
  return out.join("");
}
// the drawbar from a car's rear coupler to its parent's front coupler: the parent pointer
function rodSvg(yard, child, parent) {
  const [cx, cy] = carAt(yard, child), [px, py] = carAt(yard, parent);
  const a = [cx - CAR.l / 2 - 1.2, cy], b = [px + CAR.l / 2 + 1.2, py];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
  return prism(rotRing((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, ang, len, 0.9, 0.2), 3.85, 0.5, "mid") + Dt([at([...a, 4.35]), at([...b, 4.35])], { size: 0.45, tone: "hi" });
}

// ---------- signs and HEAD ----------
// built on a car at the world origin and moved by a translate; the board faces the viewer
function signSvg(key, text) {
  const s = SIGN[key], zb = CAR.wall + s.zb, top = zb + BOARD_H + 0.6, py = 3.3;
  const out = [S(k.cylinder(s.dx, py, 0.8, CAR.wall, 0.6, P, 14), { tone: "lo" })];
  out.push(S(k.cylinder(s.dx, py, 0.42, CAR.wall + 0.6, top - CAR.wall - 0.6, P, 12), { tone: "mid" }));
  out.push(S(k.cylinder(s.dx, py, 0.7, top, 0.5, P, 12), { tone: "mid" }));
  const plan = { x: s.dx + 0.42, y: py - 0.5, w: s.w, d: 1, r: 0.2 };
  const face = L(faceRect(plan.x + 0.8, plan.x + s.w - 0.8, py + 0.5, zb + 0.7, zb + BOARD_H - 0.7), { tone: "faint" }) + sideText(plan.x + 1.8, py + 0.5, zb + 1.5, text, 2.7, s.tone === "hi" ? "hi" : "mid");
  out.push(S(k.slabOf(plan, zb, BOARD_H, P, 1, 0.2), { tone: s.tone, inner: face }));
  out.push(Dt([at([s.dx + 0.42, py + 0.5, zb + 0.9]), at([s.dx + 0.42, py + 0.5, zb + BOARD_H - 0.9])], { size: 0.4 }));
  return out.join("");
}
// where the HEAD lantern hangs when HEAD names a branch: off the board's free end
const lanternOn = (key) => { const s = SIGN[key]; return [s.dx + 0.42 + s.w + 2, 3.3, CAR.wall + s.zb]; };
function lanternSvg() {
  // drawn at the world origin: a bracket, a lit lens between two caps, a tag above it
  const out = [];
  out.push(`<g data-post>${S(k.cylinder(0, 0, 0.8, -7, 0.6, P, 14), { tone: "lo" })}${S(k.cylinder(0, 0, 0.42, -6.4, 6.4, P, 12), { tone: "mid" })}</g>`);
  out.push(`<g data-bracket>${S(k.slabOf({ x: -2.6, y: -0.4, w: 2.6, d: 0.8, r: 0.1 }, 1.6, 0.7, P, 1), { tone: "mid" })}</g>`);
  out.push(S(k.cylinder(0, 0, 1.5, 0, 0.6, P, 18), { tone: "mid" }));
  out.push(S(k.cylinder(0, 0, 1.15, 0.6, 2.6, P, 18), { tone: "hi", lit: true }));
  out.push(S(k.cylinder(0, 0, 1.5, 3.2, 0.6, P, 18), { tone: "mid" }));
  out.push(S(k.cylinder(0, 0, 0.5, 3.8, 0.7, P, 10), { tone: "mid" }));
  const tag = { x: -1.8, y: -0.4, w: 9, d: 0.8, r: 0.15 };
  out.push(S(k.slabOf(tag, 4.5, 3.4, P, 1, 0.15), { tone: "hi", inner: sideText(tag.x + 1.2, 0.4, 5.4, "HEAD", 2.3, "hi") }));
  return out.join("");
}

// ---------- stations ----------
function crateSvg(plan, z, i, where) {
  const fy = plan.y + plan.d, top = z + CRATE_H;
  const slats = L([z + 2.4, z + 4.8].map((zz) => k.sideSeam(plan, zz, P, 2)).join(""), { tone: "faint" });
  const inner = slats + sideText(plan.x + 1.2, fy, z + 3, FILES[i], 1.9, "mid", "start", "left") + sideText(plan.x + 1.2, fy, z + 0.6, "", 2.2, "hi", "start", "left", " data-ver");
  return S(k.slabOf(plan, z, CRATE_H, P, 2, 0.3), { tone: "hi", inner }) +
    topText(plan.x + plan.w / 2, plan.y + plan.d / 2 + 1.4, top, "", 3.4, "hi", "middle", " data-mark") +
    Dt([at([plan.x + 0.6, fy, top - 0.6]), at([plan.x + plan.w - 0.6, fy, top - 0.6])], { size: 0.35 });
}
function bench() {
  const b = BENCH, top = BENCH_Z, out = [];
  // four legs on feet, a stretcher, then the top with a front apron and a drawer
  for (const [x, y] of byDepth(k.corners(b, 2.4))) {
    out.push(S(k.slabOf(box(x, y, 2.6, 2.6, 0.3), 0, 0.6, P, 2), { tone: "lo" }));
    out.push(S(k.slabOf(box(x, y, 1.8, 1.8, 0.2), 0.6, top - 1.8, P, 1), { tone: "mid" }));
  }
  out.push(S(k.slabOf({ x: b.x + 2.4, y: b.y + b.d - 3.2, w: b.w - 4.8, d: 1, r: 0.2 }, 1.6, 1, P, 1), { tone: "lo" }));
  const fy = b.y + b.d;
  const apron = L(faceRect(b.x + 16, b.x + 28, fy, top - 1.6, top - 0.3), { tone: "lo" }) + Dt([at([b.x + 22, fy, top - 0.95])], { size: 0.45 });
  out.push(S(k.slabOf(b, top - 1.8, 1.8, P, 4, 0.4), { tone: "mid", inner: apron }));
  out.push(L([0, 1, 2].map((i) => k.planOutline(k.insetPlan(SLOT(b, i), -0.6), top, P, 2)).join(""), { tone: "faint" }));
  out.push(screws(k.corners(b, 1.2), top, 0.4));
  return out.join("");
}
function dock() {
  const d = DOCK, top = DOCK_Z, fy = d.y + d.d, out = [];
  // a loading platform: a plinth, a deck with a painted edge, two steps and a bollard
  const stripes = L([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((j) => k.pathOf([at([d.x + 3 + j * 4.2, fy, top - 1.6]), at([d.x + 5 + j * 4.2, fy, top])])).join(""), { tone: "lo" });
  out.push(S(k.slabOf(d, 0, top, P, 4, 0.4), { tone: "mid", inner: L(k.sideSeam(d, top - 1.6, P, 4), { tone: "faint" }) + stripes }));
  for (const [j, h] of [[0, 2.7], [1, 1.35]]) out.push(S(k.slabOf({ x: d.x + d.w, y: d.y + 4, w: 2.4 + j * 2.4, d: 8, r: 0.2 }, 0, h, P, 1), { tone: "lo" }));
  out.push(L([0, 1, 2].map((i) => k.planOutline(k.insetPlan(SLOT(d, i), -0.6), top, P, 2)).join(""), { tone: "faint" }));
  out.push(screws(k.corners(d, 1.4), top, 0.4));
  return out.join("");
}
function hut() {
  const h = HUT, [z0, z1] = HUT_Z, fy = h.y + h.d, out = [];
  out.push(S(k.slabOf(k.insetPlan(h, -1), 0, z0, P, 3, 0.3), { tone: "lo" }));
  // the window shows what `git status` would say: three lines
  const win = L(faceRect(h.x + 3, h.x + h.w - 3, fy, 6, 19), { tone: "lo" }) +
    [16, 12.4, 8.8].map((z, n) => sideText(h.x + 4.6, fy, z, "", 2.4, n === 2 ? "mid" : "hi", "start", "left", ` data-status="${n}"`)).join("");
  out.push(S(k.slabOf(h, z0, z1 - z0, P, 3, 0.5), { tone: "mid", inner: win + L(k.sideSeam(h, z0 + 2, P, 3), { tone: "faint" }) }));
  // roof with an overhang and a ridge cap, and a name plate on the right end
  const roof = k.insetPlan(h, -1.6);
  out.push(S(k.slabOf(roof, z1, 1.4, P, 3, 0.4), { tone: "mid" }));
  out.push(S(k.slabOf({ x: roof.x + 2, y: h.y + h.d / 2 - 1.2, w: roof.w - 4, d: 2.4, r: 0.4 }, z1 + 1.4, 1, P, 2), { tone: "lo" }));
  out.push(topText(roof.x + 4, roof.y + roof.d - 3, z1 + 1.4, "STATUS · git status", 2.3, "lo"));
  out.push(sideText(h.x + h.w, fy - 3, 14, "the board", 2, "lo", "end", "right"));
  return out.join("");
}
function leverFrame() {
  const out = [], f = { x: LEVER_X(0) - 4, y: LEVER_Y - 2.6, w: LEVER_X(5) - LEVER_X(0) + 8, d: 5.2, r: 0.6 };
  out.push(S(k.slabOf(f, 0, 2, P, 3, 0.3), { tone: "mid", inner: L(k.planOutline({ x: f.x + 2, y: LEVER_Y - 0.8, w: f.w - 4, d: 1.6, r: 0.6 }, 2, P, 3), { tone: "lo" }) }));
  LEVERS.forEach((name, i) => out.push(topText(LEVER_X(i) + 0.8, LEVER_Y + 3.4, 0, name, 2.2, "mid", "start", "", "y")));
  return out.join("");
}
const leverSvg = (i) => S(k.slabOf(box(LEVER_X(i), LEVER_Y, 1.2, 1.2, 0.2), 1, 8, P, 1), { tone: "hi" }) + S(k.slabOf(box(LEVER_X(i), LEVER_Y, 2, 1.8, 0.5), 9, 1.4, P, 2, 0.2), { tone: "hi" });
function network() {
  // the network: a cable duct bridging the gap, a junction box on each yard
  const out = [];
  const duct = { x: -84, y: ORIGIN.y + ORIGIN.d - 6, w: 7, d: LOCAL.y - ORIGIN.y - ORIGIN.d + 12, r: 0.6 };
  for (const y of [ORIGIN.y + ORIGIN.d - 8, LOCAL.y + 2]) out.push(S(k.slabOf(box(-80.5, y + 2, 10, 8, 0.6), 0, 4, P, 2, 0.3), { tone: "mid" }) + screws([[-84, y + 0.6], [-77, y + 3.4]], 4, 0.4));
  const seams = L([duct.y + 10, duct.y + duct.d - 10].map((y) => k.pathOf([at([duct.x, y, 6]), at([duct.x + duct.w, y, 6])])).join(""), { tone: "faint" });
  out.push(S(k.slabOf(duct, 4, 2, P, 2, 0.3), { tone: "mid", inner: seams + topText(duct.x + 2.2, duct.y + duct.d / 2 + 6, 6, "network · HTTPS", 2, "lo", "start", "", "y") }));
  return out.join("");
}

// ---------- scenario data ----------
const KEYS = Object.keys(ALL);
const ids = (yard) => [...new Set(KEYS.flatMap((key) => ALL[key].steps.flatMap((s) => (yard === "l" ? s.local : s.origin))))];
const CARS = { o: ids("o"), l: ids("l") };
// what each car carries must not depend on the scenario, since it is drawn once
const carInfo = {};
for (const key of KEYS) for (const [id, info] of Object.entries(ALL[key].info)) {
  const sig = info.files.join() + "|" + info.changed.join();
  if (carInfo[id] && carInfo[id].sig !== sig) throw new Error(`car ${id} carries different files in ${key}`);
  carInfo[id] = { sig, files: info.files, changed: info.changed };
}
const RODS = {};
for (const yard of ["o", "l"]) {
  const set = new Set();
  for (const key of KEYS) for (const id of CARS[yard]) for (const p of ALL[key].parents[id] || []) set.add(`${id}>${p}`);
  RODS[yard] = [...set];
}

// ---------- the pose drawn into the static svg (no script, thumbnail) ----------
function pose(key, n) {
  const st = ALL[key].steps[n], info = ALL[key].info;
  const vis = (yard, id) => (yard === "l" ? st.local : st.origin).includes(id) ? (st.dim.includes(id) && yard === "o" ? 0.35 : 1) : 0;
  const signAt = { "l:main": st.refs.main, "l:search": st.refs.search, "l:origin/main": st.track, "o:main": st.oref.main, "o:typo": st.oref.typo };
  return { st, info, vis, signAt, rod: (yard, r) => { const [c, p] = r.split(">"); return vis(yard, c) && (ALL[key].parents[c] || []).includes(p) ? 1 : 0; } };
}
const op = (o) => (o >= 0.999 ? "" : ` style="opacity:${o}"`);
const keep = (o, svg) => (THUMB && o <= 0 ? "" : svg);
const part = (id, svg, extra = "") => `<g data-part="${id}"${extra}>${svg}</g>`;

function yardLayer(yard, p) {
  const cars = [...CARS[yard]].sort((a, b) => depth(...carAt(yard, a)) - depth(...carAt(yard, b)));
  const rods = RODS[yard].map((r) => keep(p.rod(yard, r), `<g data-rod="${yard}:${r}"${op(p.rod(yard, r))}>${rodSvg(yard, ...r.split(">"))}</g>`)).join("");
  const carGroups = cars.map((id) => {
    const svg = carSvg(yard, id, carInfo[id].files, carInfo[id].changed).replace("data-hash></text>", `data-hash>${p.info[id]?.hash ?? ""}</text>`).replace(/(data-hash[^>]*>)<\/text>/, `$1${p.info[id]?.hash ?? ""}</text>`);
    return keep(p.vis(yard, id), `<g data-car="${yard}:${id}"${op(p.vis(yard, id))}>${svg}</g>`);
  }).join("");
  return { rods, cars: carGroups };
}
function signLayer(yard, p) {
  const keys = Object.keys(SIGN).filter((s) => s.startsWith(yard + ":"));
  const placed = keys.map((key) => {
    const id = p.signAt[key];
    const [x, y] = id ? carAt(yard, id) : [X(0), yOf(yard, "main")];
    return { key, id, x, y };
  }).sort((a, b) => depth(a.x, a.y, 20) - depth(b.x, b.y, 20));
  const partOf = (key) => (key === "l:origin/main" ? "tracking" : yard === "o" ? "origin" : "branch");
  return placed.map(({ key, id, x, y }) => keep(id ? 1 : 0, `<g data-part="${partOf(key)}" data-sign="${key}"${tr(shift(x, y, 0))}${op(id ? 1 : 0)}>${signSvg(key, key.slice(2))}</g>`)).join("");
}
function lanternPose(p) {
  const st = p.st;
  if (st.head.branch) {
    const key = "l:" + st.head.branch, [x, y] = carAt("l", p.signAt[key]), [lx, ly, lz] = lanternOn(key);
    return { at: [x + lx, y + ly, lz], post: 0 };
  }
  const [x, y] = carAt("l", st.head.at);
  return { at: [x + DETACHED.dx, y + 3.3, DETACHED.z], post: 1 };
}

function body(key, n) {
  const p = pose(key, n), st = p.st;
  const o = yardLayer("o", p), l = yardLayer("l", p), lp = lanternPose(p);
  const crates = (where, base, z) => FILES.map((f, i) => {
    const c = st.crates[i][where];
    return `<g data-${where}="${i}"${op(c ? 1 : 0)}${c && st.conflict && f === "app.py" ? " data-conflict" : ""}>${crateSvg(SLOT(base, i), z, i, where).replace("data-ver></text>", `data-ver>${c ? c.v : ""}</text>`).replace(/(data-ver[^>]*>)<\/text>/, `$1${c ? c.v : ""}</text>`).replace(/(data-mark[^>]*>)<\/text>/, `$1${c ? c.mark : ""}</text>`)}</g>`;
  }).join("");
  const statusFill = (svg) => svg.replace(/(data-status="(\d)"[^>]*>)<\/text>/g, (_, a, nn) => a + st.status[+nn] + "</text>");
  return [
    part("origin", plate(ORIGIN, "ORIGIN · github.com/example/shop", "the remote") + track(yardRuns(ORIGIN_DY, true)) + bufferStop(X(0) - 20, ORIGIN_DY, 1) + bufferStop(X(5) + 18, ORIGIN_DY, -1) + bufferStop(X(3) + 15.5, ORIGIN_DY - 20, -1)),
    part("origin", `<g data-rods="o">${o.rods}</g><g data-cars="o">${o.cars}</g>`),
    `<g data-signs="o">${signLayer("o", p)}</g>`,
    part("network", network()),
    part("yard", plate(LOCAL, "YOUR MACHINE · local repository", "your laptop") + track(yardRuns(0, false)) + bufferStop(X(0) - 20, 0, 1) + bufferStop(X(5) + 18, 0, -1) + topText(LOCAL.x + 8, LOCAL.y + 8, 0, "REPOSITORY · .git", 2.6, "lo")),
    part("parent", `<g data-rods="l">${l.rods}</g>`),
    part("commit", `<g data-cars="l">${l.cars}</g>`),
    `<g data-signs="l">${signLayer("l", p)}</g>`,
    `<g data-part="head" data-lantern${tr(shift(...lp.at))}>${lanternSvg().replace("<g data-post>", `<g data-post${op(lp.post)}>`).replace("<g data-bracket>", `<g data-bracket${op(1 - lp.post)}>`)}</g>`,
    `<g data-ghosts></g>`,
    part("workdir", bench() + crates("work", BENCH, BENCH_Z) + topText(BENCH.x + 9, BENCH.y + BENCH.d + 7, 0, "WORKING DIRECTORY", 2.6, "mid") + topText(BENCH.x + 9, BENCH.y + BENCH.d + 10.6, 0, "the files you edit", 2, "lo")),
    part("staging", dock() + crates("index", DOCK, DOCK_Z) + topText(DOCK.x + 1, DOCK.y + DOCK.d + 7, 0, "STAGING AREA", 2.6, "mid") + topText(DOCK.x + 1, DOCK.y + DOCK.d + 10.6, 0, "the index: the next commit", 2, "lo")),
    part("status", statusFill(hut()) + leverFrame() + LEVERS.map((name, i) => `<g data-lever="${name}"${tr(shift(0, 0, st.lever === name ? 3 : 0))}>${leverSvg(i)}</g>`).join("")),
    `<g data-flyer></g>`,
  ];
}

const FIGURE_LABEL =
  "A model rail yard on two bench plates. On the near plate, your machine, gondola cars stand on a straight track and a short siding: each car is a commit, carries three crates (a snapshot of README.md, app.py and search.py) and is coupled to its parent car by a drawbar. Signs clipped to the cars name the branches main and search, and a grey sign names origin/main; a lit lantern, HEAD, hangs on the sign of the branch you are on. In front are a workbench of file crates (the working directory), a loading platform (the staging area) and a signal hut whose window shows git status, with a frame of six levers: add, commit, switch, merge, push, fetch. Behind a gap bridged by a cable duct, the network, stands the far plate, origin on GitHub, with its own copy of the cars, its own main sign and a side line holding a teammate's pull request.";

// ---------- parts ----------
const STEP0 = ALL.ff.steps;
const stepOf = (id) => STEP0.findIndex((s) => s.id === id);
const PARTS = [
  { id: "workdir", step: stepOf("edit"), title: "Working directory", fact: "working directory · the files on your disk", text: "The files as they are on your disk, the ones your editor changes. Git doesn't save anything here on its own: an edit only marks the crate M (modified) until you add it. Switching branches rewrites these crates to match the car you switch to, which is why git refuses to switch when an unsaved change would be lost." },
  { id: "staging", step: stepOf("add"), title: "Staging area (the index)", fact: "staging area · the snapshot your next commit will be", text: "Not a list of changes but a full copy of every file, as the next commit will hold it. git add copies a file's current version onto the platform (A for a new file, M for a changed one). git commit takes exactly what is here, which lets you commit some edits and leave others for later. During a conflict it holds three versions of the clashing file (1 base, 2 ours, 3 theirs)." },
  { id: "commit", step: stepOf("commit"), title: "Commit (a car)", fact: "commit · a snapshot + parent pointer + message, named by its hash", text: "A commit is a snapshot of every file, not a diff: each car carries all the crates, and the raised ones are the files this commit changed. It also records its parent, author and message, and its name is a hash of all of that. Cars never move and are never changed: amending or rebasing builds new cars with new hashes. The hashes here are fake, seven hex digits of a SHA-1 over the toy commit, but like real ones they change when the parent changes." },
  { id: "parent", step: stepOf("commitB"), title: "Parent pointer (the drawbar)", fact: "parent · every commit points back, never forward", text: "Each car's drawbar couples it to the car it was made on top of. Pointers only go backwards: a commit knows its parents, not its children. A branch's history is whatever you reach by following drawbars back from its sign. A merge commit has two drawbars, a squash commit only one." },
  { id: "branch", step: stepOf("branch"), title: "Branch (a sign)", fact: "branch · a movable label on one commit", text: "A branch is only a name that points at one car, like a sign clipped to it. git branch makes a sign and no car. Each commit made on a branch moves its sign forward to the new car. A fast-forward merge just slides the sign. Deleting a branch removes the sign, not the cars." },
  { id: "head", step: stepOf("switch"), title: "HEAD (the lit lantern)", fact: "HEAD · where you are: usually a branch, sometimes a bare commit", text: "HEAD says where you are. Normally it names a branch (the lantern hangs on that sign), so a new commit moves that branch. git switch moves the lantern. With git switch --detach <hash> the lantern stands on a car by itself: detached HEAD. You can look around and even commit, but no sign follows those commits; make a branch (git switch -c) before you leave or they are hard to find." },
  { id: "tracking", step: stepOf("fetch"), title: "origin/main (remote-tracking)", fact: "origin/main · your last look at origin's main", text: "A grey, read-only sign in your yard: where main was on origin the last time you talked to it. It moves only when you push, fetch or pull, never by itself. 'Behind origin/main by 1' means this sign stands on a car your main can't reach yet; 'ahead' means main has cars origin doesn't. git status only compares against this sign, so it can be out of date until you fetch." },
  { id: "network", step: stepOf("push"), title: "Push, fetch and pull", fact: "push · fetch · pull: copying cars across the network", text: "git push copies the cars origin is missing and moves origin's main sign; it is refused if origin's main has cars you don't have (fetch first). git fetch copies origin's new cars into your yard and moves origin/main, but leaves your branches and files alone. git pull is a fetch followed by a merge into your branch (a fast-forward here)." },
  { id: "origin", step: stepOf("pr"), title: "Origin and pull requests", fact: "origin · the shared copy on GitHub", text: "Origin is another full repository, on GitHub. Pull requests are merged there. Squash and merge builds one new car from all of the branch's changes, with one parent, main's tip; the branch's own cars are left out of main's history (grey here), and the branch sign is deleted. Your machine knows nothing about this until you fetch." },
  { id: "status", step: 0, title: "Status board and levers", fact: "status · what git status would print", text: "The hut's window shows what git status reports: the branch you are on (or detached HEAD), how far you are ahead of or behind origin/main, and whether files are staged, modified or in conflict. The lever for the last command is pulled." },
];

// ---------- data for the page ----------
const LANTERN = Object.fromEntries(Object.keys(SIGN).filter((s) => s.startsWith("l:")).map((s) => [s, lanternOn(s)]));
const DATA = {
  W, H, O: at([0, 0, 0]), BOARD_H, FILES,
  callAt: {
    hut: at([HUT.x + HUT.w / 2, HUT.y + HUT.d, 15]),
    work: at([BENCH.x + BENCH.w / 2, BENCH.y + BENCH.d, BENCH_Z + CRATE_H]),
    index: at([DOCK.x + DOCK.w / 2, DOCK.y + DOCK.d, DOCK_Z + CRATE_H]),
  },
  EX, EY, EZ, X0, PITCH, ORIGIN_DY, LINE_Y, PLACE, SIGN, LANTERN, DETACHED, CAR_WALL: CAR.wall,
  slot: { work: [0, 1, 2].map((i) => SLOT(BENCH, i)), index: [0, 1, 2].map((i) => SLOT(DOCK, i)) }, benchZ: BENCH_Z, dockZ: DOCK_Z,
  scen: Object.fromEntries(KEYS.map((key) => [key, { info: Object.fromEntries(Object.entries(ALL[key].info).map(([id, i]) => [id, i.hash])), msg: Object.fromEntries(Object.entries(ALL[key].info).map(([id, i]) => [id, i.msg])), parents: ALL[key].parents, steps: ALL[key].steps.map(({ id, cmd, lever, say, out, local, origin, dim, refs, head, track, oref, crates, conflict, status, up, down, made, add }) => ({ id, cmd, lever, say, out, local, origin, dim, refs, head, track, oref, crates, conflict, status, up, down, made, add })) }])),
  parts: Object.fromEntries(PARTS.map(({ id, step, fact }) => [id, { step, fact }])),
  styles: ["ff", "merge", "squash"],
};

const live = `
${CALLOUT_JS}
const D = ${JSON.stringify(DATA)};
const stage = ROOT.querySelector(".iso-stage");
const readout = ROOT.querySelector("[data-readout]");
const liveText = ROOT.querySelector("[data-live]");
const prev = ROOT.querySelector("[data-prev]"), next = ROOT.querySelector("[data-next]"), count = ROOT.querySelector("[data-count]");
const styleBtns = [...ROOT.querySelectorAll("[data-style]")], conflictBtn = ROOT.querySelector("[data-conflictbtn]");
const palette = ROOT.querySelector("[data-palette]"), term = ROOT.querySelector("[data-term]");
const items = [...ROOT.querySelectorAll("[data-select]")];
const still = matchMedia("(prefers-reduced-motion: reduce)");
const $ = (sel) => stage.querySelector(sel);
const $$ = (sel) => [...stage.querySelectorAll(sel)];
const cars = Object.fromEntries($$("[data-car]").map((g) => [g.dataset.car, { el: g, a: +(g.style.opacity || 1), drop: 0 }]));
const rods = Object.fromEntries($$("[data-rod]").map((g) => [g.dataset.rod, { el: g, a: +(g.style.opacity || 1) }]));
const signs = Object.fromEntries($$("[data-sign]").map((g) => [g.dataset.sign, { el: g, a: +(g.style.opacity || 1), x: 0, y: 0, set: false }]));
const lantern = $("[data-lantern]"), postEl = lantern.querySelector("[data-post]"), bracketEl = lantern.querySelector("[data-bracket]");
const ghosts = $("[data-ghosts]"), flyer = $("[data-flyer]");
const crateEls = { work: $$("[data-work]"), index: $$("[data-index]") };
const statusEls = $$("[data-status]").sort((a, b) => a.dataset.status - b.dataset.status);
const levers = Object.fromEntries($$("[data-lever]").map((g) => [g.dataset.lever, { el: g, a: 0 }]));
const groups = $$("[data-part]");
const co = Callouts(stage, D.W, D.H);

const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const shift = (dx, dy, dz) => [D.EX[0] * dx + D.EY[0] * dy + D.EZ[0] * dz, D.EX[1] * dx + D.EY[1] * dy + D.EZ[1] * dz];
const setT = (el, [x, y]) => { const t = Math.abs(x) < 0.005 && Math.abs(y) < 0.005 ? "" : "translate(" + x.toFixed(2) + " " + y.toFixed(2) + ")"; if (el._t !== t) { el._t = t; t ? el.setAttribute("transform", t) : el.removeAttribute("transform"); } };
const setO = (el, o) => { const v = o >= 0.999 ? "" : o.toFixed(3); if (el._o !== v) { el._o = v; el.style.opacity = v; } };
const setText = (el, t) => { if (el.textContent !== t) el.textContent = t; };
const follow = (x, target, rate, dt) => { const nx = target + (x - target) * Math.exp(-rate * dt); return Math.abs(nx - target) < 0.002 ? target : nx; };
const carXY = (yard, id) => [D.X0 + D.PLACE[id][0] * D.PITCH, (yard === "o" ? D.ORIGIN_DY : 0) + D.LINE_Y[D.PLACE[id][1]]];
const depth = (x, y, z) => x * D.EX[1] + y * D.EY[1] + z * D.EZ[1];

// ---------- state ----------
let style = "ff", conflict = false, scen = D.scen.ff, step = 0, selected = null;
let touring = !still.matches, tourClock = 0, lap = 0, idleTimer = 0, visible = false, frame = 0, last = 0, clock = 0;
let flights = [], lx = 0, ly = 0, lz = 0, post = 0, lanternSet = false;
const keyOf = () => style + (conflict ? "+c" : "");
const cur = () => scen.steps[step];

function signTarget(key, st) {
  const id = { "l:main": st.refs.main, "l:search": st.refs.search, "l:origin/main": st.track, "o:main": st.oref.main, "o:typo": st.oref.typo }[key];
  return id;
}
function announce(text) { if (liveText.textContent !== text) liveText.textContent = text; }

function setStep(n, fly) {
  n = Math.max(0, Math.min(scen.steps.length - 1, n));
  if (n === step && !fly) return;
  const forward = n === step + 1;
  step = n;
  if (forward && fly !== false && !still.matches) launch(cur());
  else flights = flights.filter(() => false), ghosts.textContent = "", flyer.textContent = "";
  controls();
  if (!touring) announce(cur().cmd + " · " + cur().say);
  run();
}
function setScenario(s, c, quiet) {
  const id = cur().id;
  style = s; conflict = c; scen = D.scen[keyOf()];
  // keep the reader on the same command if the new script has it, else the nearest before it
  let n = scen.steps.findIndex((x) => x.id === id);
  if (n < 0) n = Math.min(step, scen.steps.length - 1);
  step = n; flights = []; ghosts.textContent = ""; flyer.textContent = "";
  for (const [key, c2] of Object.entries(cars)) { const h = c2.el.querySelector("[data-hash]"); const id2 = key.slice(2); if (h) setText(h, scen.info[id2] || ""); }
  renderPalette(); controls();
  if (!quiet) announce((style === "ff" ? "fast-forward" : style === "merge" ? "merge commit (--no-ff)" : "squash") + (conflict ? ", with a conflict on line 12" : ", no conflict"));
  run();
}

// ---------- flights: copies over the network, and git add ----------
function launch(st) {
  const t0 = clock;
  st.up.forEach((id, j) => flights.push({ kind: "car", id, yard: "o", from: carXY("l", id), to: carXY("o", id), src: "l:" + id, t0: t0 + j * 0.25, dur: 1.4 }));
  st.down.forEach((id, j) => flights.push({ kind: "car", id, yard: "l", from: carXY("o", id), to: carXY("l", id), src: "o:" + id, t0: t0 + j * 0.25, dur: 1.4 }));
  st.add.forEach((f, j) => { const i = ["README.md", "app.py", "search.py"].indexOf(f); flights.push({ kind: "crate", i, t0: t0 + j * 0.2, dur: 0.9 }); });
  for (const f of flights) {
    const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    if (f.kind === "car") { g.innerHTML = cars[f.src].el.innerHTML; ghosts.appendChild(g); }
    else { g.innerHTML = crateEls.work[f.i].innerHTML; flyer.appendChild(g); }
    g.style.opacity = "0";
    f.el = g;
  }
}
const inFlight = (yard, id) => flights.some((f) => f.kind === "car" && f.yard === yard && f.id === id);
const crateInFlight = (i) => flights.some((f) => f.kind === "crate" && f.i === i);
function flyAll() {
  flights = flights.filter((f) => {
    const t = (clock - f.t0) / f.dur;
    if (t >= 1) { f.el.remove(); if (f.kind === "car") { const c = cars[f.yard + ":" + f.id]; c.a = 1; c.drop = 0; } return false; }
    if (t < 0) return true;
    const e = ease(t), arc = Math.sin(Math.PI * e);
    if (f.kind === "car") {
      const [fx, fy] = f.from, [tx, ty] = f.to;
      setT(f.el, shift((tx - fx) * e, (ty - fy) * e, 22 * arc));
    } else {
      const a = D.slot.work[f.i], b = D.slot.index[f.i];
      setT(f.el, shift((b.x - a.x) * e, (b.y - a.y) * e, (D.dockZ - D.benchZ) * e + 10 * arc));
    }
    setO(f.el, Math.min(1, t * 6, (1 - t) * 6));
    return true;
  });
}

// ---------- controls ----------
function renderPalette() {
  palette.innerHTML = scen.steps.map((s, i) => '<li><button type="button" class="gt-cmd" data-go="' + i + '"><span class="gt-n">' + String(i).padStart(2, "0") + '</span><code></code></button></li>').join("");
  [...palette.querySelectorAll("code")].forEach((c, i) => (c.textContent = scen.steps[i].id === "start" ? "git status (start)" : scen.steps[i].cmd));
  palette.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => go(+b.dataset.go)));
}
function controls() {
  const st = cur(), last = scen.steps.length - 1;
  prev.disabled = step === 0;
  const nx = step === last ? "Start over" : scen.steps[step + 1].cmd;
  next.querySelector("span").textContent = nx;
  next.setAttribute("aria-label", step === last ? "Start over" : "Run " + nx);
  count.textContent = step + " / " + last;
  styleBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.style === style)));
  conflictBtn.setAttribute("aria-pressed", String(conflict));
  conflictBtn.textContent = conflict ? "Conflict: same line" : "Conflict: none";
  palette.querySelectorAll("[data-go]").forEach((b, i) => { if (i === step) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); if (i < step) b.setAttribute("data-done", ""); else b.removeAttribute("data-done"); });
  stage.setAttribute("aria-valuemax", String(last));
  stage.setAttribute("aria-valuenow", String(step));
  stage.setAttribute("aria-valuetext", st.cmd + ": " + st.say);
  term.textContent = "$ " + st.cmd + "\\n" + st.out.join("\\n");
  if (st.conflict) term.setAttribute("data-conflict", ""); else term.removeAttribute("data-conflict");
  statusEls.forEach((el, n) => setText(el, st.status[n]));
  ["work", "index"].forEach((where) => crateEls[where].forEach((el, i) => {
    const c = st.crates[i][where];
    if (c) { setText(el.querySelector("[data-ver]"), c.v); setText(el.querySelector("[data-mark]"), c.mark); }
    if (c && st.conflict && i === 1) el.setAttribute("data-conflict", ""); else el.removeAttribute("data-conflict");
  }));
}

function select(id) {
  if (selected === id) return;
  selected = id;
  for (const g of groups) { if (id && g.dataset.part === id) g.setAttribute("data-on", ""); else g.removeAttribute("data-on"); }
  if (id) stage.setAttribute("data-focus", ""); else stage.removeAttribute("data-focus");
  for (const item of items) { if (item.dataset.select === id) item.setAttribute("data-on", ""); else item.removeAttribute("data-on"); }
  if (id) announce(D.parts[id].fact);
  place();
}

// ---------- motion ----------
function update(dt, calm) {
  let busy = flights.length > 0;
  const st = cur();
  const go2 = (x, t, rate) => { const nx = calm ? t : follow(x, t, rate, dt); if (nx !== t) busy = true; return nx; };
  for (const [key, c] of Object.entries(cars)) {
    const yard = key[0], id = key.slice(2);
    const list = yard === "l" ? st.local : st.origin;
    let goal = list.includes(id) ? (yard === "o" && st.dim.includes(id) ? 0.35 : 1) : 0;
    if (inFlight(yard, id)) goal = 0;
    const was = c.a;
    if (goal > was && was < 0.05 && !calm) c.drop = 1;
    c.a = go2(c.a, goal, 5);
    c.drop = go2(c.drop, 0, 4.5);
  }
  for (const [key, r] of Object.entries(rods)) {
    const [yard, pair] = [key[0], key.slice(2)], [child, par] = pair.split(">");
    const ok = (scen.parents[child] || []).includes(par);
    r.a = Math.min(cars[yard + ":" + child].a, ok ? 1 : 0);
  }
  for (const [key, s] of Object.entries(signs)) {
    const id = signTarget(key, st), yard = key[0];
    if (id) {
      const [tx, ty] = carXY(yard, id);
      if (!s.set || calm || s.a < 0.02) { s.x = tx; s.y = ty; s.set = true; }
      s.x = go2(s.x, tx, 4); s.y = go2(s.y, ty, 4);
    }
    s.a = go2(s.a, id ? 1 : 0, 5);
  }
  // HEAD: on the board of the branch it names, or on its own post on a car
  let tx, ty, tz, tp;
  if (st.head.branch) { const s = signs["l:" + st.head.branch], o = D.LANTERN["l:" + st.head.branch]; tx = s.x + o[0]; ty = s.y + o[1]; tz = o[2]; tp = 0; }
  else { const [cx, cy] = carXY("l", st.head.at); tx = cx + D.DETACHED.dx; ty = cy + 3.3; tz = D.DETACHED.z; tp = 1; }
  if (!lanternSet || calm) { lx = tx; ly = ty; lz = tz; post = tp; lanternSet = true; }
  lx = go2(lx, tx, 5); ly = go2(ly, ty, 5); lz = go2(lz, tz, 5); post = go2(post, tp, 5);
  for (const [name, lv] of Object.entries(levers)) lv.a = go2(lv.a, st.lever === name ? 1 : 0, 6);
  return busy;
}

let signOrder = "";
function place() {
  flyAll();
  for (const c of Object.values(cars)) { setO(c.el, c.a); setT(c.el, shift(0, 0, 10 * ease(c.drop))); }
  for (const r of Object.values(rods)) setO(r.el, r.a);
  for (const s of Object.values(signs)) { setO(s.el, s.a); setT(s.el, shift(s.x, s.y, 0)); }
  // keep the signs of each yard painted back to front as they move
  for (const yard of ["o", "l"]) {
    const list = Object.entries(signs).filter(([k2]) => k2[0] === yard).sort((a, b) => depth(a[1].x, a[1].y, 20) - depth(b[1].x, b[1].y, 20) || (a[0] < b[0] ? -1 : 1));
    const order = list.map(([k2]) => k2).join();
    if (order !== signOrder + yard) { const host = list[0][1].el.parentNode; for (const [, s] of list) host.appendChild(s.el); }
  }
  setT(lantern, shift(lx, ly, lz));
  setO(postEl, post); setO(bracketEl, 1 - post);
  for (const lv of Object.values(levers)) setT(lv.el, shift(0, 0, 3 * ease(lv.a)));
  const st = cur();
  ["work", "index"].forEach((where) => crateEls[where].forEach((el, i) => setO(el, st.crates[i][where] ? (where === "index" && crateInFlight(i) ? 0.35 : 1) : 0)));
  const text = selected ? D.parts[selected].fact : st.say;
  if (readout.textContent !== text) readout.textContent = text;
  labels(st);
}

// ---------- readable labels: the signs, HEAD, the newest car, the board and the two stations ----------
const P3 = (x, y, z) => { const d = shift(x, y, z); return [D.O[0] + d[0], D.O[1] + d[1]]; };
const boardAt = (key) => { const s = signs[key], g = D.SIGN[key]; return P3(s.x + g.dx + 0.42 + g.w / 2, s.y + 3.8, D.CAR_WALL + g.zb + D.BOARD_H / 2); };
const MARK = { M: "modified", A: "staged", "?": "untracked", U: "conflict" };
function labels(st) {
  co.begin();
  const hash = (id) => scen.info[id] || "";
  const narrow = stage.clientWidth < 560;
  // a label parked in a fixed slot of the drawing, whatever the part's position: dx, dy to reach it
  const slot = (a, x, y) => ({ at: a, dx: x - a[0], dy: y - a[1] });
  // which labels carry this step's story; the rest are minor (hidden on phones)
  const story = {
    "l:search": ["branch", "switch", "commitB", "back"].includes(st.id),
    track: ["push", "fetch", "pull"].includes(st.id),
    omain: ["push", "pr"].includes(st.id),
  };
  for (const b of ["main", "search"]) {
    const key = "l:" + b, id = signTarget(key, st);
    if (!id || signs[key].a < 0.5) continue;
    const here = st.head.branch === b;
    co.put(key, { at: boardAt(key), dx: b === "search" ? 16 : 18, dy: b === "search" ? -16 : -6, side: "right", text: (here ? "HEAD → " : "") + b + " · " + hash(id), strong: here, minor: st.id === "pr" || (!here && !story[key]) });
  }
  if (!st.head.branch) co.put("head", { at: P3(lx, ly, lz + 2), dx: 16, dy: -14, side: "right", text: "HEAD detached at " + hash(st.head.at), strong: true });
  // origin/main's sign is the lowest on a car: lift its label clear of the stations when the car stands low
  const ta = boardAt("l:origin/main");
  if (signs["l:origin/main"].a > 0.5) co.put("track", { at: ta, dx: -16, dy: !narrow && ta[1] > 180 ? -28 : -16, side: "left", text: "origin/main · " + hash(st.track), minor: !story.track });
  if (signs["o:main"].a > 0.5) {
    // above origin's back edge, where the drawing is empty; on a phone, against the right edge
    const a = boardAt("o:main"), text = "origin's main · " + hash(st.oref.main) + (st.id === "pr" ? " (#12)" : "");
    co.put("omain", { ...(narrow ? slot(a, 632, 40) : slot(a, 420, 54)), side: narrow ? "left" : "right", text, strong: st.id === "pr", minor: !story.omain });
  }
  if (st.oref.typo && signs["o:typo"].a > 0.5) co.put("typo", { at: boardAt("o:typo"), dx: 16, dy: -8, side: "right", text: "PR #12 · typo", minor: true });
  // the car this step made (the squashed pull request on origin is named on origin's main sign)
  const made = st.made[0];
  if (made) {
    const [x, y] = carXY("l", made), two = (scen.parents[made] || []).length > 1;
    co.put("made", { at: P3(x, y + 4, D.CAR_WALL), dx: 10, dy: 22, side: "right", text: two ? "merge commit " + hash(made) + " · 2 parents" : "new commit " + hash(made) + " · " + scen.msg[made] });
  }
  co.put("status", { ...slot(D.callAt.hut, 384, 320), side: "right", text: "status: " + [st.status[1].replace(" · origin/main", "").replace(" · behind 0", "").replace("ahead 0 · ", ""), st.status[2].replace(/:.*/, "")].join(" · "), minor: true });
  // the two stations, under the plate's front edge
  for (const [where, name, x, y] of [["work", "working dir", 16, 250], ["index", "staging area", 40, 276]]) {
    const c = st.crates.map((cc) => cc[where]), U = c.some((cc) => cc && cc.mark === "U");
    // what git status would flag here; during a conflict only the clashing file
    const marked = D.FILES.map((f, i) => (c[i] && c[i].mark && (!U || c[i].mark === "U") ? f + " " + MARK[c[i].mark] : "")).filter(Boolean);
    co.put(where, { ...slot(D.callAt[where], x, y), side: "right", text: (narrow && where === "index" ? "staging" : name) + " · " + (marked.join(", ") || "clean"), minor: !marked.length });
  }
  co.end();
}

// ---------- the tour: three runs of the whole script ----------
const LAPS = [["ff", false], ["merge", true], ["squash", false]];
const BEAT = 2.8;
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
  last = now; clock += dt;
  if (touring) {
    tourClock += dt;
    if (!flights.length && tourClock > BEAT) {
      tourClock = 0;
      if (step === scen.steps.length - 1) { lap = (lap + 1) % LAPS.length; step = 0; setScenario(LAPS[lap][0], LAPS[lap][1], true); setStep(0, false); }
      else setStep(step + 1);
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
  }, 15000);
}
const go = (n) => { hold(); setStep(n); };
const forward = () => { hold(); if (step === scen.steps.length - 1) setStep(0, false); else setStep(step + 1); };
const pickStyle = (s) => { hold(); if (s !== style) setScenario(s, conflict); };
const toggleConflict = () => { hold(); setScenario(style, !conflict); };

new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "120px 0px" }).observe(stage);
const partAt = (target) => target.closest && target.closest("[data-part]");
stage.addEventListener("pointermove", (event) => { if (event.pointerType !== "mouse") return; const g = partAt(event.target); select(g ? g.dataset.part : null); });
stage.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") select(null); });
stage.addEventListener("click", (event) => { hold(); const g = partAt(event.target); if (!g) return select(null); if (event.pointerType !== "mouse") select(selected === g.dataset.part ? null : g.dataset.part); });
stage.addEventListener("keydown", (event) => {
  const keys = { ArrowRight: () => go(step + 1), ArrowDown: () => go(step + 1), ArrowLeft: () => go(step - 1), ArrowUp: () => go(step - 1), Home: () => go(0), End: () => go(scen.steps.length - 1), " ": forward, Enter: forward, Escape: () => { hold(); select(null); },
    m: () => pickStyle(D.styles[(D.styles.indexOf(style) + 1) % 3]), M: () => pickStyle(D.styles[(D.styles.indexOf(style) + 1) % 3]), c: toggleConflict, C: toggleConflict };
  if (!keys[event.key]) return;
  event.preventDefault();
  keys[event.key]();
});
prev.addEventListener("click", () => go(step - 1));
next.addEventListener("click", forward);
styleBtns.forEach((b) => b.addEventListener("click", () => pickStyle(b.dataset.style)));
conflictBtn.addEventListener("click", toggleConflict);
for (const item of items) {
  const id = item.dataset.select;
  item.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") { hold(); select(id); } });
  item.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") select(null); });
  const pickPart = () => { hold(); select(id); setStep(Math.min(D.parts[id].step, scen.steps.length - 1), false); };
  item.addEventListener("click", pickPart);
  item.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); pickPart(); } });
  item.addEventListener("focus", () => { hold(); select(id); });
  item.addEventListener("blur", () => select(null));
}
renderPalette();
update(0, true);
controls();
place();
`;
const liveScript = live;

const svgFor = (key, n) => k.figureSvg({ width: W, height: H, label: FIGURE_LABEL, body: body(key, n) });
const svg = svgFor("ff", 0);
const plateBody = k.plateHtml({
  fig: "Fig 16",
  title: "git · a rail yard of commits",
  hint: "← → run the next command · L labels",
  readout: STEP0[0].say,
  keys: [
    { mark: "lit", label: "HEAD: where you are" },
    { mark: "raised", label: "Raised crate: a file this commit changed" },
  ],
  caption: "A toy repository with three files, scripted command by command; every car, sign, crate and line of output comes from the same model. The hashes are fake (seven hex digits of a SHA-1 over each toy commit's message, author, files and parents' hashes), so they change when a parent changes, as real ones do, but will never match a real repository. Real git output is longer; the lines here are trimmed to the parts that matter.",
  body: `<div class="iso-stage" tabindex="0" role="slider" aria-label="A git rail yard. Arrow keys run the next or previous command; M changes the merge style, C turns the conflict on or off; L shows or hides the labels; hover or tap a part to read about it." aria-valuemin="0" aria-valuemax="${STEP0.length - 1}" aria-valuenow="0" aria-valuetext="${STEP0[0].cmd}">${svg}${calloutLayer(W, H)}</div>
<div class="pc-controls"><button type="button" class="pc-btn" data-prev aria-label="Back one command" disabled>←</button><span class="pc-group" data-count>0 / ${STEP0.length - 1}</span><button type="button" class="pc-btn pc-next" data-next><span>${STEP0[1].cmd}</span> →</button>${LABELS_BUTTON}${EXPAND_BUTTON}<span class="pc-live" aria-live="polite" data-live></span></div>
<div class="gt-opts"><span class="gt-label" id="gt-merge">Merge:</span><span class="gt-seg" role="group" aria-labelledby="gt-merge"><button type="button" class="pc-btn" data-style="ff" aria-pressed="true">Fast-forward</button><button type="button" class="pc-btn" data-style="merge" aria-pressed="false">Merge commit</button><button type="button" class="pc-btn" data-style="squash" aria-pressed="false">Squash</button></span><button type="button" class="pc-btn" data-conflictbtn aria-pressed="false" aria-keyshortcuts="C">Conflict: none</button></div>
<div class="gt-console"><ol class="gt-palette" data-palette aria-label="Commands, in order"></ol><pre class="gt-term" data-term>$ ${STEP0[0].cmd}\n${STEP0[0].out.join("\n")}</pre></div>`,
});

const CSS = `${CALLOUT_CSS}
.anatomy-embed [data-conflict] .iso-solid>.iso-fill,.anatomy-embed [data-conflict] .iso-solid>.iso-top,.anatomy-embed [data-conflict] .iso-solid>.iso-shade{fill:color-mix(in srgb,var(--anatomy-red) 32%,var(--anatomy-paper))}
.anatomy-embed .gt-opts{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:6px 4px;font:12px/1 var(--anatomy-mono)}
.anatomy-embed .gt-label{color:var(--muted)}
.anatomy-embed .gt-seg{display:inline-flex;gap:4px;flex-wrap:wrap}
.anatomy-embed .gt-opts .pc-btn[aria-pressed="true"]{font-weight:700}
.anatomy-embed .gt-console{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;margin:8px 4px 0}
.anatomy-embed .gt-palette{list-style:none;margin:0;padding:0;display:grid;gap:2px;max-height:280px;overflow:auto}
.anatomy-embed .gt-cmd{display:flex;gap:8px;width:100%;text-align:left;font:12px/1.35 var(--anatomy-mono);color:var(--muted);background:none;border:1px solid transparent;border-radius:5px;padding:4px 6px;cursor:pointer}
.anatomy-embed .gt-cmd code{font:inherit;overflow-wrap:anywhere}
.anatomy-embed .gt-cmd:hover{border-color:var(--border)}
.anatomy-embed .gt-cmd[data-done]{color:var(--text)}
.anatomy-embed .gt-cmd[aria-current]{color:var(--text);border-color:var(--text);background:var(--surface2);font-weight:700}
.anatomy-embed .gt-cmd:focus-visible{outline:2px solid var(--link);outline-offset:1px}
.anatomy-embed .gt-n{color:var(--muted);font-weight:400}
.anatomy-embed .gt-term{margin:0;padding:10px 12px;min-height:120px;background:var(--surface2);border:1px solid var(--border);border-radius:6px;color:var(--text);font:12px/1.5 var(--anatomy-mono);white-space:pre-wrap;overflow-wrap:anywhere}
.anatomy-embed .gt-term[data-conflict]{border-color:var(--anatomy-red)}
@media (max-width:600px){.anatomy-embed .gt-console{grid-template-columns:minmax(0,1fr)}.anatomy-embed .gt-palette{max-height:200px}}
`;
const html = embedHtml({
  slug: "git", plate: plateBody, parts: partsHtml(PARTS), css: CSS, live: liveScript,
  task: "Run the commands one by one and watch the signs: git branch makes a sign, not a car, and a fast-forward only slides one. Then pick Merge commit, then Squash, and run the merge again to compare the cars they leave. Turn the conflict on to see the merge stop with app.py in three versions. At git fetch, read the board: behind origin/main by 1.",
});
page("git", html, {
  title: "Anatomy of git",
  lede: "A rail yard: commits are cars coupled to their parents, branches are signs that slide from car to car, HEAD is a lit lantern, and a second yard across the network is origin on GitHub.",
});

// the thumbnail: a richer moment than the start (merge commit, just fetched: behind origin/main)
if (!process.argv.includes("--dark")) {
  const n = ALL.merge.steps.findIndex((s) => s.id === "fetch");
  THUMB = true;
  const thumb = svgFor("merge", n).replace('class="iso-svg"', 'class="iso-svg iso" data-theme="light"').replace(/(<svg[^>]*>)/, `$1<style>${k.ISO_CSS}</style>`).replace(/ (data-[\w-]+)(?=[\s>\/])/g, ' $1=""');
  writeFileSync(join(ROOT, "git", "thumb.svg"), thumb);
}
