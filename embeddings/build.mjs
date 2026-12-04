// Anatomy of embeddings: text becomes a list of numbers, and similar meanings land close together.
//
// A meaning table on a bench. An encoder at the back left reads a phrase card and shows the first
// numbers of its vector on a window of bars; the phrase leaves as a marble and drops into its own
// hollow on the table. The table holds fourteen store cards, each a marble in the hollow nearest
// its place on a 2-D map of the 768-number space, with its short name engraved beside it. The k
// nearest cards light up and are joined to the question on the table; a cosine gauge on the right
// shows the angle between the question's vector and the chosen card's. A switch on the bench swaps
// the meaning scorer for the RAG figure's word-count scorer: the marbles stay where they are, but
// the lit ones jump to whichever cards share words, or none.
//
// Numbers: real. embed.mjs embedded every text offline with nomic-embed-text (run locally in
// Ollama) and saved the cosines, the first 12 numbers of each vector and a 2-D MDS map in
// space.json. Word-count scores come from rag-pipeline/model.mjs, the AI 410 simulator's code.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { k, EXPAND_BUTTON, embedHtml, partsHtml, page } from "../tools/embed.mjs";
import * as G from "../tools/anatomy/kit/lathe.mjs";
import { calloutLayer, CALLOUT_CSS, CALLOUT_JS, LABELS_BUTTON } from "../tools/callouts.mjs";
import { vec, cos, toks } from "../rag-pipeline/model.mjs";

const SPACE = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "space.json"), "utf8"));
const CARDS = SPACE.cards, DROPS = SPACE.drops;
// short names engraved on the table (the full card text is in the list under the figure)
const TAGS = ["30-day returns", "refund to payment", "final sale", "5–7 day shipping", "track your order", "customs fees", "defect warranty", "proof of purchase", "2P tent", "rainfly", "sleeping bags", "55L back panel", "hydration sleeve", "hip belt pockets"];
const r2 = (x) => Math.round(x * 100) / 100;
const WORD = DROPS.map((d) => { const q = vec(d.text); return CARDS.map((c) => r2(cos(q, vec(c.text)))); });
const WORD_TOKS = DROPS.map((d) => toks(d.text));
const CARD_TOKS = CARDS.map((c) => toks(c.text));

// ---------- world ----------
const W = 640, H = 450;
const PLATE = { x: -206, y: -100, w: 384, d: 196, r: 9 };
const PLATE_H = 9, FOOT_H = 5;
const TABLE = { x: -112, y: -92, w: 212, d: 172, r: 5 };
const TZ = 14;
const FIELD = k.insetPlan(TABLE, 9);
const GAP = 10;
const COLS = Math.floor(FIELD.w / GAP), ROWS = Math.floor(FIELD.d / GAP);
const GX0 = FIELD.x + (FIELD.w - (COLS - 1) * GAP) / 2, GY0 = FIELD.y + (FIELD.d - (ROWS - 1) * GAP) / 2;
const MR = 3.4; // marble radius
const MZ = TZ + MR * 0.62; // marble centre, sitting in a hollow
const HOLLOW = 3.1;
const SCALE = 300; // world units per unit of the 2-D map, the same on both axes
const MID = [FIELD.x + FIELD.w / 2, FIELD.y + FIELD.d / 2];

const ENC = { x: -196, y: -84, w: 56, d: 44, r: 2 };
const ENC_H = 44;
const SPOUT = { x: ENC.x + ENC.w, y: ENC.y + 18, w: 18, d: 8, r: 0.8 };
const SPOUT_Z = 28;
const SPOUT_END = [SPOUT.x + SPOUT.w - 3, SPOUT.y + SPOUT.d / 2, SPOUT_Z + 2 + MR];
const BARS = 12, BAR_Z0 = 17, BAR_MAX = 9;
const barX = (i) => ENC.x + 7 + i * 3.8;
const KNOB = [-168, 22], KNOB_R = 6, KNOB_Z = 8.5;
const K_STOPS = [1, 2, 3, 4, 5].map((n) => Math.PI * (0.62 + (n - 3) * 0.2));
const SWITCH = { x: -184, y: 56, w: 34, d: 10, r: 1.4 };
const GAUGE = [140, 18], GAUGE_R = 30, GAUGE_Z = 12;
const gaugeA = (theta) => Math.PI * 0.15 - theta; // plan angle of a hand at angle theta (radians)

const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), [ENC.x, ENC.y, ENC_H + 4], [ENC.x + ENC.w, ENC.y, ENC_H + 4]],
  W, H, { pad: 16, azimuth: 44 },
);

const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const Dt = (points, style) => k.dotsSvg(points, style);
const depth = (x, y, z = 0) => k.depthOf([x, y, z], P);
const screws = (list, z, size = 0.45) => Dt(list.map(([x, y]) => at([x, y, z])), { size });
const topText = (x, y, z, text, size, tone = "mid", anchor = "start", extra = "") => k.faceTextSvg(k.topMatrix([x, y], z, P, "x"), text, { size, tone, anchor }).replace("<text", `<text${extra}`);
const frontText = (x, y, z, text, size, tone = "mid", anchor = "start", extra = "") => k.faceTextSvg(k.sideMatrix([x, y], z, P, "left"), text, { size, tone, anchor }).replace("<text", `<text${extra}`);
const marble = (c, style) => S(G.sphereOf(c, MR, P), style);

// ---------- placing the map on the table ----------
const hole = (c, r) => [GX0 + c * GAP, GY0 + r * GAP];
const toTable = ([mx, my]) => [MID[0] + mx * SCALE, MID[1] - my * SCALE];
const taken = new Set();
const snap = (p, ok = () => true) => {
  let best = null, bd = Infinity;
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
    const key = c + "," + r;
    if (taken.has(key) || !ok(hole(c, r))) continue;
    const d = Math.hypot(hole(c, r)[0] - p[0], hole(c, r)[1] - p[1]);
    if (d < bd) { bd = d; best = key; }
  }
  return best.split(",").map(Number);
};
const SEATS = CARDS.map((c) => { const [ci, ri] = snap(toTable(c.xy)); taken.add(ci + "," + ri); return hole(ci, ri); });

// engraved names: try right, left, below, above; keep clear of marbles and other names
const TAG_SIZE = 3.1, SCORE_SIZE = 2.6;
const textW = (s, size) => s.length * size * 0.62;
const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.d && b.y < a.y + a.d;
const boxesOf = [];
const marbleBox = ([x, y]) => ({ x: x - MR - 2.4, y: y - MR - 2.4, w: 2 * MR + 4.8, d: 2 * MR + 4.8 });
const LABELS = SEATS.map(([x, y], i) => {
  const w = Math.max(textW(TAGS[i], TAG_SIZE), textW("cos 0.00", SCORE_SIZE)) + 2.4, h = 8;
  const mk = (anchor, bx, by) => ({ anchor, tx: anchor === "start" ? bx + 1.2 : anchor === "end" ? bx + w - 1.2 : bx + w / 2, ty: by + 3.4, box: { x: bx, y: by, w, d: h } });
  const tries = [
    mk("start", x + MR + 1.4, y - 3.4),
    mk("end", x - MR - 1.4 - w, y - 3.4),
    mk("middle", x - w / 2, y + MR + 1),
    mk("middle", x - w / 2, y - MR - 1 - h),
  ];
  const inField = (b) => b.x > FIELD.x && b.x + b.w < FIELD.x + FIELD.w && b.y > FIELD.y && b.y + b.d < FIELD.y + FIELD.d;
  const ok = (t) => inField(t.box) && !SEATS.some((s, j) => j !== i && overlap(t.box, marbleBox(s))) && !boxesOf.some((b) => overlap(t.box, b));
  const pick = tries.find(ok) || tries[0];
  if (!tries.find(ok)) console.warn("label crowded:", TAGS[i]);
  boxesOf.push(pick.box);
  return pick;
});
// the phrases' own hollows: nearest free hollow whose marble clears every name
const DROP_SEATS = DROPS.map((d) => hole(...snap(toTable(d.xy), (h) => !boxesOf.some((b) => overlap(k.insetPlan({ ...marbleBox(h), r: 0 }, -1.6), b)))));

// ---------- bench plate ----------
function plate() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
  for (const [x, y] of k.corners(PLATE, 22).sort((a, b) => depth(...a) - depth(...b))) {
    out.push(S(k.cylinder(x, y, 8, -PLATE_H - FOOT_H, 1.6, P, 28), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 6, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, P, 28), { tone: "mid" }));
  }
  out.push(S(k.slabOf(PLATE, -PLATE_H, PLATE_H, P, 8, 1.4), { tone: "mid", inner: L(k.sideSeam(PLATE, -3, P, 8), { tone: "faint" }) }));
  out.push(L(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: "lo" }));
  const corners = k.corners(PLATE, 11);
  out.push(L(corners.map(([x, y]) => k.ring(x, y, 2.3, 0, P, 16)).join(""), { tone: "lo" }));
  out.push(Dt(corners.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
  // label plate, front left
  const label = { x: -196, y: 74, w: 62, d: 15, r: 1.2 };
  out.push(S(k.slabOf(label, 0, 0.8, P, 3), { tone: "mid", crease: "none" }));
  out.push(L(k.planOutline(k.insetPlan(label, 1.6), 0.8, P, 3), { tone: "faint" }));
  out.push(topText(label.x + 5, label.y + 6.4, 0.8, "MEANING TABLE · 768 → 2", 3.1, "mid"));
  out.push(L([[10, 40], [12.4, 24]].map(([dy, len]) => k.lineOnTop([label.x + 5, label.y + dy], [label.x + 5 + len, label.y + dy], 0.8, P)).join(""), { tone: "lo", free: true }));
  out.push(screws([[label.x + 2.6, label.y + 2.6], [label.x + label.w - 2.6, label.y + label.d - 2.6]], 0.8, 0.4));
  return out.join("");
}

// ---------- the encoder ----------
function encoder() {
  const out = [S(k.slabOf({ ...ENC, x: ENC.x - 3, y: ENC.y - 3, w: ENC.w + 6, d: ENC.d + 6 }, 0, 2, P, 3, 0.4), { tone: "lo" })];
  out.push(S(k.slabOf(ENC, 2, ENC_H - 2, P, 4, 0.8), { tone: "mid", inner: L(k.sideSeam(ENC, ENC_H - 6, P, 4), { tone: "faint" }) + L(k.sideSeam(ENC, 6, P, 4), { tone: "faint" }) }));
  const fy = ENC.y + ENC.d;
  // the window of bars on the front face: a frame, a zero line, and twelve bar slots
  const wx0 = ENC.x + 4, wx1 = ENC.x + ENC.w - 4, wz0 = BAR_Z0 - BAR_MAX - 1.5, wz1 = BAR_Z0 + BAR_MAX + 1.5;
  out.push(`<path class="iso-fill" data-tone="window" d="${k.pathOf([at([wx0, fy, wz0]), at([wx1, fy, wz0]), at([wx1, fy, wz1]), at([wx0, fy, wz1])], true)}"/>`);
  out.push(L(k.pathOf([at([wx0, fy, wz0]), at([wx1, fy, wz0]), at([wx1, fy, wz1]), at([wx0, fy, wz1]), at([wx0, fy, wz0])]), { tone: "mid" }));
  out.push(L(k.pathOf([at([wx0, fy, BAR_Z0]), at([wx1, fy, BAR_Z0])]), { tone: "faint" }));
  out.push(`<g data-bars></g>`);
  out.push(frontText(wx0, fy, wz1 + 3.6, "", 2.8, "mid", "start", " data-barlabel"));
  out.push(frontText(wx1, fy, wz0 - 3.4, "", 2.6, "mid", "end", " data-barnote"));
  out.push(frontText(ENC.x + 4, fy, ENC_H - 2.4, "ENCODER", 3.2, "hi"));
  out.push(frontText(ENC.x + ENC.w - 4, fy, ENC_H - 2.4, "", 2.8, "mid", "end", " data-encname"));
  out.push(Dt([at([ENC.x + 2, fy, 4]), at([ENC.x + ENC.w - 2, fy, 4]), at([ENC.x + 2, fy, ENC_H - 4]), at([ENC.x + ENC.w - 2, fy, ENC_H - 4])], { size: 0.4 }));
  // the feed slot on top, and the phrase card standing in it
  const slot = { x: ENC.x + 6, y: ENC.y + 20, w: ENC.w - 12, d: 3, r: 0.6 };
  out.push(L(k.planOutline(slot, ENC_H, P, 2), { tone: "hi" }));
  out.push(screws(k.corners(ENC, 3), ENC_H, 0.45));
  // the busy lamp
  out.push(S(k.cylinder(ENC.x + ENC.w - 7, ENC.y + 8, 2.8, ENC_H, 0.7, P, 20), { tone: "mid" }));
  out.push(`<g data-busy>${S(k.cylinder(ENC.x + ENC.w - 7, ENC.y + 8, 1.9, ENC_H + 0.7, 1.4, P, 18), { tone: "hi" })}</g>`);
  return out.join("");
}
function phraseCard() {
  // a card standing upright in the feed slot (in the x-z plane), with the phrase on its face
  const x0 = ENC.x + 7, x1 = ENC.x + ENC.w - 7, y = ENC.y + 21.5, z0 = ENC_H - 1, z1 = ENC_H + 19;
  const card = k.extrude([[x0, y], [x1, y], [x1, y + 0.8], [x0, y + 0.8]], z0, z1 - z0, P);
  const inner = frontText(x0 + 2, y + 0.8, z1 - 4.6, "", 3.2, "hi", "start", ` data-qline="0"`) + frontText(x0 + 2, y + 0.8, z1 - 9.2, "", 3.2, "hi", "start", ` data-qline="1"`) + frontText(x0 + 2, y + 0.8, z0 + 4, "", 2.6, "mid", "start", " data-tokline");
  return S(card, { tone: "hi", inner });
}
function spout() {
  const out = [S(k.slabOf(SPOUT, SPOUT_Z, 2, P, 2, 0.3), { tone: "mid" })];
  // the side rails of the trough
  for (const y of [SPOUT.y, SPOUT.y + SPOUT.d - 1]) out.push(S(k.slabOf({ x: SPOUT.x, y, w: SPOUT.w, d: 1, r: 0.3 }, SPOUT_Z + 2, 2.2, P, 1), { tone: "mid" }));
  out.push(screws([[SPOUT.x + 2, SPOUT.y + SPOUT.d / 2]], SPOUT_Z + 2, 0.4));
  return out.join("");
}

// ---------- the k knob and the scorer switch ----------
function kKnob() {
  const [cx, cy] = KNOB;
  const out = [S(k.cylinder(cx, cy, KNOB_R + 6.4, 0, 3, P, 40), { tone: "mid" })];
  out.push(L(k.ring(cx, cy, KNOB_R + 5, 3, P, 40), { tone: "faint" }));
  const ticks = K_STOPS.map((a) => k.lineOnTop([cx + Math.cos(a) * (KNOB_R + 1), cy + Math.sin(a) * (KNOB_R + 1)], [cx + Math.cos(a) * (KNOB_R + 5), cy + Math.sin(a) * (KNOB_R + 5)], 3, P));
  out.push(L(ticks.join(""), { tone: "mid", free: "start" }));
  K_STOPS.forEach((a, i) => out.push(topText(cx + Math.cos(a) * (KNOB_R + 8.4), cy + Math.sin(a) * (KNOB_R + 8.6) + 1.2, 0, String(i + 1), 3, "mid", "middle")));
  out.push(S(k.cylinder(cx, cy, KNOB_R, 3, KNOB_Z - 3, P, 32), { tone: "hi" }));
  out.push(L(k.knurl(cx, cy, KNOB_R, 3, KNOB_Z, 28, P), { tone: "lo" }));
  out.push(`<path class="iso-line" data-tone="lit" data-kpointer data-free="both" d="" style="stroke-width:1.1"/>`);
  out.push(Dt([at([cx, cy, KNOB_Z])], { size: 0.55, tone: "hi" }));
  out.push(topText(cx - KNOB_R - 9, cy + KNOB_R + 8, 0, "NEAREST k", 3, "mid"));
  return out.join("");
}
function scorerSwitch() {
  const out = [S(k.slabOf(SWITCH, 0, 2.4, P, 3, 0.4), { tone: "mid" })];
  const slot = { x: SWITCH.x + 4, y: SWITCH.y + SWITCH.d / 2 - 1, w: SWITCH.w - 8, d: 2, r: 0.8 };
  out.push(L(k.planOutline(slot, 2.4, P, 2), { tone: "lo" }));
  out.push(topText(SWITCH.x + 2, SWITCH.y - 1.6, 0, "MEANING", 2.9, "mid"));
  out.push(topText(SWITCH.x + SWITCH.w - 2, SWITCH.y - 1.6, 0, "WORDS", 2.9, "mid", "end"));
  out.push(screws([[SWITCH.x + 2, SWITCH.y + SWITCH.d / 2], [SWITCH.x + SWITCH.w - 2, SWITCH.y + SWITCH.d / 2]], 2.4, 0.4));
  return out.join("");
}
const LEVER_X = [SWITCH.x + 6, SWITCH.x + SWITCH.w - 6];
function lever() {
  const x = LEVER_X[0], y = SWITCH.y + SWITCH.d / 2;
  return S(k.slabOf({ x: x - 2.4, y: y - 2.4, w: 4.8, d: 4.8, r: 1.2 }, 2.4, 1.4, P, 3), { tone: "mid" }) + S(k.cylinder(x, y, 1.1, 3.8, 3.6, P, 16), { tone: "mid" }) + S(k.cylinder(x, y, 2, 7.4, 2.4, P, 20), { tone: "hi" });
}

// ---------- the table ----------
function table() {
  const out = [S(k.slabOf(TABLE, 0, TZ, P, 6, 1), { tone: "mid", inner: L(k.sideSeam(TABLE, 3, P, 6), { tone: "faint" }) + L(k.sideSeam(TABLE, TZ - 3, P, 6), { tone: "faint" }) })];
  out.push(L(k.planOutline(FIELD, TZ, P, 4), { tone: "lo" }));
  out.push(L(k.planOutline(k.insetPlan(TABLE, 3), TZ, P, 5), { tone: "faint" }));
  // the grid of hollows: an outer rim and a smaller ring for the dip
  const rims = [], dips = [];
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) { const [x, y] = hole(c, r); rims.push(k.ring(x, y, HOLLOW, TZ, P, 18)); dips.push(k.ring(x, y + 0.5, HOLLOW * 0.5, TZ, P, 12)); }
  out.push(L(rims.join(""), { tone: "faint" }));
  out.push(L(dips.join(""), { tone: "faint" }));
  // a ruler along the front edge: one major tick per hollow column, hanging from the field's edge
  const ry = FIELD.y + FIELD.d;
  out.push(L(k.lineOnTop([FIELD.x, ry + 3], [FIELD.x + FIELD.w, ry + 3], TZ, P), { tone: "lo", free: "both" }));
  out.push(screws(k.corners(TABLE, 3.4), TZ, 0.45));
  out.push(topText(TABLE.x + TABLE.w - 5, TABLE.y + TABLE.d - 2.4, TZ, "a 2-D map of 768 dimensions · no axes", 2.8, "mid", "end"));
  out.push(topText(TABLE.x + 5, TABLE.y + TABLE.d - 2.4, TZ, "nomic-embed-text", 2.8, "mid"));
  // names and score slots
  LABELS.forEach((l, i) => {
    const z = TZ + 0.5;
    out.push(S(k.slabOf({ ...l.box, r: 0.8 }, TZ, 0.5, P, 3), { tone: "mid", crease: "none" }));
    out.push(topText(l.tx, l.ty, z, TAGS[i], TAG_SIZE, "mid", l.anchor, ` data-tag="${i}"`));
    out.push(topText(l.tx, l.ty + 3.4, z, "", SCORE_SIZE, "hi", l.anchor, ` data-score="${i}"`));
  });
  return out.join("");
}
function gauge() {
  const [cx, cy] = GAUGE;
  const out = [S(k.cylinder(cx, cy, GAUGE_R + 3, 0, 3, P, 48), { tone: "lo" })];
  out.push(S(k.cylinder(cx, cy, GAUGE_R, 3, GAUGE_Z - 3, P, 48, 0.6), { tone: "mid", inner: L(k.sideArc(cx, cy, GAUGE_R, 6, P, 40), { tone: "faint" }) }));
  const z = GAUGE_Z;
  out.push(L(k.ring(cx, cy, GAUGE_R - 2, z, P, 48), { tone: "faint" }));
  // the scale: cosine values at their angles, 1 at 0°, 0 at 90°
  const majors = [1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.3, 0], named = [1, 0.9, 0.7, 0.5, 0];
  const minor = [], major = [];
  for (let d = 0; d <= 90; d += 5) { const a = gaugeA((d * Math.PI) / 180); minor.push(k.lineOnTop([cx + Math.cos(a) * (GAUGE_R - 5), cy + Math.sin(a) * (GAUGE_R - 5)], [cx + Math.cos(a) * (GAUGE_R - 2), cy + Math.sin(a) * (GAUGE_R - 2)], z, P)); }
  for (const c of majors) { const a = gaugeA(Math.acos(c)); major.push(k.lineOnTop([cx + Math.cos(a) * (GAUGE_R - 8), cy + Math.sin(a) * (GAUGE_R - 8)], [cx + Math.cos(a) * (GAUGE_R - 2), cy + Math.sin(a) * (GAUGE_R - 2)], z, P)); }
  out.push(L(minor.join(""), { tone: "lo", free: "start" }));
  out.push(L(major.join(""), { tone: "mid", free: "start" }));
  for (const c of named) { const a = gaugeA(Math.acos(c)); out.push(topText(cx + Math.cos(a) * (GAUGE_R - 11), cy + Math.sin(a) * (GAUGE_R - 11) + 1, z, c === 1 ? "1" : c === 0 ? "0" : String(c).slice(1), 3, "mid", "middle")); }
  out.push(topText(cx - 4, cy + 13, z, "cos θ", 3.6, "hi", "middle"));
  out.push(topText(cx - 4, cy + 17.6, z, "of the two vectors", 2.5, "mid", "middle"));
  // the question's hand (fixed, along θ = 0) and the card's hand (moves)
  const a0 = gaugeA(0);
  out.push(L(k.lineOnTop([cx, cy], [cx + Math.cos(a0) * (GAUGE_R - 9), cy + Math.sin(a0) * (GAUGE_R - 9)], z + 0.6, P), { tone: "mid" }));
  out.push(`<path class="iso-line" data-tone="lit" data-hand d="" style="stroke-width:1.2"/>`);
  out.push(`<g data-handtip>${Dt([[0, 0]], { size: 0.7, tone: "hi" })}</g>`);
  out.push(Dt([at([cx + Math.cos(a0) * (GAUGE_R - 9), cy + Math.sin(a0) * (GAUGE_R - 9), z + 0.6])], { size: 0.6, tone: "mid" }));
  out.push(S(k.cylinder(cx, cy, 2.4, z, 1.4, P, 24), { tone: "hi" }));
  out.push(Dt([at([cx, cy, z + 1.4])], { size: 0.5, tone: "mid" }));
  out.push(screws([[cx - GAUGE_R - 1.4, cy], [cx + GAUGE_R + 1.4, cy], [cx, cy - GAUGE_R - 1.4], [cx, cy + GAUGE_R + 1.4]], 3, 0.4));
  return out.join("");
}

// ---------- marbles and links ----------
function cardMarbles() {
  const order = SEATS.map((s, i) => i).sort((a, b) => depth(...SEATS[a]) - depth(...SEATS[b]));
  return order.map((i) => `<g data-part="cards" data-card="${i}">${marble([...SEATS[i], MZ], { tone: "mid" })}</g>`).join("");
}
const LINK_SLOTS = 5;
function links() {
  return Array.from({ length: LINK_SLOTS }, (_, i) => `<g data-link="${i}"><path class="iso-line" data-tone="hi" d="" style="stroke-width:.9"/>${Dt([[0, 0], [0, 0]], { size: 0.75, tone: "hi" })}</g>`).join("");
}
const Q_HOME = [...DROP_SEATS[0], MZ];
function questionMarble() {
  return `<g data-part="question" data-qmarble>${marble(Q_HOME, { tone: "lit" })}</g>`;
}
function landRing() {
  return `<g data-land>${L(k.ring(Q_HOME[0], Q_HOME[1], HOLLOW + 1.6, TZ, P, 24), { tone: "hi" })}</g>`;
}

// ---------- assemble ----------
const part = (id, svg, extra = "") => `<g data-part="${id}"${extra}>${svg}</g>`;
const FIGURE_LABEL = "A meaning table on a bench. At the back left an encoder holds a phrase card in its feed slot and shows the first twelve numbers of the phrase's vector as bars in a window; a spout leads from it to a large table covered in a grid of hollows. Fourteen marbles sit in the hollows, one per store card, with short names engraved beside them: returns, refund and final sale together; shipping, tracking and customs together; warranty and proof of purchase; tent, rainfly, sleeping bags and the backpack's parts. The phrase drops out as a lit marble into its own hollow, the k nearest cards light up and are joined to it, and a cosine gauge at the right shows the angle between the two vectors. A k knob and a meaning or words switch sit at the front left.";

const BODY = [
  plate(),
  part("encoder", encoder() + spout()),
  part("phrase", phraseCard()),
  part("knob", kKnob()),
  part("switch", scorerSwitch() + `<g data-lever>${lever()}</g>`),
  part("table", table()),
  part("gauge", gauge()),
  `<g data-links>${links()}</g>`,
  landRing(),
  cardMarbles(),
  questionMarble(),
];
const svg = k.figureSvg({ width: W, height: H, label: FIGURE_LABEL, body: BODY });

// ---------- parts ----------
const PARTS = [
  { id: "phrase", title: "Phrase card", fact: "text in · any length, one vector out", text: "The text being embedded: a word, a phrase or a whole question. Choose one under the figure (Q steps through them). The page cannot embed new text by itself, because the model isn't running here: every vector was computed offline and saved." },
  { id: "encoder", title: "Encoder", fact: "embedding model · text → 768 numbers", text: "An embedding model (here nomic-embed-text, run locally) reads the text and writes a vector: a list of 768 numbers. The window shows the first 12 of them. No single number means “refund” or “tent”; meaning is spread across all 768, and only the pattern as a whole can be compared. In word mode the window shows the word-count vector instead: one slot per word, most of them zero." },
  { id: "table", title: "Meaning table", fact: "2-D map · positions from MDS, distances only rough", text: "768 dimensions can't be drawn, so the table is a squashed map: the positions were chosen (by MDS) to keep the distances between all 24 texts as close as two dimensions allow. Close on the table usually means close in meaning, but the map bends some distances (its stress is " + SPACE.stress + "), so the lit marbles always come from the full 768-number cosine, not from distance on the table. The table has no axes: left, right, front and back mean nothing by themselves." },
  { id: "cards", title: "Store cards", fact: "14 cards · embedded once, stored with their text", text: "Short lines from the RAG figure's store documents (returns, shipping, warranty, tents, backpacks). Each was embedded once, like the chunks in a vector store, and sits in the hollow nearest its place on the map. Cards about the same thing land together, though no one told the model which cards belong together." },
  { id: "question", title: "Question marble", fact: "the query · embedded the same way", text: "The phrase's vector, dropped into its own hollow. It must be embedded by the same model as the cards, or the numbers can't be compared. The k nearest cards by cosine light up and are joined to it." },
  { id: "gauge", title: "Cosine gauge", fact: "cos θ · 1 = same direction, 0 = unrelated", text: "Cosine similarity compares the direction of two vectors, not their length: it is the cosine of the angle between them. Same direction reads 1, at right angles 0. The fixed hand is the question; the lit hand is the top card (or the card you point at). Real embedding scores sit in a narrow band (here about 0.6 to 0.9), so read them by rank, not as percentages." },
  { id: "knob", title: "k knob", fact: "k · how many nearest cards to return", text: "How many of the nearest cards come back. A RAG pipeline would put these k cards into the prompt. Turn it up and the farther cards join; with meaning, they usually still belong to the same subject." },
  { id: "switch", title: "Scorer switch", fact: "meaning or words · same cards, same table", text: "Words swaps in the RAG figure's word-count scorer (the AI 410 simulator's): each text becomes a count of its words, with stop words dropped and a short hand-made synonym list, and the score is the cosine of the counts. The marbles stay where meaning put them; only the lit ones change. Try “Can I send back a worn jacket?”: words lights the backpack's back panel, meaning lights the return policy." },
];

const DATA = {
  P, tags: TAGS, cards: CARDS.map((c) => ({ text: c.text, doc: c.doc, toks: [] })), cardToks: CARD_TOKS,
  drops: DROPS.map((d, j) => ({ text: d.text, head: d.head, cos: d.cos, word: WORD[j], toks: WORD_TOKS[j], seat: DROP_SEATS[j] })),
  seats: SEATS, labels: LABELS.map((l) => ({ anchor: l.anchor })), mz: MZ, tz: TZ, mr: MR, qHome: Q_HOME, spout: SPOUT_END,
  bars: Array.from({ length: BARS }, (_, i) => barX(i)), barZ0: BAR_Z0, barMax: BAR_MAX, barY: ENC.y + ENC.d, encName: "nomic-embed-text",
  knob: KNOB, knobR: KNOB_R, knobZ: KNOB_Z, kStops: K_STOPS, lever: LEVER_X, leverY: SWITCH.y + SWITCH.d / 2,
  gauge: GAUGE, gaugeR: GAUGE_R, gaugeZ: GAUGE_Z + 0.6,
  parts: Object.fromEntries(PARTS.map(({ id, fact }) => [id, { fact }])),
  dims: SPACE.dims, stress: SPACE.stress,
  // anchors for the readable labels, in SVG units
  W, H,
  callAt: {
    encoder: at([ENC.x + ENC.w / 2, ENC.y + ENC.d, ENC_H]),
    bars: at([barX(BARS - 1) + 2, ENC.y + ENC.d, BAR_Z0 + BAR_MAX * 0.6]),
    gauge: at([GAUGE[0], GAUGE[1] - GAUGE_R * 0.4, GAUGE_Z]),
  },
};
const unit = (v) => { const o = at([0, 0, 0]); const p = at(v); return [p[0] - o[0], p[1] - o[1]]; };
DATA.EX = unit([1, 0, 0]); DATA.EY = unit([0, 1, 0]); DATA.EZ = unit([0, 0, 1]);

const live = `
const D = ${JSON.stringify(DATA)};
${CALLOUT_JS}
const stage = ROOT.querySelector(".iso-stage");
const readout = ROOT.querySelector("[data-readout]");
const liveText = ROOT.querySelector("[data-live]");
const pick = ROOT.querySelector("[data-pick]");
const kMinus = ROOT.querySelector("[data-kminus]"), kPlus = ROOT.querySelector("[data-kplus]"), kVal = ROOT.querySelector("[data-kval]");
const modeButton = ROOT.querySelector("[data-mode]");
const nextButton = ROOT.querySelector("[data-nextq]");
const rankEl = ROOT.querySelector("[data-rank]");
const vecEl = ROOT.querySelector("[data-vec]");
const whyEl = ROOT.querySelector("[data-why]");
const items = [...ROOT.querySelectorAll("[data-select]")];
const still = matchMedia("(prefers-reduced-motion: reduce)");
const $$ = (sel) => [...stage.querySelectorAll(sel)];
const byIdx = (sel, key) => $$(sel).sort((a, b) => a.dataset[key] - b.dataset[key]);
const cardEls = byIdx("[data-card]", "card");
const tagEls = byIdx("[data-tag]", "tag");
const scoreEls = byIdx("[data-score]", "score");
const linkEls = byIdx("[data-link]", "link");
const qEl = stage.querySelector("[data-qmarble]");
const landEl = stage.querySelector("[data-land]");
const qlines = byIdx("[data-qline]", "qline");
const tokLine = stage.querySelector("[data-tokline]");
const barsEl = stage.querySelector("[data-bars]");
const barLabel = stage.querySelector("[data-barlabel]"), barNote = stage.querySelector("[data-barnote]");
stage.querySelector("[data-encname]").textContent = D.encName;
const kPointer = stage.querySelector("[data-kpointer]");
const leverEl = stage.querySelector("[data-lever]");
const handEl = stage.querySelector("[data-hand]");
const handTip = stage.querySelector("[data-handtip] circle");
const busyEl = stage.querySelector("[data-busy] .iso-solid");
const groups = $$("[data-part]");
const co = Callouts(stage, D.W, D.H);

const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const clamp01 = (t) => Math.max(0, Math.min(1, t));
const shift = (dx, dy, dz) => [D.EX[0] * dx + D.EY[0] * dy + D.EZ[0] * dz, D.EX[1] * dx + D.EY[1] * dy + D.EZ[1] * dz];
const setT = (el, [x, y]) => { const t = Math.abs(x) < 0.005 && Math.abs(y) < 0.005 ? "" : "translate(" + x.toFixed(2) + " " + y.toFixed(2) + ")"; if (el._t !== t) { el._t = t; t ? el.setAttribute("transform", t) : el.removeAttribute("transform"); } };
const setO = (el, o) => { const v = o >= 0.999 ? "" : o.toFixed(2); if (el._o !== v) { el._o = v; el.style.opacity = v; } };
const setLit = (el, on) => { if (!!el._lit === on) return; el._lit = on; on ? el.setAttribute("data-lit", "") : el.removeAttribute("data-lit"); };
const follow = (x, target, rate, dt) => { const nx = target + (x - target) * Math.exp(-rate * dt); return Math.abs(nx - target) < 0.002 ? target : nx; };
const P3 = (p) => iso(p, D.P);
const f2 = (x) => x.toFixed(2);

let qi = 0, kk = 3, words = 0, selected = null, hoverCard = -1;
let drop = 1, lever = 0, kA = D.kStops[2], hand = 0, glow = 0;
let touring = !still.matches, tourClock = 0, tourLap = 0, idleTimer = 0, visible = false, frame = 0, last = 0;

const scores = () => (words ? D.drops[qi].word : D.drops[qi].cos);
function ranked() { const s = scores(); return s.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]); }
// the k nearest; in word mode a card with no shared words scores 0 and is never returned
function nearest() { return ranked().slice(0, kk).filter(([v]) => !words || v > 0).map(([, i]) => i); }
const handCard = () => (hoverCard >= 0 ? hoverCard : nearest()[0] ?? -1);

function announce(text) { if (liveText.textContent !== text) liveText.textContent = text; }
function summary() {
  const n = nearest(), d = D.drops[qi];
  if (!n.length) return (words ? "words" : "meaning") + " · no card shares a word with “" + short(d.text, 24) + "”";
  return (words ? "words" : "meaning") + " · nearest: " + D.tags[n[0]] + " · cos " + f2(scores()[n[0]]);
}
const short = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

function wrap(text, n) { const lines = ["", ""]; for (const w of text.split(" ")) { const i = lines[1] || (lines[0] + " " + w).trim().length > n ? 1 : 0; lines[i] = (lines[i] + " " + w).trim(); } lines[1] = short(lines[1], n); return lines; }

function fill() {
  const d = D.drops[qi];
  const [a, b] = wrap(d.text, 19);
  qlines[0].textContent = a; qlines[1].textContent = b;
  tokLine.textContent = words ? short("→ " + (d.toks.join(" ") || "(no words left)"), 24) : "";
  // the window of bars: the first 12 numbers of the vector, or word counts
  let bars, label, note;
  if (words) {
    const vocab = [...new Set(d.toks)];
    bars = Array.from({ length: D.bars.length }, (_, i) => (i < vocab.length ? d.toks.filter((t) => t === vocab[i]).length : 0));
    label = "word counts · one slot per word";
    note = vocab.length + " counted · rest 0";
  } else {
    bars = d.head.map((v) => v / 0.1);
    label = "numbers 1–12 of " + D.dims;
    note = "+756 more";
  }
  barLabel.textContent = label; barNote.textContent = note;
  barsEl.innerHTML = bars.map((v, i) => {
    const h = Math.max(-1, Math.min(1, v)) * D.barMax;
    if (Math.abs(h) < 0.15) return "";
    const z0 = h > 0 ? D.barZ0 : D.barZ0 + h;
    return solidSvg(slabOf({ x: D.bars[i] - 1.1, y: D.barY, w: 2.2, d: 0.8, r: 0 }, z0, Math.abs(h), D.P, 1), { tone: "hi", crease: "none" });
  }).join("");
  pick.value = String(qi);
  modeButton.setAttribute("aria-pressed", String(!!words));
  modeButton.querySelector("span").textContent = words ? "words" : "meaning";
  kVal.textContent = String(kk);
  kMinus.disabled = kk <= 1; kPlus.disabled = kk >= 5;
  stage.setAttribute("aria-valuetext", summary());
  table_();
  why();
}

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
function table_() {
  const d = D.drops[qi], n = new Set(nearest());
  const rows = D.cards.map((c, i) => [i, d.cos[i], d.word[i]]).sort((a, b) => (words ? b[2] - a[2] || b[1] - a[1] : b[1] - a[1]));
  rankEl.innerHTML = '<table class="pc-rank"><thead><tr><th scope="col">card</th><th scope="col"' + (words ? "" : ' data-on') + '>meaning</th><th scope="col"' + (words ? ' data-on' : "") + '>words</th></tr></thead><tbody>' +
    rows.map(([i, m, w]) => '<tr data-row="' + i + '"' + (n.has(i) ? " data-on" : "") + '><td><b>' + esc(D.tags[i]) + '</b> <span>' + esc(D.cards[i].text) + '</span></td><td>' + f2(m) + '</td><td>' + (w > 0 ? f2(w) : "0") + '</td></tr>').join("") + "</tbody></table>";
  const head = d.head.map((v) => (v >= 0 ? "" : "−") + Math.abs(v).toFixed(3));
  vecEl.innerHTML = '<p><b>meaning</b> · ' + D.dims + ' numbers: [' + head.join(", ") + ', … ' + (D.dims - 12) + ' more]</p><p><b>words</b> · ' + (d.toks.length ? "{ " + [...new Set(d.toks)].map((t) => esc(t) + ": " + d.toks.filter((x) => x === t).length).join(", ") + " }" : "{ } (every word was a stop word)") + ' · one slot for each word in the vocabulary</p>';
}
function why() {
  const d = D.drops[qi], n = nearest(), r = ranked();
  let t;
  if (words) {
    if (!n.length) t = "No card shares a word with “" + d.text + "” (after dropping stop words: " + (d.toks.join(", ") || "none") + "), so every word-count score is 0 and nothing comes back. Switch to meaning: the marble already sits beside the right cards.";
    else { const shared = D.cardToks[n[0]].filter((w) => d.toks.includes(w)); t = "The top card shares " + (shared.length ? "“" + [...new Set(shared)].join("”, “") + "”" : "a word") + " with the question. Word counts only see spelling: a shared word scores even when the meaning differs, and a synonym scores nothing unless someone put it in the synonym list (refund → return is in it; send back is not)."; }
  } else t = "Nearest by meaning: " + n.map((i) => D.tags[i] + " (" + f2(d.cos[i]) + ")").join(", ") + ". The model never saw these cards together; it placed “" + d.text + "” near them because the texts are about the same thing.";
  whyEl.textContent = t;
}

function select(id) {
  if (selected === id) return;
  selected = id;
  for (const g of groups) { if (id && g.dataset.part === id) g.setAttribute("data-on", ""); else g.removeAttribute("data-on"); }
  if (id) stage.setAttribute("data-focus", ""); else stage.removeAttribute("data-focus");
  for (const item of items) item.toggleAttribute("data-on", item.dataset.select === id);
  if (id) announce(D.parts[id].fact);
  run_();
}

function setDrop(n) { qi = (n + D.drops.length) % D.drops.length; drop = still.matches ? 1 : 0; fill(); run_(); }
function setK(n) { kk = Math.max(1, Math.min(5, n)); fill(); run_(); }
function setWords(on) { words = on ? 1 : 0; fill(); run_(); }

function update(dt, calm) {
  let busy = false;
  const go = (x, target, rate) => { const nx = calm ? target : follow(x, target, rate, dt); if (nx !== target) busy = true; return nx; };
  if (drop < 1) { drop = calm ? 1 : Math.min(1, drop + dt / 1.1); busy = true; }
  lever = go(lever, words, 6);
  kA = go(kA, D.kStops[kk - 1], 6);
  const c = handCard();
  hand = go(hand, c >= 0 ? Math.acos(Math.max(0, Math.min(1, scores()[c]))) : Math.PI / 2, 4);
  return busy;
}

function linkPath(a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, r = D.mr + 0.9;
  const p = [a[0] + ux * r, a[1] + uy * r], q = [b[0] - ux * r, b[1] - uy * r];
  return [p, q];
}
function place() {
  const d = D.drops[qi], seat = d.seat;
  // the marble: out of the spout, a short arc, then into its hollow
  const t = ease(drop), s = D.spout, end = [seat[0], seat[1], D.mz];
  const hop = Math.sin(Math.PI * t) * 26;
  const p = drop >= 1 ? end : [s[0] + (end[0] - s[0]) * t, s[1] + (end[1] - s[1]) * t, s[2] + (end[2] - s[2]) * t + hop];
  setT(qEl, shift(p[0] - D.qHome[0], p[1] - D.qHome[1], p[2] - D.qHome[2]));
  setT(landEl, shift(seat[0] - D.qHome[0], seat[1] - D.qHome[1], 0));
  const settled = drop >= 0.98;
  setO(landEl, settled ? 1 : 0);
  setLit(busyEl, drop < 0.6);
  const n = settled ? nearest() : [];
  cardEls.forEach((el, i) => setLit(el.querySelector(".iso-solid"), n.includes(i) || i === hoverCard));
  // readable labels: the phrase, its k nearest cards (and a pointed-at card), the gauge, the encoder
  co.begin();
  const qAt = P3([p[0], p[1], p[2] + D.mr]);
  co.put("q", { at: qAt, dx: -14, dy: -16, side: "left", text: "“" + short(d.text, 30) + "”", strong: true });
  const shown = new Set(n); if (hoverCard >= 0) shown.add(hoverCard);
  for (const i of shown) {
    const right = D.labels[i].anchor !== "end";
    co.put("c" + i, { at: P3([D.seats[i][0], D.seats[i][1], D.mz + D.mr]), dx: right ? 12 : -12, dy: -8, side: right ? "right" : "left", text: D.tags[i] + " · " + f2(scores()[i]) });
  }
  const hc = handCard();
  co.put("gauge", { at: D.callAt.gauge, dx: 34, dy: 52, side: "right", text: "cos θ = " + (hc >= 0 ? f2(scores()[hc]) : "0.00") + (hc >= 0 ? " · " + D.tags[hc] : "") });
  co.put("enc", { at: D.callAt.encoder, dx: -8, dy: -22, side: "left", text: "encoder · " + D.encName, minor: true });
  co.put("bars", { at: D.callAt.bars, dx: 10, dy: 10, side: "right", text: words ? "word counts" : "first 12 of " + D.dims + " numbers", minor: true });
  co.end();
  tagEls.forEach((el, i) => el.setAttribute("data-tone", n.includes(i) ? "hi" : "mid"));
  linkEls.forEach((g, j) => {
    const path = g.querySelector("path"), dots = g.querySelectorAll("circle");
    if (j >= n.length) { path.setAttribute("d", ""); setO(g, 0); return; }
    setO(g, 1);
    const [a, b] = linkPath(seat, D.seats[n[j]]);
    path.setAttribute("d", lineOnTop(a, b, D.tz, D.P));
    [a, b].forEach((pt, m) => { const [x, y] = P3([pt[0], pt[1], D.tz]); dots[m].setAttribute("cx", x.toFixed(1)); dots[m].setAttribute("cy", y.toFixed(1)); });
  });
  // the k knob's pointer
  const [kx, ky] = D.knob, a = kA;
  kPointer.setAttribute("d", lineOnTop([kx + Math.cos(a) * 1.2, ky + Math.sin(a) * 1.2], [kx + Math.cos(a) * (D.knobR - 0.6), ky + Math.sin(a) * (D.knobR - 0.6)], D.knobZ, D.P));
  // the lever slides along its slot
  setT(leverEl, shift((D.lever[1] - D.lever[0]) * ease(lever), 0, 0));
  // the gauge's hand
  const [gx, gy] = D.gauge, ga = Math.PI * 0.15 - hand, gr = D.gaugeR - 4;
  const tip = [gx + Math.cos(ga) * gr, gy + Math.sin(ga) * gr];
  handEl.setAttribute("d", lineOnTop([gx, gy], tip, D.gaugeZ, D.P));
  const [hx, hy] = P3([tip[0], tip[1], D.gaugeZ]); handTip.setAttribute("cx", hx.toFixed(1)); handTip.setAttribute("cy", hy.toFixed(1));
  const c = handCard();
  const text = selected ? D.parts[selected].fact : hoverCard >= 0 ? D.tags[hoverCard] + " · cos " + f2(scores()[hoverCard]) + (words ? " (words)" : "") : !settled ? "encoding “" + short(d.text, 30) + "”" : summary();
  if (readout.textContent !== text) readout.textContent = text;
}

// the idle tour: the RAG figure's failing question both ways, then the clusters
const TOUR = [[0, 0], [0, 1], [1, 0], [1, 1], [2, 1], [4, 0], [5, 0], [5, 1], [7, 0], [8, 0]];
const BEAT = 3.6;
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
  last = now;
  if (touring) {
    tourClock += dt;
    if (tourClock >= BEAT) {
      tourClock = 0;
      tourLap = (tourLap + 1) % TOUR.length;
      const [q, w] = TOUR[tourLap];
      words = w;
      if (q !== qi) setDrop(q); else fill();
    }
  }
  const busy = update(dt, still.matches);
  place();
  frame = visible && (busy || touring) ? requestAnimationFrame(tick) : 0;
}
function run_() { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } else if (!visible) place(); }
function hold() {
  touring = false;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (still.matches || selected || stage.matches(":hover, :focus-within") || ROOT.matches(":focus-within")) return hold();
    touring = true; tourClock = 0; run_();
  }, 9000);
}

new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) run_(); }, { rootMargin: "120px 0px" }).observe(stage);

const partAt = (target) => target.closest && target.closest("[data-part]");
const cardAt = (target) => target.closest && target.closest("[data-card]");
function hoverTo(c) { if (hoverCard === c) return; hoverCard = c; run_(); }
stage.addEventListener("pointermove", (event) => {
  if (event.pointerType !== "mouse") return; hold();
  const c = cardAt(event.target); hoverTo(c ? Number(c.dataset.card) : -1);
  const g = partAt(event.target); select(g && !c ? g.dataset.part : null);
});
stage.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") { hoverTo(-1); select(null); } });
stage.addEventListener("click", (event) => {
  hold();
  const c = cardAt(event.target);
  if (c) { select(null); return hoverTo(hoverCard === Number(c.dataset.card) && event.pointerType !== "mouse" ? -1 : Number(c.dataset.card)); }
  const g = partAt(event.target);
  if (g && g.dataset.part === "switch") return setWords(!words);
  if (g && g.dataset.part === "knob") return setK(kk >= 5 ? 1 : kk + 1);
  if (g && (g.dataset.part === "phrase" || g.dataset.part === "encoder")) return setDrop(qi + 1);
  hoverTo(-1);
  if (event.pointerType !== "mouse") select(g && selected !== g.dataset.part ? g.dataset.part : null);
});
const keys = {
  q: () => setDrop(qi + 1), Q: () => setDrop(qi - 1), ArrowRight: () => setDrop(qi + 1), ArrowLeft: () => setDrop(qi - 1),
  ArrowUp: () => setK(kk + 1), ArrowDown: () => setK(kk - 1), "+": () => setK(kk + 1), "=": () => setK(kk + 1), "-": () => setK(kk - 1),
  m: () => setWords(!words), M: () => setWords(!words), w: () => setWords(!words), W: () => setWords(!words),
  Escape: () => { hoverTo(-1); select(null); },
};
stage.addEventListener("keydown", (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (/^[1-5]$/.test(event.key)) { event.preventDefault(); hold(); return setK(Number(event.key)); }
  if (!keys[event.key]) return;
  event.preventDefault(); hold(); keys[event.key]();
});
pick.addEventListener("change", () => { hold(); setDrop(Number(pick.value)); announce(summary()); });
kMinus.addEventListener("click", () => { hold(); setK(kk - 1); announce("k = " + kk); });
kPlus.addEventListener("click", () => { hold(); setK(kk + 1); announce("k = " + kk); });
modeButton.addEventListener("click", () => { hold(); setWords(!words); announce(summary()); });
nextButton.addEventListener("click", () => { hold(); setDrop(qi + 1); announce(summary()); });
rankEl.addEventListener("pointerover", (event) => { const r = event.target.closest("[data-row]"); if (r) { hold(); hoverTo(Number(r.dataset.row)); } });
rankEl.addEventListener("pointerleave", () => hoverTo(-1));
for (const item of items) {
  const id = item.dataset.select;
  item.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") { hold(); select(id); } });
  item.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") select(null); });
  item.addEventListener("click", () => { hold(); select(selected === id ? null : id); });
  item.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); hold(); select(selected === id ? null : id); } });
  item.addEventListener("focus", () => { hold(); select(id); });
  item.addEventListener("blur", () => select(null));
}
drop = 1;
fill();
update(0, true);
place();
`;

const options = DROPS.map((d, i) => `<option value="${i}">${d.text}</option>`).join("");
const plateBody = k.plateHtml({
  fig: "Fig 11",
  title: "Embeddings · meaning as position",
  hint: "← → phrase · ↑ ↓ k · M meaning/words · L labels · F expand",
  readout: "meaning",
  keys: [
    { mark: "lit", label: "The phrase, its k nearest cards, and the angle between their vectors" },
    { mark: "raised", label: "Store cards, each in the hollow nearest its place on the map" },
  ],
  caption: `Real numbers: every text was embedded offline with nomic-embed-text (${SPACE.dims} numbers per text, run locally) and the page shows the saved results. Similarity is the cosine of the full vectors. The table is a 2-D MDS map of those distances (stress ${SPACE.stress}), snapped to a grid of hollows: a rough picture, while the lit cards come from the full cosine. Word scores use the AI 410 simulator's word-count scorer, as in the RAG figure.`,
  body: `<div class="iso-stage" tabindex="0" role="group" aria-label="Embeddings meaning table. Left and right arrows choose the phrase; up and down change k; M switches between meaning and word-count scoring; hover or tap a marble to compare it." aria-valuetext="">${svg}${calloutLayer(W, H)}</div>
<div class="pc-controls"><label class="pc-group pc-pick"><span>drop in</span><select class="pc-btn" data-pick aria-label="Phrase to drop in">${options}</select></label><button type="button" class="pc-btn" data-nextq aria-label="Next phrase">→</button><span class="pc-group pc-right" role="group" aria-label="k, the number of nearest cards"><span>k</span><button type="button" class="pc-btn" data-kminus aria-label="Fewer cards">−</button><span data-value data-kval>3</span><button type="button" class="pc-btn" data-kplus aria-label="More cards">+</button></span><button type="button" class="pc-btn" data-mode aria-pressed="false" aria-keyshortcuts="M" aria-label="Scorer: meaning or word count">scorer <span>meaning</span></button>${LABELS_BUTTON}${EXPAND_BUTTON}<span class="pc-live" aria-live="polite" data-live></span></div>`,
});

const extra = `<h4 style="margin:6px 0 0">What happened</h4><p class="pc-why" data-why aria-live="polite"></p>
<h4 style="margin:14px 0 0">Every card, scored both ways</h4><p class="tip">Sorted by the scorer you chose; the k returned are in bold. Point at a row to light its marble and swing the gauge to it. Meaning scores sit in a narrow band (about 0.6 to 0.9) because every text here is shop talk in English: read them by rank, not as percentages.</p><div data-rank></div>
<h4 style="margin:14px 0 0">The vector</h4><div class="pc-vec" data-vec></div>
<p class="tip">Why can't I type my own phrase? The page has no embedding model in it: every vector was computed ahead of time (<code>embeddings/embed.mjs</code>, with Ollama). In a real app the same model embeds each new question when it arrives, as in <a href="../rag-pipeline/">the RAG pipeline</a>.</p>`;
const CSS = `${CALLOUT_CSS}
.anatomy-embed [data-busy] .iso-solid[data-lit]>.iso-fill,.anatomy-embed [data-busy] .iso-solid[data-lit]>.iso-top,.anatomy-embed [data-busy] .iso-solid[data-lit]>.iso-shade{fill:var(--anatomy-lit)}
.anatomy-embed [data-card] .iso-solid[data-lit]>.iso-fill,.anatomy-embed [data-card] .iso-solid[data-lit]>.iso-shade{fill:var(--anatomy-lit);stroke:none}
.anatomy-embed [data-qmarble] .iso-edge{stroke-width:1.3}
.anatomy-embed [data-card] .iso-solid>*{transition:fill .3s}
.anatomy-embed [data-tone="window"]{fill:var(--anatomy-face)}
.anatomy-embed [data-link]{transition:opacity .3s}
.anatomy-embed [data-land]{transition:opacity .4s}
.anatomy-embed .pc-pick select{max-width:min(300px,62vw);text-align:left}
.anatomy-embed .pc-why{margin:4px 0 0;color:var(--text);font-size:.95rem}
.anatomy-embed .pc-rank{width:100%;border-collapse:collapse;font-size:.9rem;margin:6px 0 4px}
.anatomy-embed .pc-rank th{font:11px var(--anatomy-mono);color:var(--muted);text-transform:uppercase;letter-spacing:.04em;text-align:right;padding:4px 6px;border-bottom:1px solid var(--border)}
.anatomy-embed .pc-rank th:first-child{text-align:left}
.anatomy-embed .pc-rank th[data-on]{color:var(--text)}
.anatomy-embed .pc-rank td{padding:5px 6px;border-bottom:1px solid var(--border);color:var(--muted);vertical-align:top}
.anatomy-embed .pc-rank td:not(:first-child){text-align:right;font:12px var(--anatomy-mono);font-variant-numeric:tabular-nums;white-space:nowrap}
.anatomy-embed .pc-rank td b{font-weight:400;color:var(--text)}
.anatomy-embed .pc-rank td span{display:block;font-size:.84rem}
.anatomy-embed .pc-rank tr[data-on] td{color:var(--text);font-weight:700}
.anatomy-embed .pc-rank tr[data-on] td b{font-weight:700}
.anatomy-embed .pc-rank tr:hover td{background:var(--surface2)}
.anatomy-embed .pc-vec p{margin:4px 0;font:12px/1.5 var(--anatomy-mono);color:var(--text);overflow-wrap:anywhere}
.anatomy-embed .pc-parts code{font:12px var(--anatomy-mono)}
.anatomy-embed .pc-parts a{color:var(--text)}
`;
const html = embedHtml({
  slug: "embeddings", plate: plateBody, parts: partsHtml(PARTS, { extra, tip: "Point at a part, or focus it, to find it in the figure." }), css: CSS, live,
  task: "Drop “Can I send back a worn jacket?” and watch it land beside the return cards. Switch the scorer to words: the marble stays put, but the lit card jumps to the backpack's back panel, because “back” is the only word they share (the RAG figure's failure). Then try “backpack” and “Where do I sleep at camp?” in words mode: no shared words, nothing comes back. Last, turn k up to 5 with meaning on.",
});
page("embeddings", html, {
  title: "Anatomy of embeddings",
  lede: `An embedding model turns text into a list of numbers, and texts that mean the same thing get numbers that point the same way. Here those numbers become places on a table. Compare <a href="../rag-pipeline/">the RAG pipeline</a>, whose word-count scorer only sees shared words.`,
});
