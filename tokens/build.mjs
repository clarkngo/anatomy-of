// Anatomy of tokens and the context window. Writes tokens/index.html and thumb.svg (--dark: dark.html).
//
// A die cutter at the right stamps text into token tiles: a ribbon of continuous paper feeds the
// next message into the die, the ram comes down once per token, and each tile rides the tape to
// the left until it stops against the queue. The tape is the context window: a wall at the far end
// stands N cells from the press, and everything (system prompt, history, retrieved chunks and the
// reply) has to fit between the wall and the press. The last R cells by the press are the reply
// room. When a new message would not fit in N − R, either the kicker at the wall pushes the oldest
// tile off the tape into the gutter (drop oldest), or the press refuses the request. The reply is
// stamped after the message; if it runs into the press, it is cut off.
//
// The tokenizer is a real byte-pair encoder (tokens/bpe.mjs) with a toy vocabulary learned from one
// page of English at build time. Windows of 32 to 64 tokens and the prices are illustrative.
import { k, EXPAND_BUTTON, embedHtml, partsHtml, page } from "../tools/embed.mjs";
import { CORPUS, train, vocabOf, bpeEncode, tokLabel } from "./bpe.mjs";
import { calloutLayer, CALLOUT_CSS, CALLOUT_JS, LABELS_BUTTON } from "../tools/callouts.mjs";

// ---------- the model ----------
const MERGES = train(CORPUS);
const VOCAB = vocabOf(MERGES);
const N0 = 64, R0 = 16, NS = [32, 48, 64], RS = [0, 8, 16];
const PRICE = { in: 3, out: 15 }; // illustrative dollars per million tokens
const SYSTEM = "Always answer in French.";
const TURNS = [
  { q: "What is the capital of Italy?", en: "It is Rome.", fr: "C'est Rome." },
  { q: "How many people live there?", en: "Almost three million.", fr: "Presque trois millions." },
  { q: "What should I see first?", en: "The old town first.", fr: "La vieille ville." },
  { q: "Is it warm in May?", en: "Yes, warm and sunny.", fr: "Oui, il fait beau." },
  { q: "Where can I eat well?", en: "Near the market.", fr: "Près du marché." },
  { q: "Thanks! One more tip?", en: "Book your tickets early.", fr: "Réservez tôt." },
];
const OTHER = { en: "Good question. Here is my answer.", fr: "Bonne question !" };
const DOC = "Colosseum: open 9:00-19:00, tickets €18.";
const SAMPLES = [
  { id: "question", label: "question" },
  { id: "rare", label: "rare words", text: "Is the hypogeum under the Colosseum open?" },
  { id: "code", label: "code", text: "for (i = 0; i < n; i++) x[i] *= 2;" },
  { id: "numbers", label: "numbers", text: "Budget 1,234.56 EUR for 2026-05-14?" },
  { id: "vietnamese", label: "Vietnamese", text: "Xin chào, hôm nay trời đẹp quá!" },
];
const ROLE = { sys: "<sys>", user: "<you>", ai: "<ai>", doc: "<doc>" };

// ---------- world ----------
const W = 720, H = 236;
const C = 4.6, NMAX = 64, X1 = 150, YC = 1;
const TILE = { w: 3.8, d: 12, h: 2.6 }, BELT_Z = 4.3;
const PLATE = { x: -198, y: -44, w: 420, d: 82, r: 10 };
const PLATE_H = 9, FOOT_H = 5;
const BED = { x: -151, y: -8, w: 301, d: 18, r: 1 }, BED_H = 4;
const BELT = { x: -150, y: -6.6, w: 299, d: 15.2, r: 0.4 };
const GUT = { x: -160, y: 10, w: 310, d: 14, r: 0.6 }, GUT_Y = 16.4, GUT_Z = 1.2;
const RULER = { x: -151, y: 26, w: 301, d: 7, r: 0.8 }, RULER_H = 2.4;
const BIN = { x: -188, y: -10, w: 28, d: 36, r: 1 }, BIN_H = 9, BIN_X = -174;
const RAILS = [{ x: -151, y: -34, w: 296, d: 3, r: 0.5 }, { x: -151, y: -24, w: 296, d: 3, r: 0.5 }], RAIL_H = 5;
const KICK = { retract: -6.6, reach: 15.6 };
const DIE = { x: 161, y: YC };
const BOLSTER = { x: 152, y: -12, w: 36, d: 24, r: 1 };
const COLUMN = { x: 172, y: -21, w: 14, d: 10, r: 0.8 };
const HEAD = { x: 154, y: -21, w: 34, d: 27, r: 1.4 }, HEAD_Z = [26, 34];
const RAM = { r: 2.4, len: 18, rest: 14, down: BELT_Z + TILE.h + 1.4 };
const WHEEL = { x: 178, y: -10, r: 7, h: 1.4 };
const LAMPS = [{ x: 158, label: "KICK" }, { x: 165, label: "REFUSED" }, { x: 172.5, label: "CUT" }], LAMP_Y = 1.6;
const RIBBON = { x: 166, y: -2, w: 46, d: 6, r: 0.2 }, RIBBON_Z = BELT_Z;
const BRIDGE = { x: 188, y: -4, w: 8, d: 10, r: 0.6 };
const STACK = { x: 197, y: -6, w: 17, d: 14, r: 0.4 };
const LABEL = { x: 160, y: 15, w: 50, d: 18, r: 1.2 };
const xWallOf = (n) => X1 - n * C;

const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), [HEAD.x + HEAD.w, HEAD.y, HEAD_Z[1] + 5], [HEAD.x, HEAD.y + HEAD.d, HEAD_Z[1]]],
  W, H, { pad: 10, azimuth: 74, elevation: 38 },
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
const part = (id, svg) => `<g data-part="${id}">${svg}</g>`;

// ---------- shared with the page (inlined with toString) ----------
// One token tile, built at x = 0 on the tape; the page moves it with a translate.
function tileSvg(K, G, tok) {
  const plan = { x: -G.tile.w / 2, y: G.yc - G.tile.d / 2, w: G.tile.w, d: G.tile.d, r: 0.4 };
  const role = tok.role, sys = tok.seg === "sys" && !role;
  const h = tok.seg === "ai" && !role ? G.tile.h - 0.8 : G.tile.h, top = G.beltZ + h;
  const tone = role ? "lo" : "mid";
  const label = tok.label.length > 10 ? tok.label.slice(0, 9) + "…" : tok.label;
  const text = K.faceTextSvg(K.topMatrix([0.62, G.yc + G.tile.d / 2 - 0.9], top, G.P, "y"), label, { size: 1.55, tone: sys ? "hi" : role ? "mid" : "hi" });
  const inner = tok.seg === "doc" && !role ? K.lineSvg(K.planOutline(K.insetPlan(plan, 0.5), top, G.P, 2), { tone: "lo" }) : "";
  return K.solidSvg(K.slabOf(plan, G.beltZ, h, G.P, 2), { tone, crease: "faint", lit: sys, inner: inner + text });
}

// ---------- bench plate ----------
function plate() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
  for (const [x, y] of byDepth(k.corners(PLATE, 22))) {
    out.push(S(k.cylinder(x, y, 8, -PLATE_H - FOOT_H, 1.6, P, 28), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 6, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, P, 28), { tone: "mid" }));
  }
  out.push(S(k.slabOf(PLATE, -PLATE_H, PLATE_H, P, 8, 1.4), { tone: "mid", inner: L(k.sideSeam(PLATE, -PLATE_H + 3, P, 8), { tone: "faint" }) }));
  out.push(L(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: "lo" }));
  const c = k.corners(PLATE, 11);
  out.push(L(c.map(([x, y]) => k.ring(x, y, 2.3, 0, P, 16)).join(""), { tone: "lo" }));
  out.push(Dt(c.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
  out.push(topText(-150, 37.4, 0, "← OLDEST   ·   TOKENS COUNTED FROM THE PRESS   ·   NEWEST →", 2.3, "lo"));
  return out.join("");
}

// ---------- rails behind the tape, for the wall carriage ----------
function rails() {
  const out = [];
  for (const r of RAILS) {
    out.push(S(k.slabOf(r, 0, RAIL_H, P, 2, 0.4), { tone: "mid", inner: L(k.sideSeam(r, 1.6, P, 2), { tone: "faint" }) }));
    const screwsAt = [];
    for (let x = r.x + 8; x < r.x + r.w - 4; x += 24) screwsAt.push([x, r.y + r.d / 2]);
    out.push(screws(screwsAt, RAIL_H, 0.38));
  }
  // end blocks at the left end
  const stop = { x: -156, y: -35, w: 5, d: 15, r: 0.6 };
  out.push(S(k.slabOf(stop, 0, RAIL_H + 2, P, 2, 0.4), { tone: "mid" }), screws([[stop.x + 2.5, stop.y + 2.5], [stop.x + 2.5, stop.y + stop.d - 2.5]], RAIL_H + 2, 0.4));
  return out.join("");
}

// ---------- the bin and gutter, back half (drawn before the bed) ----------
const binWall = (plan) => S(k.slabOf({ ...plan, r: 0.3 }, 0, BIN_H, P, 1), { tone: "mid" });
function binBack() {
  const out = [S(k.slabOf(BIN, 0, 1, P, 3), { tone: "lo" })];
  out.push(L(k.planOutline(k.insetPlan(BIN, 3), 1, P, 2), { tone: "faint" }));
  out.push(binWall({ x: BIN.x, y: BIN.y, w: BIN.w, d: 1.4 }));
  out.push(binWall({ x: BIN.x, y: BIN.y + 1.4, w: 1.4, d: BIN.d - 2.8 }));
  out.push(binWall({ x: BIN.x + BIN.w - 1.4, y: BIN.y + 1.4, w: 1.4, d: GUT.y - BIN.y - 1.4 }));
  return out.join("");
}
function binFront() {
  const plan = { x: BIN.x, y: BIN.y + BIN.d - 1.4, w: BIN.w, d: 1.4, r: 0.3 };
  const out = [S(k.slabOf(plan, 0, BIN_H, P, 1), { tone: "mid", inner: L(k.sideSeam(plan, BIN_H - 1.6, P, 1), { tone: "faint" }) })];
  out.push(frontText(BIN.x + 2.4, BIN.y + BIN.d, 5.2, "FORGOTTEN", 2.1, "mid"));
  out.push(frontText(BIN.x + 2.4, BIN.y + BIN.d, 2.4, "0 tok", 1.9, "lo", "start", " data-bin"));
  out.push(screws([[BIN.x + 1.2, BIN.y + BIN.d - 0.7], [BIN.x + BIN.w - 1.2, BIN.y + BIN.d - 0.7]], BIN_H, 0.35));
  return out.join("");
}
function gutter() {
  const out = [S(k.slabOf(GUT, 0, GUT_Z, P, 2), { tone: "mid", crease: "none" })];
  out.push(L(k.planOutline(k.insetPlan({ ...GUT, d: GUT.d - 1.2 }, 1.2), GUT_Z, P, 2), { tone: "faint" }));
  return out.join("");
}
function gutterFront() {
  const lip = { x: GUT.x, y: GUT.y + GUT.d - 1.2, w: GUT.w, d: 1.2, r: 0.3 };
  const out = [S(k.slabOf(lip, GUT_Z, 2.8, P, 1), { tone: "mid" })];
  out.push(frontText(-24, GUT.y + GUT.d, 2.1, "GUTTER · KICKED-OFF TOKENS SLIDE TO THE BIN", 1.6, "lo"));
  return out.join("");
}

// ---------- the tape bed ----------
function bed() {
  const out = [S(k.slabOf(BED, 0, BED_H, P, 2, 0.4), { tone: "mid", inner: L(k.sideSeam(BED, 1.4, P, 2), { tone: "faint" }) })];
  out.push(S(k.slabOf({ x: BED.x, y: BED.y, w: BED.w, d: 1.2, r: 0.3 }, BED_H, 1.6, P, 1), { tone: "mid" }));
  out.push(S(k.slabOf(BELT, BED_H, BELT_Z - BED_H, P, 2), { tone: "lo", crease: "none", flat: true }));
  const lines = [];
  for (let i = 1; i <= NMAX + 1; i++) { const x = X1 - i * C; if (x > BELT.x) lines.push(k.lineOnTop([x, BELT.y], [x, BELT.y + BELT.d], BELT_Z, P)); }
  out.push(L(lines.join(""), { tone: "faint" }));
  out.push(screws([[BED.x + 2, BED.y + BED.d - 1.6], [X1 - 2, BED.y + BED.d - 1.6]], BED_H, 0.35));
  return out.join("");
}

// ---------- the ruler ----------
function ruler() {
  const out = [S(k.slabOf(RULER, 0, RULER_H, P, 3, 0.4), { tone: "mid" })];
  const minor = [], major = [];
  for (let i = 0; i <= NMAX; i++) {
    const x = X1 - i * C, big = i % 8 === 0;
    (big ? major : minor).push(k.lineOnTop([x, RULER.y], [x, RULER.y + (big ? 2.6 : 1.3)], RULER_H, P));
    if (big) out.push(topText(x, RULER.y + 5.2, RULER_H, String(i), 1.9, i === 0 ? "hi" : "lo", "middle"));
  }
  out.push(L(minor.join(""), { tone: "lo" }) + L(major.join(""), { tone: "mid" }));
  return out.join("");
}

// ---------- the press: back half (bolster, column, ribbon) ----------
function pressBack() {
  const out = [S(k.slabOf(BOLSTER, 0, BELT_Z, P, 3, 0.4), { tone: "mid", inner: L(k.sideSeam(BOLSTER, 1.4, P, 3), { tone: "faint" }) })];
  // the die: a tile-shaped opening, and the guide plate round it
  const die = { x: DIE.x - TILE.w / 2 - 0.3, y: DIE.y - TILE.d / 2 - 0.3, w: TILE.w + 0.6, d: TILE.d + 0.6, r: 0.3 };
  out.push(L(k.planOutline(k.insetPlan(die, -2), BELT_Z, P, 2), { tone: "lo" }) + L(k.planOutline(die, BELT_Z, P, 2), { tone: "hi" }));
  out.push(screws(k.corners(k.insetPlan(die, -2), 0.9), BELT_Z, 0.35));
  out.push(screws([[BOLSTER.x + 2, BOLSTER.y + 2], [BOLSTER.x + 2, BOLSTER.y + BOLSTER.d - 2], [BOLSTER.x + BOLSTER.w - 2, BOLSTER.y + BOLSTER.d - 2]], BELT_Z, 0.42));
  // C-frame column
  out.push(S(k.slabOf(COLUMN, BELT_Z, HEAD_Z[0] - BELT_Z, P, 2, 0.5), { tone: "mid", inner: L(k.sideSeam(COLUMN, BELT_Z + 3, P, 2) + k.sideSeam(COLUMN, HEAD_Z[0] - 3, P, 2), { tone: "faint" }) }));
  // fan-folded paper and the bridge it runs over
  const folds = [];
  for (let z = 0.8; z < BELT_Z - 0.3; z += 0.7) folds.push(k.sideSeam(STACK, z, P, 1));
  out.push(S(k.slabOf(STACK, 0, BELT_Z, P, 1), { tone: "hi", crease: "faint", inner: L(folds.join(""), { tone: "faint" }) }));
  out.push(S(k.slabOf(BRIDGE, 0, BELT_Z, P, 2, 0.3), { tone: "mid" }));
  return out.join("");
}
function ribbon() {
  const out = [S(k.slabOf(RIBBON, RIBBON_Z, 0.25, P, 1), { tone: "hi", crease: "none" })];
  const holes = [];
  for (let x = RIBBON.x + 1.2; x < RIBBON.x + RIBBON.w - 0.6; x += 2) holes.push(at([x, RIBBON.y + 0.8, RIBBON_Z + 0.25]), at([x, RIBBON.y + RIBBON.d - 0.8, RIBBON_Z + 0.25]));
  out.push(Dt(holes, { size: 0.28, tone: "lo" }));
  out.push(topText(RIBBON.x + 1.2, RIBBON.y + 4.1, RIBBON_Z + 0.25, "", 2.1, "hi", "start", " data-ribbon"));
  // guide rollers either side of the paper, on the bridge
  for (const y of [RIBBON.y - 1.2, RIBBON.y + RIBBON.d + 1.2]) out.push(S(k.cylinder(BRIDGE.x + 4, y, 0.9, BELT_Z, 1.4, P, 14), { tone: "mid" }) + Dt([at([BRIDGE.x + 4, y, BELT_Z + 1.4])], { size: 0.3 }));
  return out.join("");
}

// ---------- the press: front half (ram, head, wheel, lamps) ----------
const ramSvg = () => {
  const punch = { x: DIE.x - TILE.w / 2, y: DIE.y - TILE.d / 2, w: TILE.w, d: TILE.d, r: 0.3 };
  return S(k.cylinder(DIE.x, DIE.y, RAM.r, RAM.rest, RAM.len, P, 20), { tone: "mid", inner: L(k.sideArc(DIE.x, DIE.y, RAM.r, RAM.rest + 3, P, 20), { tone: "faint" }) }) +
    S(k.slabOf({ x: DIE.x - 3.4, y: DIE.y - 2.4, w: 6.8, d: 4.8, r: 0.6 }, RAM.rest - 1.2, 1.2, P, 2), { tone: "mid" }) +
    S(k.slabOf(punch, RAM.rest - 2.6, 1.4, P, 2), { tone: "hi" });
};
function head() {
  const z0 = HEAD_Z[0], z1 = HEAD_Z[1];
  const out = [S(k.cylinder(DIE.x, DIE.y, 4, z0 - 2.4, 2.4, P, 24), { tone: "mid", inner: L(k.sideArc(DIE.x, DIE.y, 4, z0 - 1.2, P, 24), { tone: "faint" }) })];
  out.push(S(k.slabOf(HEAD, z0, z1 - z0, P, 3, 0.8), { tone: "mid", inner: L(k.sideSeam(HEAD, z0 + 1.6, P, 3), { tone: "faint" }) }));
  out.push(screws(k.corners(HEAD, 2.2), z1, 0.45));
  out.push(topText(HEAD.x + 3, HEAD.y + 6, z1, "TOKENIZER", 2.6, "mid"));
  out.push(topText(HEAD.x + 3, HEAD.y + 9.4, z1, "toy BPE · " + VOCAB.length + " pieces", 1.7, "lo"));
  // lamp sockets and labels
  for (const l of LAMPS) {
    out.push(L(k.ring(l.x, LAMP_Y, 1.9, z1, P, 16), { tone: "lo" }));
    out.push(topText(l.x, LAMP_Y + 3.4, z1, l.label, 1.3, "lo", "middle"));
  }
  return out.join("");
}
const lampSvg = (l) => `<g data-lamp="${l.label}">${S(k.cylinder(l.x, LAMP_Y, 1.25, HEAD_Z[1], 0.9, P, 16), { tone: "mid" })}</g>`;
function counter() {
  const y = HEAD.y + HEAD.d, z0 = HEAD_Z[0] + 2.6, z1 = HEAD_Z[1] - 1.4, x0 = HEAD.x + 3, x1 = HEAD.x + HEAD.w - 3;
  const out = [L(k.pathOf([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]].map(at), true), { tone: "lo" })];
  out.push(frontText(x0 + 1.4, y, z0 + 3.4, "", 2.3, "hi", "start", " data-count"));
  out.push(Dt([at([x0 - 1.3, y, (z0 + z1) / 2]), at([x1 + 1.3, y, (z0 + z1) / 2])], { size: 0.4 }));
  return out.join("");
}
function wheelBase() {
  const z = HEAD_Z[1];
  return S(k.cylinder(WHEEL.x, WHEEL.y, WHEEL.r, z, WHEEL.h, P, 44, 0.3), { tone: "mid", inner: L(k.knurl(WHEEL.x, WHEEL.y, WHEEL.r, z, z + WHEEL.h, 28, P), { tone: "faint" }) }) +
    L(k.ring(WHEEL.x, WHEEL.y, WHEEL.r - 1.2, z + WHEEL.h, P, 40), { tone: "lo" }) +
    S(k.cylinder(WHEEL.x, WHEEL.y, 1.7, z + WHEEL.h, 0.8, P, 16), { tone: "mid" });
}
// spokes and the crank knob, rebuilt as the wheel turns: one turn per token
function wheelTurn(K, G, a) {
  const w = G.wheel, z = G.headTop + w.h, d = [];
  for (let i = 0; i < 4; i++) {
    const b = a + (i * Math.PI) / 2, c = Math.cos(b), s = Math.sin(b);
    d.push(K.lineOnTop([w.x + c * 1.7, w.y + s * 1.7], [w.x + c * (w.r - 1.2), w.y + s * (w.r - 1.2)], z, G.P));
  }
  const kx = w.x + Math.cos(a) * (w.r - 2.4), ky = w.y + Math.sin(a) * (w.r - 2.4);
  return K.lineSvg(d.join(""), { tone: "lo" }) + K.solidSvg(K.cylinder(kx, ky, 1, z, 3, G.P, 14), { tone: "mid", inner: K.lineSvg(K.knurl(kx, ky, 1, z, z + 3, 8, G.P), { tone: "faint" }) });
}

// ---------- the window wall, its cover and the kicker (rebuilt when N changes or it kicks) ----------
function wallSvg(K, G, xw, push) {
  const cx = xw + G.c / 2, top = 9, S = K.solidSvg, L = K.lineSvg, out = [];
  const car = { x: cx - 6, y: -35, w: 12, d: 16, r: 1 };
  out.push(S(K.slabOf(car, 5, 4, G.P, 2, 0.4), { tone: "mid", inner: L(K.sideSeam(car, 6.4, G.P, 2), { tone: "faint" }) }));
  // the cover over the tape beyond the window, its arm to the carriage, and the wall plate under its edge
  const arm = { x: xw - 3.8, y: -35, w: 2.6, d: 27.4, r: 0.3 };
  out.push(S(K.slabOf(arm, top, 0.8, G.P, 1), { tone: "mid" }));
  const cover = { x: G.bedX, y: -7.6, w: xw - G.bedX, d: 17.2, r: 0.4 };
  out.push(S(K.slabOf({ x: xw - 1.2, y: -7.4, w: 1.2, d: 16.8, r: 0.2 }, G.beltZ, top - G.beltZ, G.P, 1), { tone: "mid" }));
  out.push(S(K.slabOf(cover, top, 0.8, G.P, 1), { tone: "lo", crease: "faint" }));
  if (cover.w > 60) out.push(K.faceTextSvg(K.topMatrix([cover.x + 4, cover.y + 9.8], top + 0.8, G.P, "x"), "BEYOND THE WINDOW", { size: 2.4, tone: "lo" }));
  out.push(K.dotsSvg([K.iso([xw - 2.5, -34, top + 0.8], G.P), K.iso([xw - 2.5, -26, top + 0.8], G.P)], { size: 0.38 }));
  // the kicker: a cylinder on the carriage, its rod and the push plate
  const body = { x: cx - 2.6, y: -32, w: 5.2, d: 14, r: 1.2 };
  out.push(S(K.slabOf(body, top, 4.4, G.P, 3), { tone: "mid", inner: L(K.sideSeam(body, top + 1.2, G.P, 3) + K.sideSeam(body, top + 3.2, G.P, 3), { tone: "faint" }) }));
  const hy = G.kick.retract + G.kick.reach * push;
  out.push(S(K.slabOf({ x: cx - 0.7, y: body.y + body.d, w: 1.4, d: hy - body.y - body.d, r: 0 }, top + 1.6, 1.3, G.P, 1), { tone: "mid" }));
  out.push(S(K.slabOf({ x: cx - 2.1, y: hy, w: 4.2, d: 1.2, r: 0.2 }, G.beltZ + 0.2, top + 3.2 - G.beltZ - 0.2, G.P, 1), { tone: "hi" }));
  return out.join("");
}

// ---------- the reply-room flag (rebuilt when R changes) ----------
function roomSvg(K, G, r) {
  if (!r) return "";
  const x = G.x1 - r * G.c, out = [];
  const zone = { x, y: G.belt.y + 0.6, w: r * G.c - 0.6, d: G.belt.d - 1.2, r: 0.3 };
  out.push(K.lineSvg(K.planOutline(zone, G.beltZ, G.P, 2), { tone: "hi" }));
  out.push(K.solidSvg(K.slabOf({ x: x - 0.6, y: -8, w: 1.2, d: 1.2, r: 0.2 }, 5.6, 7.4, G.P, 1), { tone: "mid" }));
  out.push(K.solidSvg(K.slabOf({ x: x + 0.6, y: -7.8, w: 13, d: 0.6, r: 0 }, 9.2, 3.8, G.P, 1), { tone: "hi", inner: K.faceTextSvg(K.sideMatrix([x + 1.6, -7.2], 11.7, G.P, "left"), "REPLY " + r, { size: 1.5, tone: "hi" }) }));
  return out.join("");
}

// the kit as one object for the shared functions
const K = k;
const G = {
  P, c: C, x1: X1, yc: YC, nmax: NMAX, beltZ: BELT_Z, tile: TILE, belt: BELT, bedX: BED.x, kick: KICK,
  wheel: WHEEL, headTop: HEAD_Z[1], die: DIE, ram: RAM, gutY: GUT_Y, gutZ: GUT_Z, binX: BIN_X,
};

// ---------- the opening state: the system prompt and the first turn ----------
const toks = (text, seg) => [{ label: ROLE[seg], seg, role: true }, ...bpeEncode(text, MERGES).map((id) => ({ label: tokLabel(VOCAB[id]), seg, id }))];
const OPEN = [...toks(SYSTEM, "sys"), ...toks(TURNS[0].q, "user"), ...toks(TURNS[0].fr, "ai")];
const openTiles = OPEN.map((t, q) => `<g transform="${k.translateAlong(P, [xWallOf(N0) + (q + 0.5) * C, 0, 0])}">${tileSvg(K, G, t)}</g>`).join("");

// ---------- assemble ----------
const FIGURE_LABEL = `A die cutter for text. At the right, a ribbon of paper carries the next message into a press; the ram comes down once per token and stamps out a tile with the token printed on it. Each tile rides a tape to the left until it stops against the queue. The tape is the context window: a wall at the far end stands a set number of cells from the press, and the system prompt, the conversation, retrieved chunks and the reply must all fit between the wall and the press. The last cells by the press are kept free for the reply. When a new message would not fit, a kicker at the wall pushes the oldest tile off into a gutter that runs to a bin of forgotten tokens, or the press refuses the request. A counter on the press shows tokens used and left.`;

const BODY = [
  plate(),
  part("wall", rails()),
  part("gutter", binBack()),
  part("press", pressBack()),
  part("ribbon", ribbon()),
  part("tape", bed()),
  part("reserve", `<g data-room>${roomSvg(K, G, R0)}</g>`),
  part("wall", `<g data-wall>${wallSvg(K, G, xWallOf(N0), 0)}</g>`),
  `<g data-tape>${openTiles}</g>`,
  part("press", `<g data-ram>${ramSvg()}</g>` + head() + LAMPS.map(lampSvg).join("") + wheelBase() + `<g data-spokes>${wheelTurn(K, G, 0)}</g>`),
  part("counter", counter()),
  part("gutter", gutter()),
  `<g data-gone></g>`,
  part("gutter", gutterFront() + binFront()),
  part("tape", ruler()),
];
const svg = k.figureSvg({ width: W, height: H, label: FIGURE_LABEL, body: BODY });

// ---------- parts ----------
const PARTS = [
  { id: "press", title: "Die cutter: the tokenizer", fact: "tokenizer · text → token ids, one stroke per token", text: "Text goes in, token tiles come out, one stroke of the ram per token. The model never sees letters or words, only these pieces. This press is a real byte-pair encoder with a toy vocabulary: it learned " + MERGES.length + " merges from one page of English at build time (real ones learn 100,000 or more from vast amounts of text). Common English words come out as one tile each; anything it rarely saw falls apart into pieces, down to single bytes." },
  { id: "ribbon", title: "Text ribbon", fact: "input · characters wait here to be cut", text: "The next message, as plain characters on continuous paper. Pick a sample or type your own and watch the preview under the figure: rare words, code, numbers and Vietnamese all cost more tokens per word than everyday English, because the tokenizer never learned merges for them." },
  { id: "tape", title: "Tape: the context window", fact: "context window · everything the model can see, in tokens", text: "One cell per token, read against the ruler from the press. Everything the model gets for one request shares this tape: the system prompt (the lit tiles), every earlier turn, any retrieved chunk, and room for the reply. The model reads the whole tape every turn and nothing else." },
  { id: "wall", title: "Window wall and kicker", fact: "window size · 32, 48 or 64 tokens here (real models: 100k+)", text: "The wall is the limit: N cells from the press. Beyond it the tape is covered. In drop-oldest mode the kicker pushes the oldest tile off the tape whenever a new message would not fit, so the start of the conversation (here, the instruction to answer in French) is the first thing forgotten." },
  { id: "reserve", title: "Reply room", fact: "max output tokens · room kept free for the reply", text: "The reply is made of tokens too, and it has to fit in the same window. The flag keeps the last R cells free while the message is stamped. Set it to 0 on a full tape and the reply has nowhere to go: it is cut off mid-sentence." },
  { id: "gutter", title: "Gutter and bin", fact: "dropped · gone from the window, invisible to the model", text: "Kicked-off tiles slide to the bin. They are not stored anywhere the model can reach: if the system prompt lands here, the model no longer knows it was asked to answer in French. Real apps often pin the system prompt and summarise old turns instead; the agentic loop figure shows a context that keeps growing." },
  { id: "counter", title: "Counter", fact: "used + left = window · cost grows with used", text: "Tokens used and tokens left. Every turn re-sends the whole tape, so each turn costs more than the last. The cost under the figure uses an illustrative price ($3 per million tokens in, $15 per million out), not any provider's real rate." },
];

const unit = (vector) => { const o = at([0, 0, 0]); const p = at(vector); return [p[0] - o[0], p[1] - o[1]]; };
const DATA = {
  EX: unit([1, 0, 0]), EY: unit([0, 1, 0]), EZ: unit([0, 0, 1]),
  G, merges: MERGES, vocab: VOCAB.slice(256).map((b) => b), n0: N0, r0: R0, ns: NS, rs: RS, price: PRICE,
  system: SYSTEM, turns: TURNS, other: OTHER, doc: DOC, samples: SAMPLES, role: ROLE,
  parts: Object.fromEntries(PARTS.map(({ id, fact }) => [id, fact])),
  // anchors for the readable labels, in SVG units
  W, H,
  callAt: {
    counter: at([HEAD.x + HEAD.w / 2, HEAD.y + HEAD.d, HEAD_Z[0] + 4]),
    ribbon: at([RIBBON.x + 8, RIBBON.y + RIBBON.d, RIBBON_Z + 0.25]),
    bin: at([BIN.x + BIN.w / 2, BIN.y + BIN.d, BIN_H]),
    lamps: Object.fromEntries(LAMPS.map((l) => [l.label, at([l.x, LAMP_Y - 1.25, HEAD_Z[1] + 0.9])])),
  },
};

const live = `
const D = ${JSON.stringify(DATA)};
const G = D.G;
const K = { slabOf, solidSvg, lineSvg, faceTextSvg, topMatrix, sideMatrix, planOutline, insetPlan, sideSeam, dotsSvg, iso, cylinder, knurl, lineOnTop };
${tileSvg.toString()}
${wallSvg.toString()}
${roomSvg.toString()}
${wheelTurn.toString()}
${bpeEncode.toString()}
${tokLabel.toString()}
${CALLOUT_JS}
const VOCAB = Array.from({ length: 256 }, (_, i) => [i]).concat(D.vocab);
const stage = ROOT.querySelector(".iso-stage");
const readout = ROOT.querySelector("[data-readout]");
const liveText = ROOT.querySelector("[data-live]");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const tapeEl = stage.querySelector("[data-tape]"), goneEl = stage.querySelector("[data-gone]");
const wallEl = stage.querySelector("[data-wall]"), roomEl = stage.querySelector("[data-room]");
const ramEl = stage.querySelector("[data-ram]"), spokesEl = stage.querySelector("[data-spokes]");
const ribbonEl = stage.querySelector("[data-ribbon]"), countEl = stage.querySelector("[data-count]"), binEl = stage.querySelector("[data-bin]");
const lampEls = Object.fromEntries([...stage.querySelectorAll("[data-lamp]")].map((el) => [el.dataset.lamp, el]));
const groups = [...stage.querySelectorAll("[data-part]")];
const items = [...ROOT.querySelectorAll("[data-select]")];
const nButtons = [...ROOT.querySelectorAll("[data-n]")], rButtons = [...ROOT.querySelectorAll("[data-r]")], polButtons = [...ROOT.querySelectorAll("[data-pol]")];
const docButton = ROOT.querySelector("[data-doc]"), resetButton = ROOT.querySelector("[data-reset]"), sendButton = ROOT.querySelector("[data-send]");
const input = ROOT.querySelector("[data-text]"), sampleButtons = [...ROOT.querySelectorAll("[data-sample]")];
const previewEl = ROOT.querySelector("[data-preview]"), previewStats = ROOT.querySelector("[data-preview-stats]");
const co = Callouts(stage, D.W, D.H);
const logEl = ROOT.querySelector("[data-log]"), meterEl = ROOT.querySelector("[data-meter]"), meterText = ROOT.querySelector("[data-meter-text]");

const shift = (dx, dy, dz) => [D.EX[0] * dx + D.EY[0] * dy + D.EZ[0] * dz, D.EX[1] * dx + D.EY[1] * dy + D.EZ[1] * dz];
const setT = (el, [x, y]) => { const t = Math.abs(x) < 0.005 && Math.abs(y) < 0.005 ? "" : "translate(" + x.toFixed(2) + " " + y.toFixed(2) + ")"; if (el._t !== t) { el._t = t; t ? el.setAttribute("transform", t) : el.removeAttribute("transform"); } };
const setO = (el, o) => { const v = o >= 0.999 ? "" : Math.max(0, o).toFixed(2); if (el._o !== v) { el._o = v; el.style.opacity = v; } };
const setLit = (el, on) => { const s = el.querySelector(".iso-solid") || el; if (on) s.setAttribute("data-lit", ""); else s.removeAttribute("data-lit"); };
const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };
const follow = (x, target, rate, dt) => { const nx = target + (x - target) * Math.exp(-rate * dt); return Math.abs(nx - target) < 0.01 ? target : nx; };
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const xWallOf = (n) => G.x1 - n * G.c;
const toks = (text, seg, msg) => [{ label: D.role[seg], seg, role: true, msg, raw: "" }].concat(bpeEncode(text, D.merges).map((id) => { const b = VOCAB[id]; return { label: tokLabel(b), seg, msg, id, raw: new TextDecoder().decode(new Uint8Array(b)) }; }));
const money = (x) => "$" + (x < 0.001 ? x.toFixed(5) : x.toFixed(4));

// ---------- state ----------
let N = D.n0, R = D.r0, policy = "drop", docNext = false, turn = 0, sample = "question";
let tiles = [], gone = [], msgs = [], queue = [], wait = 0, dropped = 0, spent = 0, lastTurn = null, lastEvent = "";
let wallX = xWallOf(N), push = 0, kickT = 1, ramT = 1, wheelA = 0, wheelTarget = 0, lamps = { KICK: 0, REFUSED: 0, CUT: 0 }, selected = null;
let ribbonText = "";

function makeTile(t) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", "g");
  el.innerHTML = tileSvg(K, G, t);
  return { ...t, el, x: G.die.x, y: G.yc, z: G.beltZ };
}
const targetX = (q) => xWallOf(N) + (q + 0.5) * G.c;
const sysIntact = () => msgs.length > 0 && msgs[0].seg === "sys" && msgs[0].dropped === 0;
const busy = () => queue.length > 0;

// ---------- actions ----------
function kick() {
  const t = tiles.shift();
  if (!t) return;
  msgs[t.msg].dropped++;
  dropped++;
  goneEl.appendChild(t.el);
  gone.push({ t, phase: 0, u: 0 });
  kickT = 0;
  lamps.KICK = 1;
}
function stamp(t) {
  const tile = makeTile(t);
  tapeEl.appendChild(tile.el);
  tiles.push(tile);
  ramT = 0;
  wheelTarget += Math.PI * 2;
  ribbonText = ribbonText.slice(t.raw.length);
}
function compose(text, seg) {
  const m = { seg, text, n: 0, dropped: 0, cut: false };
  msgs.push(m);
  const list = toks(text, seg, msgs.length - 1);
  m.n = list.length;
  return list;
}
// one turn: the message (and a doc chunk, if one is queued), then the reply
function send(text) {
  if (busy()) return;
  lamps.REFUSED = 0; lamps.CUT = 0;
  const parts = [];
  if (docNext) parts.push([D.doc, "doc"]);
  parts.push([text, "user"]);
  const need = parts.reduce((s, [t, seg]) => s + 1 + bpeEncode(t, D.merges).length, 0);
  const limit = N - R;
  if (policy === "refuse" && tiles.length + need > limit) {
    lamps.REFUSED = 1;
    lastEvent = "refused · " + tiles.length + " + " + need + " new = " + (tiles.length + need) + " > " + limit + " that fit";
    announce("Request refused: " + tiles.length + " tokens already in the context plus " + need + " new is " + (tiles.length + need) + ", more than the " + limit + " that fit with " + R + " kept for the reply. Clear the conversation or switch to drop oldest.");
    lastTurn = null;
    render();
    return;
  }
  const scripted = turn < D.turns.length * 4 && text === D.turns[turn % D.turns.length].q;
  const reply = scripted ? D.turns[turn % D.turns.length] : D.other;
  if (scripted) turn++;
  docNext = false;
  ribbonText = parts.map(([t]) => t).join(" ");
  let sim = tiles.length, kicks = 0;
  for (const [t, seg] of parts) for (const tok of compose(t, seg)) {
    while (sim >= limit && sim > 0) { queue.push({ k: "kick" }); sim--; kicks++; }
    queue.push({ k: "stamp", tok }); sim++;
  }
  queue.push({ k: "reply", reply, kicks, need });
  lastEvent = "";
  controls();
  run();
}
function startReply(a) {
  const french = sysIntact();
  const text = french ? a.reply.fr : a.reply.en;
  const list = compose(text, "ai");
  const m = msgs[msgs.length - 1];
  const room = N - tiles.length;
  const inTok = tiles.length;
  ribbonText = text;
  list.slice(0, room).forEach((tok) => queue.push({ k: "stamp", tok }));
  const out = Math.min(room, list.length);
  if (list.length > room) { m.cut = true; m.n = out; queue.push({ k: "cut" }); }
  const cost = (inTok * D.price.in + out * D.price.out) / 1e6;
  spent += cost;
  lastTurn = { inTok, out, cost, french, cut: list.length > room, kicks: a.kicks, need: a.need, full: list.length };
  queue.push({ k: "done" });
}
function step(a) {
  if (a.k === "kick") { kick(); return 0.22; }
  if (a.k === "stamp") { stamp(a.tok); return 0.17; }
  if (a.k === "reply") { startReply(a); return 0.35; }
  if (a.k === "cut") { lamps.CUT = 1; ribbonText = ""; return 0.2; }
  if (a.k === "done") { ribbonText = ""; finish(); return 0; }
  return 0;
}
function finish() {
  const t = lastTurn;
  if (!t) return;
  const said = t.french ? "in French" : "in English: the instruction is gone";
  lastEvent = (t.cut ? "reply cut off after " + t.out + " of " + t.full + " tokens" : "replied " + said) + (t.kicks ? " · " + t.kicks + " dropped" : "");
  announce((t.kicks ? t.kicks + " oldest tokens were kicked off to fit the message. " : "") + (t.cut ? "The reply needed " + t.full + " tokens but only " + t.out + " fit: it was cut off. " : "The model replied " + said + ". ") + "This turn sent " + t.inTok + " tokens and got " + t.out + " back, about " + money(t.cost) + " at the illustrative price.");
  controls();
}
function drainNow() { let guard = 0; while (queue.length && guard++ < 999) step(queue.shift()); snap(); }

// ---------- settings ----------
function setN(n) {
  if (busy() || n === N) return;
  N = n;
  // the wall moves in: anything that no longer fits is kicked off first
  const k = Math.max(0, tiles.length - N);
  for (let i = 0; i < k; i++) queue.push({ k: "kick" });
  if (k) { queue.push({ k: "done" }); lastTurn = null; }
  lastEvent = "window " + N + (k ? " · " + k + " dropped to fit" : "");
  announce("Context window: " + N + " tokens. " + (k ? k + " oldest tokens no longer fit and were dropped." : tiles.length + " in use."));
  controls(); run();
}
function setR(r) {
  if (busy()) return;
  R = r;
  roomEl.innerHTML = roomSvg(K, G, R);
  lastEvent = "reply room " + R;
  announce("Reply room: " + R + " tokens kept free for the reply" + (R === 0 ? ". On a full tape the reply will be cut off." : "."));
  controls(); run();
}
function setPolicy(p) { if (busy()) return; policy = p; lastEvent = p === "drop" ? "at the limit: drop the oldest" : "at the limit: refuse the request"; announce(lastEvent); controls(); run(); }
function reset(quiet) {
  queue = []; tiles.forEach((t) => t.el.remove()); gone.forEach((g) => g.t.el.remove());
  tiles = []; gone = []; msgs = []; dropped = 0; spent = 0; turn = 0; lastTurn = null; lastEvent = ""; docNext = false;
  lamps = { KICK: 0, REFUSED: 0, CUT: 0 };
  for (const t of compose(D.system, "sys")) stamp(t);
  send(D.turns[0].q);
  drainNow();
  lamps = { KICK: 0, REFUSED: 0, CUT: 0 };
  setSample("question");
  if (!quiet) announce("Reset: the system prompt and the first turn.");
  controls();
}

// ---------- text under the figure ----------
function preview() {
  const text = input.value;
  const ids = bpeEncode(text, D.merges);
  previewEl.innerHTML = ids.map((id) => '<span>' + esc(tokLabel(VOCAB[id])) + '</span>').join("");
  const words = text.trim() ? text.trim().split(/\\s+/).length : 0;
  setText(previewStats, words + " word" + (words === 1 ? "" : "s") + " · " + text.length + " characters · " + ids.length + " tokens (+1 for the <you> marker)" + (words ? " · " + (ids.length / words).toFixed(1) + " tokens per word" : ""));
  if (!busy()) { ribbonText = text; drawRibbon(); }
}
function fillLog() {
  const rows = msgs.map((m, i) => {
    const live = m.n - m.dropped;
    const state = m.dropped >= m.n ? " data-out" : "";
    const note = m.dropped >= m.n ? " (dropped)" : m.dropped ? " (first " + m.dropped + " dropped)" : m.cut ? " (cut off)" : "";
    return '<li' + state + '><span>' + D.role[m.seg] + '</span><b>' + live + '</b><em>' + esc(m.text) + note + '</em></li>';
  }).join("");
  if (logEl._h !== rows) { logEl._h = rows; logEl.innerHTML = rows; }
  meterEl.style.setProperty("--p", (tiles.length / N).toFixed(3));
  meterEl.style.setProperty("--r", (R / N).toFixed(3));
  setText(meterText, tiles.length + " / " + N + " tokens used · " + (N - tiles.length) + " left · " + R + " kept for the reply · " + dropped + " dropped so far · spent " + money(spent) + " (illustrative)");
}
function announce(text) { if (liveText.textContent !== text) liveText.textContent = text; }
function controls() {
  nButtons.forEach((b) => { b.setAttribute("aria-pressed", String(+b.dataset.n === N)); b.disabled = busy(); });
  rButtons.forEach((b) => { b.setAttribute("aria-pressed", String(+b.dataset.r === R)); b.disabled = busy(); });
  polButtons.forEach((b) => { b.setAttribute("aria-pressed", String(b.dataset.pol === policy)); b.disabled = busy(); });
  docButton.setAttribute("aria-pressed", String(docNext));
  sendButton.disabled = busy();
  fillLog();
}
function readoutText() {
  if (selected) return D.parts[selected];
  const base = tiles.length + " used · " + Math.max(0, N - tiles.length) + " left of " + N;
  if (busy()) return base + " · stamping";
  return lastEvent ? base + " · " + lastEvent : base + (lastTurn ? " · " + money(lastTurn.cost) + " this turn" : "");
}
function setSample(id) {
  sample = id;
  const s = D.samples.find((x) => x.id === id);
  input.value = s && s.text ? s.text : D.turns[turn % D.turns.length].q;
  sampleButtons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.sample === id)));
  preview();
}
function select(id) {
  if (selected === id) return;
  selected = id;
  for (const g of groups) { if (id && g.dataset.part === id) g.setAttribute("data-on", ""); else g.removeAttribute("data-on"); }
  if (id) stage.setAttribute("data-focus", ""); else stage.removeAttribute("data-focus");
  for (const item of items) { if (item.dataset.select === id) item.setAttribute("data-on", ""); else item.removeAttribute("data-on"); }
  if (id) announce(D.parts[id]);
  render();
}

// ---------- drawing ----------
function drawRibbon() { const t = ribbonText.replace(/\\s+/g, " "); setText(ribbonEl, t.length > 27 ? t.slice(0, 26) + "…" : t); }
function render() {
  tiles.forEach((t) => setT(t.el, shift(t.x, t.y - G.yc, t.z - G.beltZ)));
  gone.forEach((g) => { setT(g.t.el, shift(g.t.x, g.t.y - G.yc, g.t.z - G.beltZ)); setO(g.t.el, g.phase === 2 ? 1 - g.u : 1); });
  const wk = wallX.toFixed(2) + "|" + push.toFixed(3);
  if (wallEl._k !== wk) { wallEl._k = wk; wallEl.innerHTML = wallSvg(K, G, wallX, push); }
  const ramDown = Math.sin(Math.min(1, ramT) * Math.PI);
  setT(ramEl, shift(0, 0, (G.ram.down - G.ram.rest) * ramDown));
  const sk = wheelA.toFixed(3);
  if (spokesEl._k !== sk) { spokesEl._k = sk; spokesEl.innerHTML = wheelTurn(K, G, wheelA); }
  for (const name in lampEls) setLit(lampEls[name], lamps[name] > 0.5);
  setText(countEl, tiles.length + " USED · " + Math.max(0, N - tiles.length) + " LEFT");
  setText(binEl, dropped + " tok");
  drawRibbon();
  setText(readout, readoutText());
  labels();
}
// readable labels: the text going in, the newest token, the system prompt, the wall, the counter and its events
const clip = (t, n) => (t.length > n ? t.slice(0, n - 1) + "…" : t);
const tileTop = (t, side) => iso([t.x, t.y + side * G.tile.d / 2, t.z + G.tile.h], G.P);
function labels() {
  co.begin();
  const rib = ribbonText.replace(/\s+/g, " ").trim();
  if (rib) co.put("ribbon", { at: D.callAt.ribbon, dx: -28, dy: 42, side: "left", text: "next in: “" + clip(rib, 34) + "”", strong: true });
  co.put("wall", { at: iso([wallX + G.c / 2, -25, 13.4], G.P), dx: -22, dy: -4, side: "left", text: "window · " + N + " tokens", minor: true });
  const sys = msgs[0] && msgs[0].seg === "sys" ? msgs[0] : null;
  if (sys && tiles.length) {
    const left = sys.n - sys.dropped, t0 = tiles[0];
    const text = left === sys.n ? "system prompt · " + sys.n + " tokens" : left > 0 ? "system prompt · " + sys.dropped + " of " + sys.n + " dropped" : "system prompt gone: now English";
    co.put("sys", { at: tileTop(t0, 1), dx: -6, dy: 72, side: "left", text, strong: left < sys.n });
  }
  const t = tiles[tiles.length - 1];
  // pinned to the cell the tile lands in, so the label steps one cell per token instead of riding the slide
  if (t) co.put("new", { at: iso([targetX(tiles.length - 1), G.yc - G.tile.d / 2, G.beltZ + G.tile.h], G.P), dx: 8, dy: -32, side: "right", text: t.role ? "newest token " + t.label + " · role marker" : "newest token “" + clip(t.label, 12) + "” · id " + t.id });
  // the counter; while a lamp is lit its event leads the label and the leader points at that lamp
  const ev = lamps.REFUSED > 0.5 ? ["REFUSED", "refused"] : lamps.CUT > 0.5 ? ["CUT", "reply cut"] : lamps.KICK > 0.5 ? ["KICK", "kicked off"] : null;
  const used = tiles.length + " used · " + Math.max(0, N - tiles.length) + " left of " + N;
  co.put("count", { at: ev ? D.callAt.lamps[ev[0]] : D.callAt.counter, dx: -14, dy: ev ? -76 : -98, side: "left", text: ev ? ev[1] + " · " + used : used, strong: !!ev });
  if (R) co.put("room", { at: iso([G.x1 - R * G.c + 7, -7.5, 13], G.P), dx: 10, dy: -36, side: "right", text: "reply room · " + R + " kept free", minor: true });
  co.put("bin", { at: D.callAt.bin, dx: 4, dy: 40, side: "right", text: "forgotten · " + dropped + " tokens", minor: true });
  co.end();
}
function snap() {
  wallX = xWallOf(N);
  tiles.forEach((t, q) => { t.x = targetX(q); t.y = G.yc; t.z = G.beltZ; });
  gone.forEach((g) => g.t.el.remove()); gone = [];
  push = 0; kickT = 1; ramT = 1; wheelA = wheelTarget;
  render();
}
function update(dt) {
  let moving = false;
  const go = (x, target, rate) => { const nx = follow(x, target, rate, dt); if (nx !== target) moving = true; return nx; };
  wallX = go(wallX, xWallOf(N), 5);
  tiles.forEach((t, q) => { t.x = go(t.x, targetX(q), 7); });
  kickT = Math.min(1, kickT + dt / 0.22);
  push = Math.sin(kickT * Math.PI);
  if (kickT < 1) moving = true;
  ramT = Math.min(1, ramT + dt / 0.14);
  if (ramT < 1) moving = true;
  wheelA = go(wheelA, wheelTarget, 9);
  if (lamps.KICK > 0) { lamps.KICK = Math.max(0, lamps.KICK - dt * 2.5); moving = true; }
  for (const g of gone) {
    const t = g.t;
    if (g.phase === 0) { g.u = Math.min(1, g.u + dt / 0.34); const e = g.u * g.u * (3 - 2 * g.u); t.y = G.yc + (G.gutY - G.yc) * e; t.z = G.beltZ + (G.gutZ - G.beltZ) * Math.max(0, (e - 0.45) / 0.55); if (g.u >= 1) { g.phase = 1; g.u = 0; } }
    else if (g.phase === 1) { t.x -= dt * 140; if (t.x <= G.binX) { t.x = G.binX; g.phase = 2; } }
    else { g.u = Math.min(1, g.u + dt / 0.4); t.z = G.gutZ - 1.5 * g.u; }
  }
  const left = gone.filter((g) => !(g.phase === 2 && g.u >= 1));
  gone.filter((g) => g.phase === 2 && g.u >= 1).forEach((g) => g.t.el.remove());
  gone = left;
  if (gone.length) moving = true;
  return moving;
}

// ---------- loop ----------
let visible = false, frame = 0, last = 0, touring = !still.matches, idleTimer = 0, tourClock = -2;
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
  last = now;
  if (queue.length) {
    wait -= dt;
    while (queue.length && wait <= 0) { wait += step(queue.shift()); controls(); }
    if (!queue.length) wait = 0;
  }
  if (touring && !queue.length) {
    tourClock += dt;
    if (tourClock > 2.6) {
      tourClock = 0;
      if (turn >= 6 || lamps.REFUSED) reset(true);
      else { setSample("question"); send(input.value); }
    }
  }
  const moving = update(dt);
  render();
  frame = visible && (moving || queue.length || touring) ? requestAnimationFrame(tick) : 0;
}
function run() {
  if (still.matches) { drainNow(); controls(); return; }
  if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); }
  else render();
}
function hold() {
  touring = false;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (still.matches || selected || document.activeElement === input || stage.matches(":hover, :focus-within") || ROOT.matches(":focus-within")) return hold();
    touring = true; tourClock = 0; run();
  }, 12000);
}
new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "120px 0px" }).observe(stage);

const doSend = () => { hold(); if (!input.value.trim()) return; send(input.value); if (busy() && sample === "question") setSample("question"); };
const cycle = (list, v) => list[(list.indexOf(v) + 1) % list.length];
const partAt = (target) => target.closest && target.closest("[data-part]");
stage.addEventListener("pointermove", (event) => { if (event.pointerType !== "mouse") return; hold(); const g = partAt(event.target); select(g ? g.dataset.part : null); });
stage.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") select(null); });
stage.addEventListener("click", (event) => { hold(); const g = partAt(event.target); if (!g) return select(null); if (event.pointerType !== "mouse") select(selected === g.dataset.part ? null : g.dataset.part); });
stage.addEventListener("keydown", (event) => {
  const keys = { Enter: doSend, " ": doSend, w: () => { hold(); setN(cycle(D.ns, N)); }, r: () => { hold(); setR(cycle(D.rs, R)); }, p: () => { hold(); setPolicy(policy === "drop" ? "refuse" : "drop"); }, d: () => { hold(); docNext = !docNext; controls(); }, x: () => { hold(); reset(); }, Escape: () => { hold(); select(null); } };
  const f = keys[event.key.length === 1 ? event.key.toLowerCase() : event.key];
  if (!f || event.metaKey || event.ctrlKey || event.altKey) return;
  event.preventDefault();
  f();
});
nButtons.forEach((b) => b.addEventListener("click", () => { hold(); setN(+b.dataset.n); }));
rButtons.forEach((b) => b.addEventListener("click", () => { hold(); setR(+b.dataset.r); }));
polButtons.forEach((b) => b.addEventListener("click", () => { hold(); setPolicy(b.dataset.pol); }));
docButton.addEventListener("click", () => { hold(); docNext = !docNext; announce(docNext ? "A retrieved chunk will go in with the next message." : "No retrieved chunk."); controls(); });
resetButton.addEventListener("click", () => { hold(); reset(); });
sendButton.addEventListener("click", doSend);
input.addEventListener("input", () => { hold(); sample = "custom"; sampleButtons.forEach((b) => b.setAttribute("aria-pressed", "false")); preview(); });
input.addEventListener("keydown", (event) => { if (event.key === "Enter") { event.preventDefault(); doSend(); } });
input.addEventListener("focus", hold);
sampleButtons.forEach((b) => b.addEventListener("click", () => { hold(); setSample(b.dataset.sample); }));
for (const item of items) {
  const id = item.dataset.select;
  item.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") { hold(); select(id); } });
  item.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") select(null); });
  item.addEventListener("click", () => { hold(); select(selected === id ? null : id); });
  item.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); hold(); select(selected === id ? null : id); } });
  item.addEventListener("focus", () => { hold(); select(id); });
  item.addEventListener("blur", () => select(null));
}
// replace the build-time tiles with live ones
tapeEl.innerHTML = "";
reset(true);
`;

const first = `${OPEN.length} used · ${N0 - OPEN.length} left of ${N0}`;
const btn = (attr, value, label, on, extra = "") => `<button type="button" class="pc-btn" ${attr}="${value}" aria-pressed="${on}"${extra}>${label}</button>`;
const plateBody = k.plateHtml({
  fig: "Fig 13",
  title: "Tokens · one window for everything",
  hint: "Enter send · W R P settings · L labels · F expand",
  readout: first,
  keys: [
    { mark: "lit", label: "System prompt: “Always answer in French.”" },
    { mark: "raised", label: "One tile = one token; the model's replies are the lower tiles" },
  ],
  caption: `The tokenizer is a real byte-pair encoder with a toy vocabulary: ${MERGES.length} merges learned from one page of English, so its counts are illustrative and smaller vocabularies split more than real ones do. The windows (32 to 64 tokens) are toy sizes; real models hold 100,000 tokens or more, and fill up the same way. Prices are illustrative. The replies are scripted: the model answers in French only while every token of the system prompt is still on the tape.`,
  body: `<div class="iso-stage" tabindex="0" role="group" aria-label="Tokens and the context window. Enter sends the next message; W, R and P change the window, the reply room and what happens at the limit; hover or tap a part to read about it.">${svg}${calloutLayer(W, H)}</div>
<div class="pc-controls"><span class="pc-group" role="group" aria-label="Context window, in tokens"><span class="tk-k">window</span>${NS.map((n) => btn("data-n", n, n, n === N0)).join("")}</span><span class="pc-group" role="group" aria-label="Reply room, in tokens"><span class="tk-k">reply room</span>${RS.map((r) => btn("data-r", r, r, r === R0)).join("")}</span><span class="pc-group" role="group" aria-label="At the limit"><span class="tk-k">at the limit</span>${btn("data-pol", "drop", "drop oldest", true)}${btn("data-pol", "refuse", "refuse", false)}</span><span class="pc-group pc-right">${btn("data-doc", "1", "+ doc chunk", false, ` aria-keyshortcuts="D"`)}<button type="button" class="pc-btn" data-reset aria-keyshortcuts="X">Reset</button>${LABELS_BUTTON}${EXPAND_BUTTON}</span><span class="pc-live" aria-live="polite" data-live></span></div>
<div class="tk-compose"><label class="tk-k" for="tk-text">next message</label><input id="tk-text" class="tk-input" data-text type="text" maxlength="80" autocomplete="off" spellcheck="false" value="${TURNS[0].q}"><button type="button" class="pc-btn tk-send" data-send>Send →</button><span class="tk-samples" role="group" aria-label="Sample messages">${SAMPLES.map((s, i) => btn("data-sample", s.id, s.label, i === 0)).join("")}</span></div>`,
});

const css = `${CALLOUT_CSS}
.anatomy-embed .iso-plate{padding-bottom:58px}
.anatomy-embed .iso-plate-corner[data-corner="readout"]{bottom:18px}
@media (max-width:600px){.anatomy-embed .iso-plate{padding-bottom:50px}.anatomy-embed .iso-plate-corner[data-corner="readout"]{bottom:0;left:0;white-space:normal;text-align:right;line-height:1.35}}
.anatomy-embed .tk-k{font:12px var(--anatomy-mono);color:var(--muted);margin-right:2px}
.anatomy-embed .pc-group[role="group"]{flex-wrap:wrap}
.anatomy-embed .tk-compose{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:2px 4px 6px;font:12px/1 var(--anatomy-mono)}
.anatomy-embed .tk-input{flex:1 1 220px;min-width:0;font:13px var(--anatomy-mono);color:var(--text);background:var(--surface);border:1px solid var(--border);border-radius:6px;padding:8px 10px;min-height:32px}
.anatomy-embed .tk-input:focus-visible{outline:2px solid var(--link);outline-offset:1px}
.anatomy-embed .tk-samples{display:flex;flex-wrap:wrap;gap:6px;width:100%}
.anatomy-embed .tk-chips{display:flex;flex-wrap:wrap;gap:3px;margin:6px 0 4px;font:12px/1.5 var(--anatomy-mono)}
.anatomy-embed .tk-chips span{border:1px solid var(--border);background:var(--surface2);padding:0 4px;border-radius:3px;white-space:pre;color:var(--text)}
.anatomy-embed .tk-log{list-style:none;margin:6px 0 0;padding:0;font:12px/1.45 var(--anatomy-mono);display:grid;gap:2px}
.anatomy-embed .tk-log li{display:grid;grid-template-columns:50px 28px 1fr;gap:8px;padding:4px 6px;border-radius:4px;color:var(--text)}
.anatomy-embed .tk-log li span,.anatomy-embed .tk-log li b{color:var(--muted);font-weight:400}
.anatomy-embed .tk-log li b{text-align:right;font-variant-numeric:tabular-nums}
.anatomy-embed .tk-log li em{font-style:normal;overflow-wrap:anywhere}
.anatomy-embed .tk-log li[data-out]{color:var(--muted)}
.anatomy-embed .tk-log li[data-out] em{text-decoration:line-through}
.anatomy-embed .tk-meter{display:block;height:6px;margin:10px 0 4px;background:var(--surface2);border:1px solid var(--border);position:relative}
.anatomy-embed .tk-meter::after{content:"";position:absolute;inset:0 auto 0 0;width:calc(var(--p,0) * 100%);background:var(--text);transition:width .3s var(--anatomy-ease)}
.anatomy-embed .tk-meter::before{content:"";position:absolute;inset:-3px 0 -3px auto;width:calc(var(--r,0) * 100%);border-left:2px solid var(--text)}
@media (prefers-reduced-motion:reduce){.anatomy-embed .tk-meter::after{transition:none}}
`;
const extra = `<h4 style="margin:6px 0 0">What the press will cut</h4><p class="tip">The next message, split by the toy tokenizer. · is a space, &lt;e1&gt; is one byte of a character the tokenizer has no piece for.</p><div class="tk-chips" data-preview></div><p class="tip" data-preview-stats style="margin:0 0 10px"></p><h4 style="margin:6px 0 0">The window, oldest first</h4><p class="tip">One row per message, with the tokens it still has on the tape. The mark at the right of the bar is the reply room.</p><i class="tk-meter" data-meter></i><p class="tip" data-meter-text style="margin:0 0 4px"></p><ol class="tk-log" data-log></ol>`;

const html = embedHtml({
  slug: "tokens",
  plate: plateBody,
  parts: partsHtml(PARTS, { extra, tip: "Point at a part, or focus it, to find it in the figure." }),
  task: "Press Send a few times and watch the lit system-prompt tiles reach the wall: once the kicker pushes them off, the replies switch from French to English. Then set reply room to 0, or pick code or Vietnamese and see how many more tiles the same few words cost.",
  css,
  live,
});
page("tokens", html, {
  title: "Anatomy of tokens and the context window",
  lede: `A die cutter stamps text into tokens, and every token of the system prompt, the conversation, retrieved chunks and the reply has to fit on one tape of fixed length. When it is full, the oldest pieces fall off, or the request is refused. How a context grows step by step in an agent is the <a href="../agentic-loop/">agentic loop</a>'s story.`,
});
