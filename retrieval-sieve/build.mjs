// Anatomy of retrieval metrics: context precision and context recall, for AI 430 Module 3
// (Observability, Part 3: RAG performance).
//
// A laboratory sieve shaker. One benchmark question's nearest chunks are poured onto the sieve as
// tiles, each as big as its similarity rank (#1 is the biggest). The mesh is top-k: at top-k 3 the
// screen holds the three biggest and the rest fall through into the tray; a finer screen (top-k 5,
// top-k 10) holds more. Chunks the answer needs (the question's known good passages) are lit.
// Two dial gauges read the sift the way Ragas scores it in the lecture:
//   context precision = how much of what came back was useful  = needed and caught / caught
//   context recall    = how much of what was needed came back  = needed and caught / needed
// Shake it at a bigger top-k and recall rises while precision falls.
//
// The definitions, the 30-question benchmark at top-k 3, 5 and 10, and the worked example
// (top-k 3 → 10 lifts recall from 0.71 to 0.86, adds about 15 ms and about 2,000 prompt tokens,
// and lowers precision) are the lecture's. The question, its 14 chunks and which 5 are needed are
// illustrative, chosen so that one question moves the way the benchmark does. The figure counts
// plainly, as the lecture defines the metrics; Ragas's own context precision also weights by rank.
import { k, EXPAND_BUTTON, embedHtml, partsHtml, page } from "../tools/embed.mjs";
import { calloutLayer, CALLOUT_CSS, CALLOUT_JS, LABELS_BUTTON } from "../tools/callouts.mjs";

// ---------- the model ----------
const N_CHUNKS = 14;
const NEEDED = [1, 2, 4, 7, 12]; // ranks of the question's known good passages
const KS = [3, 5, 10];
const TILES = Array.from({ length: N_CHUNKS }, (_, i) => {
  const rank = i + 1, w = 12.6 - 0.5 * i;
  return { rank, w: +w.toFixed(2), d: +(w * 0.6).toFixed(2), needed: NEEDED.includes(rank) };
});
const score = (kk) => {
  const both = NEEDED.filter((r) => r <= kk).length;
  return { k: kk, caught: kk, needed: NEEDED.length, both, precision: both / kk, recall: both / NEEDED.length, missed: NEEDED.filter((r) => r > kk) };
};
// the mesh: each screen's aperture falls between the k-th and (k+1)-th tile's short side
const APERTURE = Object.fromEntries(KS.map((kk) => [kk, +((TILES[kk - 1].d + TILES[kk].d) / 2).toFixed(2)]));

// ---------- world ----------
const W = 640, H = 420;
const PLATE = { x: -112, y: -62, w: 198, d: 154, r: 9 };
const PLATE_H = 9, FOOT_H = 5;
const box = (cx, cy, w, d, r = 0.8) => ({ x: cx - w / 2, y: cy - d / 2, w, d, r });
const DRIVE = { x: -98, y: -52, w: 170, d: 98, r: 2 }, DRIVE_H = 9;
const TRAY = { x: -82, y: -46, w: 120, d: 84, r: 1.2 }, TRAY_WALL = 2.4, TRAY_TOP = 16, FLOOR = DRIVE_H + 1.2;
const SIEVE = { x: -74, y: -40, w: 104, d: 50, r: 1.2 }, SIEVE_WALL = 2, MESH_Z = 31, SIEVE_H = 5.5;
const INNER = { x: SIEVE.x + SIEVE_WALL, y: SIEVE.y + SIEVE_WALL, w: SIEVE.w - 2 * SIEVE_WALL, d: SIEVE.d - 2 * SIEVE_WALL };
const POSTS = [[-88, -34], [-88, 4], [44, -34], [44, 4]], POST_TOP = 21, CAP_H = 1.5, SPRING_R = 2.4;
const MOTOR = { x: 58, y: 27, r: 7, h: 15 };
const PANEL = { x: -98, y: 56, w: 170, d: 28, r: 2 }, PANEL_H = 6;
const KNOB = { x: -83, y: 66, r: 4.6, h: 4.5 }, KNOB_ANG = { 3: Math.PI + 0.8, 5: Math.PI, 10: Math.PI - 0.8 };
const DIALS = { precision: { x: -51, y: 70 }, recall: { x: -21, y: 70 } }, DIAL_R = 11, DIAL_FROM = -2.2, DIAL_SPAN = 4.4;
const COUNTS = [["caught", 5, "CAUGHT"], ["needed", 20, "NEEDED"], ["both", 35, "BOTH"]], COUNT_Y = 67;
const LAMP = { x: 58, y: 68 };

// tile places: 14 slots on the mesh (two rows of seven) and 11 in the front of the tray
const SLOT_RANKS = [6, 11, 2, 9, 13, 4, 8, 14, 1, 10, 5, 12, 3, 7];
const slotXY = (s) => [+(INNER.x + (INNER.w / 7) * ((s % 7) + 0.5)).toFixed(2), s < 7 ? INNER.y + 10 : INNER.y + 30];
const stripXY = (rank) => { const i = rank - 4; return [+(TRAY.x + TRAY_WALL + 9.6 + (i % 6) * 19).toFixed(2), i < 6 ? 8.5 : 19]; };
TILES.forEach((t) => { t.slot = slotXY(SLOT_RANKS.indexOf(t.rank)); t.slotIx = SLOT_RANKS.indexOf(t.rank); if (t.rank > 3) t.strip = stripXY(t.rank); });

const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), ...k.boxCorners(SIEVE, MESH_Z, MESH_Z + SIEVE_H + 6), [MOTOR.x, MOTOR.y, DRIVE_H + MOTOR.h + 2]],
  W, H, { pad: 16, azimuth: 62, elevation: 36 },
);

const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const Dt = (points, style) => k.dotsSvg(points, style);
const screws = (list, z, size = 0.45) => Dt(list.map(([x, y]) => at([x, y, z])), { size });
const topText = (x, y, z, text, size, tone = "mid", anchor = "start", extra = "") => k.faceTextSvg(k.topMatrix([x, y], z, P, "x"), text, { size, tone, anchor }).replace("<text", `<text${extra}`);
const frontText = (x, y, z, text, size, tone = "mid", anchor = "start", extra = "") => k.faceTextSvg(k.sideMatrix([x, y], z, P, "left"), text, { size, tone, anchor }).replace("<text", `<text${extra}`);
const byDepth = (pts) => [...pts].sort((a, b) => k.depthOf([...a, 0], P) - k.depthOf([...b, 0], P));

// ---------- live parts: the same functions draw them here and, as source, in the page ----------
const { slabOf, solidSvg, faceTextSvg, topMatrix, onTop, lineSvg, iso, pathOf, dotsSvg, towardViewer, cylinder } = k;
void [slabOf, solidSvg, faceTextSvg, topMatrix, onTop, lineSvg, iso, pathOf, dotsSvg, towardViewer, cylinder];
function tileSvg(t, x, y, z, P, op) {
  const p = { x: x - t.w / 2, y: y - t.d / 2, w: t.w, d: t.d, r: 0.5 };
  const zt = z + 1.3;
  let s = solidSvg(slabOf(p, z, 1.3, P, 2, 0.3), { tone: "hi", lit: t.needed });
  s += faceTextSvg(topMatrix([p.x + 1, p.y + 2.3], zt, P, "x"), "#" + t.rank, { size: 1.7, tone: t.needed ? "hi" : "mid" });
  const rows = [];
  for (let i = 0; i < 3; i++) {
    const yy = p.y + 3.7 + i * 1.4;
    if (yy > p.y + p.d - 0.9) break;
    rows.push(onTop([[p.x + 1, yy], [p.x + p.w - 1 - (i % 2) * 2.4, yy]], zt, P));
  }
  if (rows.length) s += lineSvg(rows.join(""), { tone: "faint", free: true });
  if (t.needed) s += dotsSvg([iso([p.x + p.w - 1.6, p.y + 1.5, zt], P)], { size: 0.8, tone: "hi" });
  return op < 0.995 ? '<g opacity="' + op.toFixed(2) + '">' + s + "</g>" : s;
}
function meshSvg(a, inner, z, P) {
  const out = [];
  const nx = Math.floor(inner.w / a), ny = Math.floor(inner.d / a);
  const x0 = inner.x + (inner.w - nx * a) / 2, y0 = inner.y + (inner.d - ny * a) / 2;
  for (let i = nx === Math.round(inner.w / a) ? 1 : 0; i <= nx; i++) { const x = x0 + i * a; if (x > inner.x + 0.3 && x < inner.x + inner.w - 0.3) out.push(onTop([[x, inner.y], [x, inner.y + inner.d]], z, P)); }
  for (let j = 0; j <= ny; j++) { const y = y0 + j * a; if (y > inner.y + 0.3 && y < inner.y + inner.d - 0.3) out.push(onTop([[inner.x, y], [inner.x + inner.w, y]], z, P)); }
  return lineSvg(out.join(""), { tone: "lo" });
}
function springSvg(cx, cy, r, z0, z1, turns, P) {
  const [vx, vy] = towardViewer(P), n = Math.round(turns * 20), back = [], front = [];
  let run = [], near = null;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * turns * Math.PI * 2, nx = Math.cos(a), ny = Math.sin(a), f = nx * vx + ny * vy > 0;
    const pt = iso([cx + r * nx, cy + r * ny, z0 + ((z1 - z0) * i) / n], P);
    if (near === null) near = f;
    if (f !== near) { run.push(pt); (near ? front : back).push(pathOf(run)); run = [pt]; near = f; continue; }
    run.push(pt);
  }
  if (run.length > 1) (near ? front : back).push(pathOf(run));
  const end = turns * Math.PI * 2;
  return lineSvg(back.join(""), { tone: "faint" }) + lineSvg(front.join(""), { tone: "mid" }) +
    dotsSvg([iso([cx + r, cy, z0], P), iso([cx + r * Math.cos(end), cy + r * Math.sin(end), z1], P)], { size: 0.45 });
}
function needleSvg(cx, cy, z, r, ang, P) {
  const tip = [cx + Math.sin(ang) * r, cy - Math.cos(ang) * r], tail = [cx - Math.sin(ang) * 2.2, cy + Math.cos(ang) * 2.2];
  return lineSvg(onTop([tail, tip], z, P), { tone: "hi", free: true }) + solidSvg(cylinder(cx, cy, 1.1, z, 0.6, P, 16), { tone: "mid" });
}
function pointerSvg(cx, cy, z, r, ang, P) {
  return lineSvg(onTop([[cx, cy], [cx + Math.sin(ang) * r, cy - Math.cos(ang) * r]], z, P), { tone: "hi", free: true }) + dotsSvg([iso([cx, cy, z], P)], { size: 0.5 });
}
const LIVE_FNS = [tileSvg, meshSvg, springSvg, needleSvg, pointerSvg].map((f) => f.toString()).join("\n");

// ---------- the bench and the drive ----------
function plate() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
  for (const [x, y] of byDepth(k.corners(PLATE, 20))) {
    out.push(S(k.cylinder(x, y, 8, -PLATE_H - FOOT_H, 1.6, P, 28), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 6, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, P, 28), { tone: "mid" }));
  }
  out.push(S(k.slabOf(PLATE, -PLATE_H, PLATE_H, P, 8, 1.4), { tone: "mid" }));
  out.push(L(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: "lo" }));
  const corners = k.corners(PLATE, 10);
  out.push(L(corners.map(([x, y]) => k.ring(x, y, 2.3, 0, P, 16)).join(""), { tone: "lo" }));
  out.push(Dt(corners.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
  return out.join("");
}
function drive() {
  const out = [S(k.slabOf(DRIVE, 0, DRIVE_H, P, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(DRIVE, 3, P, 4), { tone: "faint" }) })];
  const yf = DRIVE.y + DRIVE.d;
  // vents on the front: closed slots
  const slots = [];
  for (let i = 0; i < 9; i++) {
    const x = 22 + i * 4.6;
    slots.push(k.pathOf([at([x, yf, 4.2]), at([x + 2, yf, 4.2]), at([x + 2, yf, 7.6]), at([x, yf, 7.6])], true));
  }
  out.push(L(slots.join(""), { tone: "lo" }));
  // the maker's plate on the front
  out.push(frontText(DRIVE.x + 6, yf, 7.2, "SIEVE SHAKER", 2.2, "mid"));
  out.push(frontText(DRIVE.x + 37, yf, 7.2, "· RETRIEVAL BENCH", 1.8, "lo"));
  out.push(screws(k.corners(DRIVE, 3).filter(([x]) => x > TRAY.x + TRAY.w + 2 || x < TRAY.x - 2), DRIVE_H, 0.45));
  // footprints of the posts
  for (const [x, y] of POSTS) out.push(L(k.ring(x, y, 4.4, DRIVE_H, P, 20), { tone: "faint" }));
  return out.join("");
}
function post([x, y]) {
  const out = [];
  out.push(S(k.cylinder(x, y, 3.6, DRIVE_H, 1, P, 24, 0.3), { tone: "lo" }));
  out.push(S(k.cylinder(x, y, 2, DRIVE_H + 1, POST_TOP - DRIVE_H - 1, P, 20), { tone: "mid" }));
  out.push(S(k.cylinder(x, y, SPRING_R + 0.5, POST_TOP, CAP_H, P, 24, 0.3), { tone: "mid" }));
  return out.join("");
}

// ---------- the tray ----------
const TRAY_WALLS = {
  back: { x: TRAY.x, y: TRAY.y, w: TRAY.w, d: TRAY_WALL, r: 0.6 },
  left: { x: TRAY.x, y: TRAY.y, w: TRAY_WALL, d: TRAY.d, r: 0.6 },
  right: { x: TRAY.x + TRAY.w - TRAY_WALL, y: TRAY.y, w: TRAY_WALL, d: TRAY.d, r: 0.6 },
  front: { x: TRAY.x, y: TRAY.y + TRAY.d - TRAY_WALL, w: TRAY.w, d: TRAY_WALL, r: 0.6 },
};
const wall = (plan, z0, z1, tone = "mid") => S(k.slabOf(plan, z0, z1 - z0, P, 2, 0.3), { tone });
function trayBack() {
  const out = [S(k.slabOf(TRAY, DRIVE_H, FLOOR - DRIVE_H, P, 4, 0.3), { tone: "lo", crease: "none" })];
  out.push(wall(TRAY_WALLS.back, FLOOR, TRAY_TOP), wall(TRAY_WALLS.left, FLOOR, TRAY_TOP));
  // a rule engraved across the floor where the fallen chunks gather
  out.push(L(k.lineOnTop([TRAY.x + TRAY_WALL, 26], [TRAY.x + TRAY.w - TRAY_WALL, 26], FLOOR, P), { tone: "faint" }));
  return out.join("");
}
function trayFront() {
  const out = [wall(TRAY_WALLS.right, FLOOR, TRAY_TOP), wall(TRAY_WALLS.front, FLOOR, TRAY_TOP)];
  const yf = TRAY.y + TRAY.d;
  for (const x of [TRAY.x + 18, TRAY.x + TRAY.w - 30]) out.push(S(k.slabOf({ x, y: yf, w: 12, d: 1.6, r: 0.6 }, TRAY_TOP - 3.4, 2, P, 2, 0.3), { tone: "mid" }));
  out.push(frontText(TRAY.x + TRAY.w / 2, yf, TRAY_TOP - 2.2, "PAN · NOT RETRIEVED", 1.7, "lo", "middle"));
  return out.join("");
}

// ---------- the sieve (one group, so it can shake) ----------
const SW = {
  back: { x: SIEVE.x, y: SIEVE.y, w: SIEVE.w, d: SIEVE_WALL, r: 0.6 },
  left: { x: SIEVE.x, y: SIEVE.y, w: SIEVE_WALL, d: SIEVE.d, r: 0.6 },
  right: { x: SIEVE.x + SIEVE.w - SIEVE_WALL, y: SIEVE.y, w: SIEVE_WALL, d: SIEVE.d, r: 0.6 },
  front: { x: SIEVE.x, y: SIEVE.y + SIEVE.d - SIEVE_WALL, w: SIEVE.w, d: SIEVE_WALL, r: 0.6 },
};
const LUG_H = 2.5;
const lugPlan = ([x, y]) => (x < 0 ? { x: x - 3.6, y: y - 4, w: SIEVE.x - x + 3.6, d: 8, r: 0.8 } : { x: SIEVE.x + SIEVE.w, y: y - 4, w: x + 3.6 - SIEVE.x - SIEVE.w, d: 8, r: 0.8 });
const lug = (p) => S(k.slabOf(lugPlan(p), MESH_Z, LUG_H, P, 2, 0.4), { tone: "mid" }) + screws([[p[0], p[1]]], MESH_Z + LUG_H, 0.45);
const SIEVE_Z1 = MESH_Z + SIEVE_H;
function sieveBack() {
  const out = byDepth(POSTS.filter(([x]) => x < 0)).map(lug);
  out.push(wall(SW.back, MESH_Z, SIEVE_Z1), wall(SW.left, MESH_Z, SIEVE_Z1));
  return out.join("");
}
function sieveFront() {
  const out = [wall(SW.right, MESH_Z, SIEVE_Z1), wall(SW.front, MESH_Z, SIEVE_Z1)];
  const yf = SIEVE.y + SIEVE.d;
  // a band round the frame's top, and the screen's tag on the front
  out.push(L(k.sideSeam(SIEVE, SIEVE_Z1 - 1.2, P, 2), { tone: "faint" }));
  const tag = { x: SIEVE.x + 8, y: yf, w: 26, d: 0.5, r: 0.3 };
  out.push(S(k.slabOf(tag, MESH_Z + 0.7, 3.2, P, 1), { tone: "hi", crease: "none" }));
  out.push(frontText(tag.x + 1.4, yf + 0.5, MESH_Z + 3.1, "SCREEN", 1.5, "lo"));
  out.push(frontText(tag.x + 10.4, yf + 0.5, MESH_Z + 3.3, "TOP-K 5", 2.1, "hi", "start", " data-screen"));
  out.push(Dt([at([tag.x + 0.8, yf + 0.5, MESH_Z + 3.3]), at([tag.x + tag.w - 0.8, yf + 0.5, MESH_Z + 3.3])], { size: 0.3 }));
  out.push(frontText(SIEVE.x + 38, yf, MESH_Z + 3.2, "Q 07 / 30", 1.9, "lo"));
  out.push(...byDepth(POSTS.filter(([x]) => x > 0)).map(lug));
  return out.join("");
}

// ---------- the motor ----------
function motor() {
  const out = [];
  out.push(S(k.cylinder(MOTOR.x, MOTOR.y, MOTOR.r + 1.4, DRIVE_H, 1.2, P, 32, 0.3), { tone: "lo" }));
  out.push(S(k.cylinder(MOTOR.x, MOTOR.y, MOTOR.r, DRIVE_H + 1.2, MOTOR.h - 1.2, P, 40, 0.6), { tone: "mid", inner: L(k.knurl(MOTOR.x, MOTOR.y, MOTOR.r, DRIVE_H + 3.2, DRIVE_H + MOTOR.h - 2.2, 30, P, 0), { tone: "faint" }) }));
  for (const z of [DRIVE_H + 3.2, DRIVE_H + MOTOR.h - 2.2]) out.push(L(k.sideArc(MOTOR.x, MOTOR.y, MOTOR.r, z, P, 40), { tone: "faint" }));
  const zt = DRIVE_H + MOTOR.h;
  out.push(L(k.ring(MOTOR.x, MOTOR.y, MOTOR.r - 1.6, zt, P, 32), { tone: "faint" }));
  out.push(S(k.cylinder(MOTOR.x, MOTOR.y, 2.4, zt, 1.4, P, 20, 0.3), { tone: "mid" }));
  out.push(screws(Array.from({ length: 4 }, (_, i) => [MOTOR.x + Math.cos(i * 1.571 + 0.785) * (MOTOR.r - 3.6), MOTOR.y + Math.sin(i * 1.571 + 0.785) * (MOTOR.r - 3.6)]), zt, 0.35));
  // terminal box facing the panel
  out.push(S(k.slabOf({ x: MOTOR.x - 3.5, y: MOTOR.y + MOTOR.r - 1, w: 7, d: 4, r: 0.6 }, DRIVE_H + 4, 6, P, 2, 0.3), { tone: "mid" }));
  return out.join("");
}
const cable = () => k.wireSvg(at([MOTOR.x, MOTOR.y + MOTOR.r + 3, DRIVE_H + 7]), at([MOTOR.x, PANEL.y + 3, PANEL_H]), { tone: "lo", size: 1.1 });

// ---------- the panel ----------
function dial(id, d) {
  const out = [], z = PANEL_H;
  out.push(S(k.cylinder(d.x, d.y, DIAL_R, z, 1.6, P, 40, 0.5), { tone: "mid" }));
  out.push(S(k.cylinder(d.x, d.y, DIAL_R - 1.6, z + 1.6, 0.2, P, 40), { tone: "hi", crease: "none" }));
  const zf = z + 1.8;
  out.push(L(k.onTop(k.circleRing(d.x, d.y, 8.4, 48), zf, P, true), { tone: "faint" }));
  out.push(L(k.onTop(k.circleRing(d.x, d.y, 7.2, 48), zf, P, true), { tone: "faint" }));
  const t = k.radialTicks(d.x, d.y, 8.4, 10, 5, zf, [1.2, 1.2], P, DIAL_FROM, DIAL_SPAN);
  out.push(L(t.minor, { tone: "lo" }), L(t.major, { tone: "mid" }));
  const lbl = (v, text) => { const a = DIAL_FROM + v * DIAL_SPAN; return topText(d.x + Math.sin(a) * 5.6, d.y - Math.cos(a) * 5.6 + 0.6, zf, text, 1.5, "lo", "middle"); };
  out.push(lbl(0, "0"), lbl(0.5, ".5"), lbl(1, "1"));
  out.push(topText(d.x, d.y + 5.2, zf, id === "precision" ? "PRECISION" : "RECALL", 1.5, "mid", "middle"));
  out.push(`<g data-needle="${id}"></g>`);
  return out.join("");
}
function panel() {
  const out = [S(k.slabOf(PANEL, 0, PANEL_H, P, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(PANEL, 2.4, P, 4), { tone: "faint" }) })];
  const z = PANEL_H;
  out.push(frontText(PANEL.x + 4, PANEL.y + PANEL.d, 4.2, "CONTEXT PRECISION / RECALL · RAGAS", 1.9, "lo"));
  // the top-k selector: a knurled knob over three detents
  out.push(L(k.ring(KNOB.x, KNOB.y, 6.2, z, P, 32), { tone: "lo" }));
  for (const kk of KS) {
    const a = KNOB_ANG[kk], sx = Math.sin(a), sy = -Math.cos(a);
    out.push(L(k.lineOnTop([KNOB.x + sx * 6.2, KNOB.y + sy * 6.2], [KNOB.x + sx * 7.6, KNOB.y + sy * 7.6], z, P), { tone: "mid", free: true }));
    out.push(topText(KNOB.x + sx * 9.6, KNOB.y + sy * 9.6 + 0.7, z, String(kk), 1.9, "mid", "middle", ` data-kmark="${kk}"`));
  }
  out.push(topText(KNOB.x, PANEL.y + PANEL.d - 2.2, z, "TOP-K", 1.6, "lo", "middle"));
  // the counters
  for (const [id, x, label] of COUNTS) {
    out.push(S(k.slabOf({ x, y: COUNT_Y - 3, w: 12, d: 6.4, r: 0.6 }, z, 0.4, P, 2), { tone: "lo", crease: "none" }));
    out.push(topText(x + 6, COUNT_Y + 1.6, z + 0.4, "–", 3.2, "hi", "middle", ` data-count="${id}"`));
    out.push(topText(x + 6, COUNT_Y + 7.2, z, label, 1.5, "lo", "middle"));
  }
  out.push(topText(5, COUNT_Y - 5.2, z, "CHUNKS", 1.5, "lo"));
  out.push(L(k.lineOnTop([16, COUNT_Y - 5.7], [47, COUNT_Y - 5.7], z, P), { tone: "faint" }));
  out.push(Dt([at([16, COUNT_Y - 5.7, z]), at([47, COUNT_Y - 5.7, z])], { size: 0.35 }));
  // the shaker lamp
  out.push(L(k.ring(LAMP.x, LAMP.y, 3, z, P, 20), { tone: "lo" }));
  out.push(`<g data-lamp>${S(k.cylinder(LAMP.x, LAMP.y, 2.1, z, 1.1, P, 20), { tone: "mid" })}</g>`);
  out.push(topText(LAMP.x, LAMP.y + 6.6, z, "SHAKE", 1.5, "lo", "middle"));
  out.push(screws(k.corners(PANEL, 2.6), z, 0.4));
  return out.join("");
}
function knob() {
  const z = PANEL_H;
  return S(k.cylinder(KNOB.x, KNOB.y, KNOB.r, z, KNOB.h, P, 36, 0.5), { tone: "mid", inner: L(k.knurl(KNOB.x, KNOB.y, KNOB.r, z + 0.6, z + KNOB.h - 0.6, 32, P, 0), { tone: "faint" }) }) +
    L(k.sideArc(KNOB.x, KNOB.y, KNOB.r, z + 0.6, P, 36), { tone: "faint" }) + L(k.sideArc(KNOB.x, KNOB.y, KNOB.r, z + KNOB.h - 0.6, P, 36), { tone: "faint" }) +
    `<g data-pointer></g>`;
}

// ---------- the start pose: top-k 5, sifted ----------
const K0 = 5;
const fallen0 = TILES.filter((t) => t.rank > K0), caught0 = TILES.filter((t) => t.rank <= K0);
const sortT = (list, f) => [...list].sort((a, b) => k.depthOf([...f(a), 0], P) - k.depthOf([...f(b), 0], P));
const trayLive0 = sortT(fallen0, (t) => t.strip).map((t) => tileSvg(t, t.strip[0], t.strip[1], FLOOR, P, 1)).join("");
const sieveLive0 = sortT(caught0, (t) => t.slot).map((t) => tileSvg(t, t.slot[0], t.slot[1], MESH_Z, P, 1)).join("");
const springs0 = byDepth(POSTS).map(([x, y]) => springSvg(x, y, SPRING_R, POST_TOP + CAP_H, MESH_Z, 4.5, P)).join("");
const s0 = score(K0);
const needle0 = (id) => needleSvg(DIALS[id].x, DIALS[id].y, PANEL_H + 1.8, 7.8, DIAL_FROM + s0[id] * DIAL_SPAN, P);

// ---------- assemble ----------
const part = (id, svg, extra = "") => `<g data-part="${id}"${extra}>${svg}</g>`;
const FIGURE_LABEL = `A laboratory sieve shaker on a bench. A rectangular sieve rides on four springs above a pan, over a drive box with a motor. One benchmark question's 14 nearest chunks lie on the sieve as tiles, numbered by similarity rank and sized by it; the chunks the answer needs are lit. The screen is top-k: it holds the k biggest tiles and the rest fall through into the pan. On a panel in front, a knob chooses top-k 3, 5 or 10, counters show chunks caught, needed and both, and two dial gauges read context precision and context recall.`;

const BODY = [
  plate(),
  drive(),
  ...byDepth(POSTS.filter(([x]) => x < 0)).map((p) => part("springs", post(p))),
  part("tray", trayBack()),
  part("chunks", trayLive0, " data-traylive"),
  part("tray", trayFront()),
  ...byDepth(POSTS.filter(([x]) => x > 0)).map((p) => part("springs", post(p))),
  part("springs", springs0, " data-springs"),
  `<g data-sieve>${part("sieve", sieveBack())}${part("sieve", meshSvg(APERTURE[K0], INNER, MESH_Z, P), " data-mesh")}${part("chunks", sieveLive0, " data-sievelive")}${part("sieve", sieveFront())}</g>`,
  part("springs", motor() + cable()),
  part("panel", panel()),
  part("topk", knob()),
  part("precision", dial("precision", DIALS.precision)),
  part("recall", dial("recall", DIALS.recall)),
];
let svg = k.figureSvg({ width: W, height: H, label: FIGURE_LABEL, body: BODY });
// start pose filled in, so the page (and the thumbnail) reads before any script runs
svg = svg
  .replace('<g data-needle="precision"></g>', `<g data-needle="precision">${needle0("precision")}</g>`)
  .replace('<g data-needle="recall"></g>', `<g data-needle="recall">${needle0("recall")}</g>`)
  .replace("<g data-pointer></g>", `<g data-pointer>${pointerSvg(KNOB.x, KNOB.y, PANEL_H + KNOB.h, KNOB.r - 0.8, KNOB_ANG[K0], P)}</g>`)
  .replace(/(data-count="(caught|needed|both)"[^>]*>)–/g, (m, head, id) => head + s0[id]);

// ---------- parts ----------
const PARTS = [
  { id: "chunks", act: 5, title: "Chunks", fact: "14 nearest chunks · size = similarity rank · lit = needed", text: "One benchmark question's nearest chunks from the help-centre index, as tiles numbered by similarity rank: #1 is the closest match and the biggest tile. The lit ones are the question's known good passages, the chunks the answer needs. Here there are five, and one of them (#12) ranks too low for any top-k on the knob." },
  { id: "sieve", act: 3, title: "The screen: top-k", fact: "the screen holds the k most similar chunks: what's caught is the retrieved context", text: "Retrieval returns the k most similar chunks, so the screen holds the k biggest tiles and lets the rest through. What's left on the screen is the retrieved context, the chunks that go into the prompt. A finer screen, a bigger k, holds more." },
  { id: "tray", act: 10, title: "The pan", fact: "fell through: not retrieved · a lit tile here is a needed chunk retrieval missed", text: "Everything that falls through was not retrieved. A plain tile in the pan is no loss. A lit one is a chunk the answer needed and never got, and that is what context recall counts." },
  { id: "precision", act: 3, title: "Context precision", fact: "needed and caught ÷ caught: how much of what came back was useful", text: "Of the chunks on the screen, the share that were needed. At top-k 3 two of three are needed (0.67); at top-k 10 only four of ten are (0.40). Extra chunks are mostly ones the answer doesn't need, so precision falls as k grows." },
  { id: "recall", act: 10, title: "Context recall", fact: "needed and caught ÷ needed: how much of what was needed came back", text: "Of the chunks the answer needs, the share that made it onto the screen. At top-k 3 two of five (0.40); at top-k 10 four of five (0.80). In the course benchmark, top-k 3 to 10 lifted recall from 0.71 to 0.86, at about 2,000 more prompt tokens per request." },
  { id: "topk", act: 10, title: "Top-k knob", fact: "top-k 3 · 5 · 10, as in the course benchmark", text: "Chooses the screen. The benchmark runs the same 30 questions at top-k 3, 5 and 10 and reports precision, recall, retrieval milliseconds and prompt tokens for each, because a bigger k is never free." },
];

const DATA = {
  P, W, H, TILES, KS, APERTURE, INNER, MESH_Z, FLOOR, POSTS, POST_TOP, CAP_H, SPRING_R, KNOB, KNOB_ANG, DIALS, DIAL_FROM, DIAL_SPAN, PANEL_H, K0,
  scores: Object.fromEntries(KS.map((kk) => [kk, score(kk)])),
  parts: Object.fromEntries(PARTS.map(({ id, act, fact }) => [id, { act, fact }])),
  callAt: {
    sieve: at([SIEVE.x + 1, SIEVE.y + SIEVE.d - 8, SIEVE_Z1]),
    tray: at([TRAY.x + TRAY.w - 10, TRAY.y + TRAY.d, TRAY_TOP - 1]),
    precision: at([DIALS.precision.x - DIAL_R, DIALS.precision.y, PANEL_H + 1.6]),
    recall: at([DIALS.recall.x, DIALS.recall.y + DIAL_R, PANEL_H + 1.6]),
    q: at([SIEVE.x, SIEVE.y + 6, SIEVE_Z1]),
  },
  ez: [at([0, 0, 1])[0] - at([0, 0, 0])[0], at([0, 0, 1])[1] - at([0, 0, 0])[1]],
};

const live = `
${CALLOUT_JS}
${LIVE_FNS}
const D = ${JSON.stringify(DATA)};
const stage = ROOT.querySelector(".iso-stage");
const co = Callouts(stage, D.W, D.H);
const readout = ROOT.querySelector("[data-readout]");
const liveText = ROOT.querySelector("[data-live]");
const items = [...ROOT.querySelectorAll("[data-select]")];
const kBtns = [...ROOT.querySelectorAll("[data-kpick]")];
const siftBtn = ROOT.querySelector("[data-sift]");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const q = (s) => stage.querySelector(s);
const sieveEl = q("[data-sieve]"), meshEl = q("[data-mesh]"), sieveLive = q("[data-sievelive]"), trayLive = q("[data-traylive]"), springsEl = q("[data-springs]");
const needles = { precision: q('[data-needle="precision"]'), recall: q('[data-needle="recall"]') }, pointer = q("[data-pointer]");
const counts = Object.fromEntries([...stage.querySelectorAll("[data-count]")].map((e) => [e.dataset.count, e]));
const kMarks = Object.fromEntries([...stage.querySelectorAll("[data-kmark]")].map((e) => [e.dataset.kmark, e]));
const screenTag = q("[data-screen]"), lamp = q("[data-lamp]");
const groups = [...stage.querySelectorAll("[data-part]")];
const setText = (el, t) => { if (el.textContent !== t) el.textContent = t; };
const setTone = (el, t) => { if (el.getAttribute("data-tone") !== t) el.setAttribute("data-tone", t); };
const setLit = (el, on) => { const s = el.querySelector(".iso-solid") || el; if (on) s.setAttribute("data-lit", ""); else s.removeAttribute("data-lit"); };
const setHtml = (el, key, html) => { if (el._k !== key) { el._k = key; el.innerHTML = html(); } };
const follow = (x, target, rate, dt) => { const nx = target + (x - target) * Math.exp(-rate * dt); return Math.abs(nx - target) < 0.002 ? target : nx; };
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const clamp = (t) => Math.max(0, Math.min(1, t));
const depth = (x, y) => { const p = iso([x, y, 0], D.P); return p[1]; };
function announce(text) { if (liveText.textContent !== text) liveText.textContent = text; }
const f2 = (v) => v.toFixed(2);

// ---------- the sift, as a function of time since it started ----------
const T = { fade: 0.45, pour: 0.5, pourStep: 0.05, pourDur: 0.55, shake0: 1.9, shake1: 3.9, fall0: 2.2, fallStep: 0.13, drop: 0.42, slide: 0.75 };
const fallers = (kk) => D.TILES.filter((t) => t.rank > kk).sort((a, b) => a.d - b.d);
function fallStart(kk) { const m = {}; fallers(kk).forEach((t, j) => { m[t.rank] = T.fall0 + j * T.fallStep; }); return m; }
const END = (kk) => T.fall0 + (D.TILES.length - kk - 1) * T.fallStep + T.drop + T.slide + 0.1;
function shakeAt(t) {
  if (t <= T.shake0 || t >= T.shake1) return 0;
  const u = (t - T.shake0) / (T.shake1 - T.shake0);
  const env = ease(u / 0.2) * ease((1 - u) / 0.25);
  return 1.1 * env * Math.sin((t - T.shake0) * Math.PI * 2 * 6);
}
// where each tile is: on the screen (moving with it) or in the pan
function poseAt(kk, rt, starts) {
  const sieve = [], tray = [];
  for (const t of D.TILES) {
    const p0 = T.pour + T.pourStep * t.slotIx;
    if (rt < p0) continue;
    const u = (rt - p0) / T.pourDur;
    if (u < 1) { sieve.push([t, t.slot[0], t.slot[1], D.MESH_Z + 14 * (1 - u * u), clamp(u / 0.35)]); continue; }
    const f0 = starts[t.rank];
    if (f0 === undefined || rt < f0) { sieve.push([t, t.slot[0], t.slot[1], D.MESH_Z, 1]); continue; }
    const v = (rt - f0) / T.drop;
    if (v < 1) { tray.push([t, t.slot[0], t.slot[1], D.MESH_Z + shakeAt(f0) - (D.MESH_Z - D.FLOOR) * v * v, 1]); continue; }
    const w = ease((rt - f0 - T.drop) / T.slide);
    tray.push([t, t.slot[0] + (t.strip[0] - t.slot[0]) * w, t.slot[1] + (t.strip[1] - t.slot[1]) * w, D.FLOOR, 1]);
  }
  return { sieve, tray };
}
function finalPose(kk) {
  return {
    sieve: D.TILES.filter((t) => t.rank <= kk).map((t) => [t, t.slot[0], t.slot[1], D.MESH_Z, 1]),
    tray: D.TILES.filter((t) => t.rank > kk).map((t) => [t, t.strip[0], t.strip[1], D.FLOOR, 1]),
  };
}
const drawList = (list) => [...list].sort((a, b) => a[3] - b[3] || depth(a[1], a[2]) - depth(b[1], b[2])).map(([t, x, y, z, op]) => tileSvg(t, x, y, z, D.P, op)).join("");
const keyOf = (list) => list.map(([t, x, y, z, op]) => t.rank + ":" + x.toFixed(1) + "," + y.toFixed(1) + "," + z.toFixed(1) + "," + op.toFixed(2)).join("|");

// ---------- state ----------
let kNow = D.K0, kPrev = D.K0, rt = 99, starts = fallStart(D.K0), running = false, selected = null;
const shown = { precision: D.scores[D.K0].precision, recall: D.scores[D.K0].recall };
let knobA = D.KNOB_ANG[D.K0], meshK = D.K0;

function update(dt, calm) {
  let busy = false;
  const end = END(kNow);
  if (running) { rt = calm ? end : rt + dt; if (rt >= end) { rt = end; running = false; announce(sentence()); } busy = true; }
  // tiles: the old sift fades out, the new one is poured, shaken and sifted
  let pose, fadeOld = null;
  if (rt >= end || calm) pose = finalPose(kNow);
  else {
    pose = poseAt(kNow, rt, starts);
    if (rt < T.fade) { const o = 1 - rt / T.fade; const old = finalPose(kPrev); fadeOld = { sieve: old.sieve.map((e) => [e[0], e[1], e[2], e[3], o]), tray: old.tray.map((e) => [e[0], e[1], e[2], e[3], o]) }; }
  }
  const sv = fadeOld ? fadeOld.sieve.concat(pose.sieve) : pose.sieve, tr = fadeOld ? fadeOld.tray.concat(pose.tray) : pose.tray;
  setHtml(sieveLive, keyOf(sv), () => drawList(sv));
  setHtml(trayLive, keyOf(tr), () => drawList(tr));
  // the screen is swapped while the sieve is empty
  const mk = rt < T.fade && !calm ? kPrev : kNow;
  if (mk !== meshK) { meshK = mk; }
  setHtml(meshEl, "m" + meshK, () => meshSvg(D.APERTURE[meshK], D.INNER, D.MESH_Z, D.P));
  const mo = calm || rt >= T.fade + 0.3 ? 1 : rt < T.fade ? 1 - 0.7 * (rt / T.fade) : 0.3 + 0.7 * ((rt - T.fade) / 0.3);
  meshEl.style.opacity = mo >= 0.999 ? "" : mo.toFixed(2);
  setText(screenTag, "TOP-K " + meshK);
  // shake: the sieve rides its springs
  const s = calm ? 0 : shakeAt(rt);
  const tf = Math.abs(s) < 0.005 ? "" : "translate(" + (D.ez[0] * s).toFixed(2) + " " + (D.ez[1] * s).toFixed(2) + ")";
  if (sieveEl._t !== tf) { sieveEl._t = tf; tf ? sieveEl.setAttribute("transform", tf) : sieveEl.removeAttribute("transform"); }
  setHtml(springsEl, "s" + s.toFixed(2), () => D.POSTS.slice().sort((a, b) => depth(a[0], a[1]) - depth(b[0], b[1])).map(([x, y]) => springSvg(x, y, D.SPRING_R, D.POST_TOP + D.CAP_H, D.MESH_Z + s, 4.5, D.P)).join(""));
  setLit(lamp, running && rt > T.shake0 && rt < T.shake1);
  // the knob turns to its detent
  const ka = D.KNOB_ANG[kNow];
  knobA = calm ? ka : follow(knobA, ka, 7, dt);
  if (knobA !== ka) busy = true;
  setHtml(pointer, "p" + knobA.toFixed(3), () => pointerSvg(D.KNOB.x, D.KNOB.y, D.PANEL_H + D.KNOB.h, D.KNOB.r - 0.8, knobA, D.P));
  for (const kk of D.KS) setTone(kMarks[kk], kk === kNow ? "hi" : "mid");
  // the counters and dials read the sift once it's done
  const done = !running;
  const sc = D.scores[done ? kNow : kPrev];
  for (const id of ["precision", "recall"]) {
    shown[id] = calm ? sc[id] : follow(shown[id], sc[id], 3.2, dt);
    if (shown[id] !== sc[id]) busy = true;
    const d = D.DIALS[id];
    setHtml(needles[id], "n" + shown[id].toFixed(4), () => needleSvg(d.x, d.y, D.PANEL_H + 1.8, 7.8, D.DIAL_FROM + shown[id] * D.DIAL_SPAN, D.P));
  }
  setText(counts.caught, done ? String(sc.caught) : "–");
  setText(counts.needed, String(sc.needed));
  setText(counts.both, done ? String(sc.both) : "–");
  return busy;
}

// ---------- words ----------
function sentence() {
  const s = D.scores[kNow];
  return "top-k " + kNow + ": " + s.both + " of " + s.caught + " caught are needed, precision " + f2(s.precision) + "; " + s.both + " of " + s.needed + " needed were caught, recall " + f2(s.recall);
}
function readoutText() {
  if (selected) return D.parts[selected].fact;
  if (running) return "top-k " + kNow + " · sifting…";
  const s = D.scores[kNow];
  return "top-k " + kNow + " · P " + f2(s.precision) + " · R " + f2(s.recall);
}
function labels() {
  const A = D.callAt, s = D.scores[kNow], narrow = stage.clientWidth < 520;
  const put = (id, at, [lx, ly], side, text, more) => co.put(id, { at, dx: lx - at[0], dy: ly - at[1], side, text, ...more });
  co.begin();
  put("q", A.q, [14, 26], "right", narrow ? "question 7 of 30" : "question 7 of 30 · 5 of 14 chunks needed (lit)", { minor: true });
  if (!running) {
    put("sieve", A.sieve, [14, 60], "right", "caught: top " + s.caught + ", " + s.both + " needed", { strong: true });
    const missed = s.missed.map((r) => "#" + r).join(", ");
    put("tray", A.tray, [626, 384], "left", (narrow ? "pan: " : "fell through: ") + (14 - s.caught) + (missed ? (narrow ? " · missed " : ", missed ") + missed : ""), {});
    put("precision", A.precision, [14, 300], "right", "precision " + s.both + "/" + s.caught + " = " + f2(s.precision), { strong: true });
    put("recall", A.recall, [14, 330], "right", "recall " + s.both + "/" + s.needed + " = " + f2(s.recall), { strong: true });
  } else put("sieve", A.sieve, [14, 60], "right", "sifting at top-k " + kNow, { strong: true });
  co.end();
}
function place() { setText(readout, readoutText()); labels(); }
function controls() {
  for (const b of kBtns) b.setAttribute("aria-pressed", String(+b.dataset.kpick === kNow));
  stage.setAttribute("aria-valuenow", String(kNow));
  stage.setAttribute("aria-valuetext", sentence());
}
function setK(kk, quiet) {
  kPrev = running ? kNow : kNow; kNow = kk; rt = 0; running = true; starts = fallStart(kk);
  controls();
  if (!quiet && !touring) announce("sifting at top-k " + kk);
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
const TOUR = [10, 3, 5];
let touring = !still.matches, tourIx = -1, tourClock = 0, idleTimer = 0, visible = false, frame = 0, lastT = 0;
function tourTick(dt) {
  if (running) return;
  tourClock += dt;
  if (tourClock > 4.2) { tourClock = 0; tourIx = (tourIx + 1) % TOUR.length; setK(TOUR[tourIx], true); }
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
    touring = true; tourClock = 0; tourIx = TOUR.indexOf(kNow); go();
  }, 12000);
}
const pick = (kk) => { hold(); setK(kk); };
const step = (dir) => { const i = D.KS.indexOf(kNow) + dir; if (i >= 0 && i < D.KS.length) pick(D.KS[i]); };
new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) go(); }, { rootMargin: "120px 0px" }).observe(stage);
const partAt = (t) => t.closest && t.closest("[data-part]");
stage.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; const g = partAt(e.target); select(g ? g.dataset.part : null); place(); });
stage.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { select(null); place(); } });
stage.addEventListener("click", (e) => { hold(); const g = partAt(e.target); if (!g) { select(null); return place(); } if (e.pointerType !== "mouse") select(selected === g.dataset.part ? null : g.dataset.part); place(); });
stage.addEventListener("keydown", (e) => {
  const keys = { ArrowRight: () => step(1), ArrowUp: () => step(1), ArrowLeft: () => step(-1), ArrowDown: () => step(-1), Home: () => pick(D.KS[0]), End: () => pick(D.KS[D.KS.length - 1]), s: () => pick(kNow), S: () => pick(kNow), " ": () => pick(kNow), Enter: () => pick(kNow), Escape: () => { hold(); select(null); place(); } };
  if (!keys[e.key] || e.metaKey || e.ctrlKey || e.altKey) return;
  e.preventDefault(); keys[e.key]();
});
for (const b of kBtns) b.addEventListener("click", () => pick(+b.dataset.kpick));
siftBtn.addEventListener("click", () => pick(kNow));
for (const item of items) {
  const id = item.dataset.select;
  item.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { hold(); select(id); place(); } });
  item.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { select(null); place(); } });
  const act = () => { hold(); select(id); setK(D.parts[id].act); place(); };
  item.addEventListener("click", act);
  item.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); act(); } });
  item.addEventListener("focus", () => { hold(); select(id); place(); });
  item.addEventListener("blur", () => { select(null); place(); });
}
controls();
update(0, true);
place();
`;

const plateBody = k.plateHtml({
  fig: "Fig 26",
  title: "Retrieval · context precision and recall",
  hint: "← → top-k · S sift · L labels",
  readout: "top-k 5 · P 0.60 · R 0.60",
  keys: [
    { mark: "lit", label: "Lit: chunks the answer needs (the question's known good passages)" },
    { mark: "raised", label: "Tiles numbered and sized by similarity rank; the screen holds the top k" },
  ],
  caption: `The metrics are the ones AI 430 Module 3 scores with Ragas: context precision, how much of what retrieval returned was useful, and context recall, how much of what was needed it returned. The figure counts them plainly, as the lecture defines them; Ragas's own precision also weights each needed chunk by its rank. The question, its 14 chunks and the 5 that are needed are illustrative. The course benchmark runs 30 questions at top-k 3, 5 and 10: going from 3 to 10 lifted recall from 0.71 to 0.86, lowered precision, and added about 15 ms of retrieval and about 2,000 prompt tokens to every request.`,
  body: `<div class="iso-stage" tabindex="0" role="slider" aria-label="Sieve shaker for retrieval metrics. Left and right arrows choose top-k 3, 5 or 10 and sift again; S sifts again; hover or tap a part to read about it." aria-valuemin="3" aria-valuemax="10" aria-valuenow="5" aria-valuetext="top-k 5">${svg}${calloutLayer(W, H)}</div>
<div class="pc-controls"><span class="pc-group">top-k ${KS.map((kk) => `<button type="button" class="pc-btn" data-kpick="${kk}" aria-pressed="${kk === K0}">${kk}</button>`).join("")}</span><button type="button" class="pc-btn" data-sift aria-keyshortcuts="S">Sift again</button><span class="pc-right"></span>${LABELS_BUTTON}${EXPAND_BUTTON}<span class="pc-live" aria-live="polite" data-live></span></div>`,
});

const html = embedHtml({
  slug: "retrieval-sieve",
  plate: plateBody,
  parts: partsHtml(PARTS, { tip: "Point at a part, or focus it, to find it in the figure. Click or press Enter to sift at a top-k that shows it." }),
  css: CALLOUT_CSS,
  task: "Sift at top-k 3, then at 10. Which dial rose and which fell? Then find the lit tile that stays in the pan at every setting: what does it do to recall?",
  live,
});
page("retrieval-sieve", html, {
  title: "Anatomy of retrieval metrics",
  lede: "A sieve shaker for one benchmark question: the screen is top-k, the lit chunks are the ones the answer needs, and two dials read context precision and context recall as you change the screen.",
  credit: `From AI 430 Module 3, Observability (City University of Seattle, CC BY 4.0): the Ragas metrics and the retrieval benchmark in Part 3, RAG performance.`,
});
