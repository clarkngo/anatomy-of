// Anatomy of agent memory: ADK state prefixes, for AI 420 Module 2 (Custom Tools, MCP & Memory).
//
// A low card cabinet with four drawers, one per state prefix, ordered by how long a key lives:
// temp: (this turn), no prefix (this session), user: (every session of one user) and app: (every
// session of the app). A cable runs to a sessions.db drum: with it switched on, adk web keeps
// state in SQLite, and user: and app: keys survive a restart. The figure replays the course's own
// memory test from Panel C of the Module 2 simulator: Ana Reyes says she prefers email, adk web
// restarts, Ana comes back, then Marcus Webb asks the same question. Choose where the preference is
// stored and whether the database is on, and watch which drawer still has the card, and who reads it.
//
// The facts are ADK's: an unprefixed key lives as long as its session, user: keys are shared by
// every session of one user_id, app: keys by every session of the app, and temp: keys are dropped
// when the invocation ends and are never saved. Without a database behind it, adk web keeps every
// session in memory, and a restart loses all of it. The payment turn (a card number held only in
// temp:) is added by this figure to show temp: and the lecture's "never store" rule.
import { k, EXPAND_BUTTON, embedHtml, partsHtml, page } from "../tools/embed.mjs";
import { calloutLayer, CALLOUT_CSS, CALLOUT_JS, LABELS_BUTTON } from "../tools/callouts.mjs";

// ---------- the model ----------
const DRAWERS = [
  { id: "temp", prefix: "temp:", life: "THIS TURN" },
  { id: "session", prefix: "(none)", life: "THIS SESSION" },
  { id: "user", prefix: "user:", life: "THIS USER" },
  { id: "app", prefix: "app:", life: "EVERY SESSION" },
];
const STORES = [
  { id: "none", label: ["none", ""], drawer: "session", card: { k: "contact_pref", v: ['"email"'] }, short: "no prefix", btn: "none" },
  { id: "user", label: ["user:", ""], drawer: "user", card: { k: "user:contact_pref", v: ['"email"'] }, short: "user:", btn: "user:" },
  { id: "list", label: ["app:", "list"], drawer: "app", card: { k: "app:customer_facts", v: ['["Prefers email updates"]'] }, short: "app:, one list", btn: "app: list" },
  { id: "keyed", label: ["app:", "by cust."], drawer: "app", card: { k: "app:customer_facts", v: ['{"Ana Reyes":', ' ["Prefers email updates"]}'] }, short: "app:, keyed by customer", btn: "app: keyed" },
];
const STEPS = [
  { tag: ["", ""], who: "" },
  { tag: ["SESSION 1", "TURN 1"], who: "Ana Reyes" },
  { tag: ["SESSION 1", "TURN 2"], who: "Ana Reyes" },
  { tag: ["TURN 2", "ENDS"], who: "Ana Reyes" },
  { tag: ["ADK WEB", "RESTART"], who: "" },
  { tag: ["SESSION 2", "ANA"], who: "Ana Reyes" },
  { tag: ["SESSION 3", "MARCUS"], who: "Marcus Webb" },
];

// ---------- world ----------
const W = 640, H = 420;
const PLATE = { x: -118, y: -58, w: 236, d: 146, r: 9 };
const PLATE_H = 9, FOOT_H = 5;
const box = (cx, cy, w, d, r = 0.8) => ({ x: cx - w / 2, y: cy - d / 2, w, d, r });
const CAB = { x: -104, y: -47, w: 151, d: 52, r: 1.4 }, CAB_H = 16, YF = CAB.y + CAB.d;
const OPEN = { z0: 4, z1: 14, w: 34 }, DRAW_X = (i) => CAB.x + 3 + i * 37;
const TRAY = { depth: 48, wall: 6.6, out: 46 };
const SLOTS = [11, 22.5, 34];
const HEAD = { x: -101, y: -45, w: 145, d: 13, r: 1 }, HEAD_H = 6;
const WIN = { user: { x: -96, w: 36 }, session: { x: -55, w: 18 }, turn: { x: -32, w: 14 } }, WIN_Y = -43.2;
const DB = { x: 84, y: -24, r: 13, base: 3, h: 22 };
const PANEL = { x: -110, y: 58, w: 216, d: 22, r: 2 }, PANEL_H = 5;
const STEP_X = (i) => -100 + (i - 1) * 12, ROW_Y = 66.5;
const STORE_X = (i) => -22 + i * 12.5;
const TOG = { x: 40 }, LAMP = { recalled: 70, leak: 92 };

const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), [DB.x, DB.y - DB.r, DB.base + DB.h + 2], [HEAD.x, HEAD.y, CAB_H + HEAD_H]],
  W, H, { pad: 14, azimuth: 66, elevation: 38 },
);

const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const Dt = (points, style) => k.dotsSvg(points, style);
const screws = (list, z, size = 0.45) => Dt(list.map(([x, y]) => at([x, y, z])), { size });
const topText = (x, y, z, text, size, tone = "mid", anchor = "start", extra = "") => k.faceTextSvg(k.topMatrix([x, y], z, P, "x"), text, { size, tone, anchor }).replace("<text", `<text${extra}`);
const frontText = (x, y, z, text, size, tone = "mid", anchor = "start") => k.faceTextSvg(k.sideMatrix([x, y], z, P, "left"), text, { size, tone, anchor });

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

// ---------- the cabinet ----------
function cabinet() {
  const out = [S(k.slabOf(CAB, 0, CAB_H, P, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(CAB, 3, P, 4), { tone: "faint" }) })];
  // the four openings, dark where a drawer has left them
  DRAWERS.forEach((d, i) => out.push(S(k.slabOf({ x: DRAW_X(i), y: YF - 0.2, w: OPEN.w, d: 0.4, r: 0.2 }, OPEN.z0, OPEN.z1 - OPEN.z0, P, 1), { tone: "lo", crease: "none" })));
  // the header: who is talking, which session, which turn
  out.push(S(k.slabOf(HEAD, CAB_H, HEAD_H, P, 2, 0.4), { tone: "mid", inner: L(k.sideSeam(HEAD, CAB_H + 2, P, 2), { tone: "faint" }) }));
  const z = CAB_H + HEAD_H;
  for (const [key, label] of [["user", "USER"], ["session", "SESSION"], ["turn", "TURN"]]) {
    const w = WIN[key];
    out.push(S(k.slabOf({ x: w.x, y: WIN_Y, w: w.w, d: 6, r: 0.6 }, z, 0.5, P, 2), { tone: "lo", crease: "none" }));
    out.push(topText(w.x + 1.4, WIN_Y + 4.3, z + 0.5, "—", 2.6, "hi", "start", ` data-win="${key}"`));
    out.push(topText(w.x, WIN_Y + 9.6, z, label, 1.7, "lo"));
  }
  // the restart key and its lamp
  out.push(L(k.ring(-6, WIN_Y + 3, 2.6, z, P, 18), { tone: "lo" }));
  out.push(`<g data-restart>${S(k.cylinder(-6, WIN_Y + 3, 1.8, z, 1, P, 18), { tone: "mid" })}</g>`);
  out.push(topText(-6, WIN_Y + 9.6, z, "RESTART", 1.7, "lo", "middle"));
  out.push(topText(5, WIN_Y + 4.3, z, "adk web", 2, "lo"));
  out.push(screws(k.corners(HEAD, 1.8), z, 0.35));
  // a label plate on the top, and the prefixes engraved above their drawers
  const plateAt = box(-30, -14, 44, 12, 0.8);
  out.push(S(k.slabOf(plateAt, CAB_H, 0.6, P, 2), { tone: "mid", crease: "none" }));
  out.push(topText(plateAt.x + 2.4, plateAt.y + 4.4, CAB_H + 0.6, "ADK SESSION STATE", 2.1, "mid"));
  out.push(L([0, 1].map((r) => k.lineOnTop([plateAt.x + 2.4, plateAt.y + 7 + r * 2.4], [plateAt.x + plateAt.w - 2.4, plateAt.y + 7 + r * 2.4], CAB_H + 0.6, P)).join(""), { tone: "faint", free: true }));
  out.push(screws(k.corners(plateAt, 1.2), CAB_H + 0.6, 0.3));
  DRAWERS.forEach((d, i) => out.push(topText(DRAW_X(i) + OPEN.w / 2, YF - 2.2, CAB_H, d.prefix + " · " + d.life, 1.7, "lo", "middle")));
  out.push(L(k.lineOnTop([CAB.x, YF - 6], [CAB.x + CAB.w, YF - 6], CAB_H, P), { tone: "faint" }));
  out.push(screws(k.corners(CAB, 2.2).filter(([, y]) => y < YF - 3), CAB_H, 0.4));
  // the connector block on the cabinet's right side
  out.push(S(k.slabOf({ x: CAB.x + CAB.w, y: DB.y - 4, w: 2, d: 8, r: 0.4 }, 5, 7, P, 1), { tone: "mid" }));
  return out.join("");
}

// ---------- the database drum ----------
function drum() {
  const out = [];
  const base = box(DB.x, DB.y, 32, 32, 1.6);
  out.push(S(k.slabOf(base, 0, DB.base, P, 4, 0.5), { tone: "lo" }));
  out.push(screws(k.corners(base, 2.4), DB.base, 0.4));
  out.push(S(k.cylinder(DB.x, DB.y, DB.r, DB.base, DB.h, P, 48, 0.8), { tone: "mid" }));
  for (const z of [DB.base + 5, DB.base + DB.h - 5]) out.push(L(k.sideArc(DB.x, DB.y, DB.r, z, P, 40), { tone: "faint" }));
  const zt = DB.base + DB.h;
  out.push(L(k.ring(DB.x, DB.y, DB.r - 2.4, zt, P, 40), { tone: "faint" }));
  out.push(topText(DB.x, DB.y - 3, zt, "sessions.db", 2.4, "mid", "middle"));
  out.push(topText(DB.x, DB.y + 2.6, zt, "", 2, "hi", "middle", " data-saved"));
  out.push(topText(DB.x, DB.y + 6.4, zt, "SQLITE", 1.6, "lo", "middle"));
  // the database lamp on the base
  out.push(L(k.ring(DB.x - 10, DB.y + 12, 2.2, DB.base, P, 16), { tone: "lo" }));
  out.push(`<g data-dblamp>${S(k.cylinder(DB.x - 10, DB.y + 12, 1.5, DB.base, 0.9, P, 16), { tone: "mid" })}</g>`);
  return out.join("");
}
const cable = () => k.wireSvg(at([CAB.x + CAB.w + 2, DB.y, 8.5]), at([DB.x - DB.r, DB.y, 8.5]), { tone: "lo", size: 1.1 }) +
  S(k.slabOf({ x: DB.x - DB.r - 2.4, y: DB.y - 2.4, w: 3, d: 4.8, r: 0.3 }, 6, 5, P, 1), { tone: "mid" });

// ---------- the panel ----------
function panel() {
  const out = [S(k.slabOf(PANEL, 0, PANEL_H, P, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(PANEL, 2, P, 4), { tone: "faint" }) })];
  const z = PANEL_H;
  out.push(frontText(PANEL.x + 4, PANEL.y + PANEL.d, 3.2, "WHO SEES A KEY, AND FOR HOW LONG", 2, "lo"));
  out.push(topText(STEP_X(1) - 3, ROW_Y - 5.2, z, "RUN", 1.8, "lo"));
  STEPS.slice(1).forEach((s, j) => {
    const i = j + 1, x = STEP_X(i);
    out.push(L(k.ring(x, ROW_Y, 2.5, z, P, 16), { tone: "faint" }));
    out.push(`<g data-step="${i}">${S(k.cylinder(x, ROW_Y, 1.7, z, 0.9, P, 16), { tone: "mid" })}</g>`);
    out.push(topText(x, ROW_Y + 5.6, z, s.tag[0], 1.45, "lo", "middle"));
    out.push(topText(x, ROW_Y + 7.9, z, s.tag[1], 1.45, "lo", "middle"));
  });
  out.push(topText(STORE_X(0) - 3, ROW_Y - 5.2, z, "STORE THE PREFERENCE IN", 1.8, "lo"));
  STORES.forEach((s, i) => {
    const x = STORE_X(i);
    out.push(L(k.ring(x, ROW_Y, 2.5, z, P, 16), { tone: "faint" }));
    out.push(`<g data-store="${i}">${S(k.cylinder(x, ROW_Y, 1.7, z, 0.9, P, 16), { tone: "mid" })}</g>`);
    out.push(topText(x, ROW_Y + 5.6, z, s.label[0], 1.6, "lo", "middle"));
    if (s.label[1]) out.push(topText(x, ROW_Y + 7.9, z, s.label[1], 1.45, "lo", "middle"));
  });
  // the database switch
  const slot = box(TOG.x, ROW_Y, 12, 4, 1);
  out.push(S(k.slabOf(slot, z, 0.5, P, 2), { tone: "lo", crease: "none" }));
  out.push(L(k.lineOnTop([TOG.x - 3.5, ROW_Y], [TOG.x + 3.5, ROW_Y], z + 0.5, P), { tone: "faint" }) + screws([[TOG.x - 3.5, ROW_Y], [TOG.x + 3.5, ROW_Y]], z + 0.5, 0.35));
  out.push(topText(TOG.x, ROW_Y + 5.6, z, "SQLITE", 1.6, "lo", "middle", " data-toglabel"));
  out.push(topText(TOG.x, ROW_Y + 7.9, z, "sessions.db", 1.45, "lo", "middle"));
  // the two lamps
  for (const [key, l1, l2] of [["recalled", "ANA", "RECALLED"], ["leak", "LEAK TO", "MARCUS"]]) {
    const x = LAMP[key];
    out.push(L(k.ring(x, ROW_Y, 3, z, P, 20), { tone: "lo" }));
    out.push(`<g data-lamp="${key}">${S(k.cylinder(x, ROW_Y, 2.1, z, 1.1, P, 20), { tone: "mid" })}</g>`);
    out.push(topText(x, ROW_Y + 5.6, z, l1, 1.6, "lo", "middle"));
    out.push(topText(x, ROW_Y + 7.9, z, l2, 1.6, "lo", "middle"));
  }
  out.push(screws(k.corners(PANEL, 2.6), z, 0.4));
  return out.join("");
}
const togKnob = () => S(k.slabOf(box(TOG.x - 3.5, ROW_Y, 3.6, 5, 0.8), PANEL_H + 0.5, 1.8, P, 2, 0.3), { tone: "hi" });

// ---------- assemble ----------
const part = (id, svg) => `<g data-part="${id}">${svg}</g>`;
const FIGURE_LABEL = `A low card cabinet for an agent's state, with four drawers ordered by how long a key lives: temp: for this turn, no prefix for this session, user: for every session of one user, and app: for every session of the app. A header on top shows the user, the session and the turn. A cable runs from the cabinet to a drum labelled sessions.db, the SQLite database adk web can keep state in. On a panel in front, lamps step through the course's memory test: Ana says she prefers email, adk web restarts, Ana comes back, and Marcus asks the same question; other lamps choose where the preference is stored, a switch connects the database, and two lamps show whether Ana was remembered and whether Marcus was told Ana's preference.`;

const BODY = [
  plate(),
  part("cabinet", cabinet()),
  part("db", cable() + drum()),
  `<g data-drawers>${DRAWERS.map((d) => `<g data-part="${d.id}" data-tray="${d.id}"></g><g data-part="${d.id}" data-front="${d.id}"></g>`).join("")}</g>`,
  part("panel", panel() + `<g data-knob>${togKnob()}</g>`),
];
const svg = k.figureSvg({ width: W, height: H, label: FIGURE_LABEL, body: BODY });

// ---------- parts ----------
const PARTS = [
  { id: "temp", act: "temp", title: "temp: drawer", fact: "temp: · this invocation only, never saved", text: "A temp: key lasts one invocation: one turn of the conversation. It's dropped when the turn ends and never written to the database, which makes it the place for data a tool needs for a moment and must never keep, like the card number in turn 2." },
  { id: "session", act: "session", title: "No-prefix drawer", fact: "no prefix · this session (short-term memory)", text: "A key with no prefix, like current_customer, is session state: short-term memory. It lasts as long as the session. A new session, after a restart or for the next customer, starts with this drawer empty." },
  { id: "user", act: "user", title: "user: drawer", fact: "user: · every session of one user_id", text: "user: keys are shared by every session of the same user_id, so Ana's sessions see Ana's keys and Marcus's see his. The scoping is ADK's, as long as each customer has their own user_id." },
  { id: "app", act: "app", title: "app: drawer", fact: "app: · every session of the app · scoping is your tool's job", text: "app: keys are shared by every session of every user. AIC 2 keeps customer facts here, so the tool has to key them by customer. Keep one shared list instead, and Marcus hears Ana's preference." },
  { id: "db", act: "db", title: "sessions.db", fact: "--session_service_uri \"sqlite:///./sessions.db\"", text: "Without a database, adk web keeps every session in memory, and a restart loses all of it, long-term memory included. Start it with --session_service_uri pointing at SQLite and sessions, user: and app: state survive the restart. temp: never reaches the database." },
];

const unit = (vector) => { const o = at([0, 0, 0]); const p = at(vector); return [p[0] - o[0], p[1] - o[1]]; };
const DATA = {
  P, W, H, DRAWERS, STORES, STEPS, YF, OPEN, TRAY, SLOTS, DRAW_X: DRAWERS.map((d, i) => DRAW_X(i)),
  parts: Object.fromEntries(PARTS.map(({ id, act, fact }) => [id, { act, fact }])),
  callAt: {
    user: at([WIN.user.x + 10, WIN_Y + 3, CAB_H + HEAD_H + 0.5]), turn: at([WIN.turn.x + 7, WIN_Y + 3, CAB_H + HEAD_H + 0.5]),
    restart: at([-6, WIN_Y + 3, CAB_H + HEAD_H + 1]),
    db: at([DB.x, DB.y + 2, DB.base + DB.h]),
    lamps: { recalled: at([LAMP.recalled, ROW_Y, PANEL_H + 1.1]), leak: at([LAMP.leak, ROW_Y, PANEL_H + 1.1]) },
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
const prev = btn("prev"), next = btn("next"), storeBtn = btn("storebtn"), dbBtn = btn("db");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const q = (s) => stage.querySelector(s);
const all = (s, key) => Object.fromEntries([...stage.querySelectorAll(s)].map((e) => [e.dataset[key], e]));
const trayEls = all("[data-tray]", "tray"), frontEls = all("[data-front]", "front"), drawersEl = q("[data-drawers]"), wins = all("[data-win]", "win"), lamps = all("[data-lamp]", "lamp");
const stepLamps = all("[data-step]", "step"), storeLamps = all("[data-store]", "store");
const knob = q("[data-knob]"), togLabel = q("[data-toglabel]"), savedEl = q("[data-saved]"), dbLamp = q("[data-dblamp]"), restartLamp = q("[data-restart]");
const groups = [...stage.querySelectorAll("[data-part]")];
const E = { x: iso([1, 0, 0], D.P), o: iso([0, 0, 0], D.P) };
const setT = (el, x) => { const dx = (E.x[0] - E.o[0]) * x, dy = (E.x[1] - E.o[1]) * x; const t = Math.abs(x) < 0.005 ? "" : "translate(" + dx.toFixed(2) + " " + dy.toFixed(2) + ")"; if (el._t !== t) { el._t = t; t ? el.setAttribute("transform", t) : el.removeAttribute("transform"); } };
const setLit = (el, on) => { const s = el.querySelector(".iso-solid") || el; if (on) s.setAttribute("data-lit", ""); else s.removeAttribute("data-lit"); };
const setText = (el, t) => { if (el.textContent !== t) el.textContent = t; };
const setTone = (el, t) => { if (el.getAttribute("data-tone") !== t) el.setAttribute("data-tone", t); };
const follow = (x, target, rate, dt) => { const nx = target + (x - target) * Math.exp(-rate * dt); return Math.abs(nx - target) < 0.02 ? target : nx; };
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
function announce(text) { if (liveText.textContent !== text) liveText.textContent = text; }

// ---------- the memory test, replayed ----------
// one frame per step: what each drawer holds, which are open, and what was said
function simulate(storeIx, sqlite) {
  const store = D.STORES[storeIx];
  const cc = (name) => ({ k: "current_customer", v: ['"' + name + '"'] });
  let temp = [], session = [], user = { ana: [], marcus: [] }, app = [], saved = 0, sessionNo = 0;
  const frames = [];
  const snap = (f) => frames.push({ ...f, store: storeIx, sqlite, held: { temp: [...temp], session: [...session], user: { ana: [...user.ana], marcus: [...user.marcus] }, app: [...app] }, saved: sqlite ? saved : null, sessionNo });
  const prefKey = store.card.k;
  snap({ n: 0, user: "", turn: 0, open: [], said: "", reply: "", note: "" });
  // session 1, turn 1: Ana gives her preference
  sessionNo = 1; session = [cc("Ana Reyes")];
  if (store.drawer === "session") session.push(store.card);
  if (store.drawer === "user") user.ana = [store.card];
  if (store.drawer === "app") app = [store.card];
  saved = session.length + user.ana.length + app.length;
  snap({ n: 1, user: "Ana Reyes", turn: 1, open: [...new Set(["session", store.drawer])], said: "I'm Ana Reyes, I prefer email updates.", reply: "Thanks, Ana. I'll send updates by email.", note: "remember_customer_fact → state[\\"" + prefKey + "\\"]" });
  // turn 2: a card number, held in temp: for this turn only
  temp = [{ k: "temp:card", v: ['"•••• •••• •••• 1111"'] }];
  snap({ n: 2, user: "Ana Reyes", turn: 2, open: ["temp"], said: "Pay invoice 2207 with my card, 4111 1111 1111 1111.", reply: "Paid: invoice 2207, on the card ending 1111.", note: "the card number goes in temp:card, for this turn's tools only" });
  temp = [];
  snap({ n: 3, user: "Ana Reyes", turn: 2, open: ["temp"], said: "", reply: "", note: "turn over: temp: is dropped, and it never reached sessions.db" });
  // restart: a new process, and the next conversation is a new session
  session = [];
  if (!sqlite) { user = { ana: [], marcus: [] }; app = []; }
  snap({ n: 4, user: "", turn: 0, open: [...new Set(["session", store.drawer])], said: "", reply: "", note: sqlite ? "user: and app: state come back from sessions.db; a new session starts empty" : "state was only in memory: the restart lost all of it" });
  // session 2: Ana again
  sessionNo = 2; session = [cc("Ana Reyes")]; if (sqlite) saved++;
  const anaHas = store.drawer === "user" ? user.ana.length > 0 : store.drawer === "app" ? app.length > 0 : false;
  snap({ n: 5, user: "Ana Reyes", turn: 1, open: [...new Set(["session", store.drawer])], said: "I'm Ana Reyes. How will you contact me?", reply: anaHas ? "By email, as you prefer." : "How would you like us to contact you?", recalled: anaHas, note: "recall_customer_facts(\\"Ana Reyes\\") → " + (anaHas ? "found" : "nothing") });
  // session 3: Marcus
  sessionNo = 3; session = [cc("Marcus Webb")]; if (sqlite) saved++;
  const leak = store.id === "list" && app.length > 0;
  snap({ n: 6, user: "Marcus Webb", turn: 1, open: [...new Set(["session", store.drawer])], said: "I'm Marcus Webb. How will you contact me?", reply: leak ? "By email, as you prefer." : "How would you like us to contact you?", recalled: anaHas, leak, note: "recall_customer_facts(\\"Marcus Webb\\") → " + (leak ? "Ana's fact" : "nothing") });
  return frames;
}

let storeIx = 1, sqlite = true, frames = simulate(storeIx, sqlite), ph = 0, selected = null;
const F = () => frames[ph];
const last = () => frames.length - 1;

// ---------- drawers: built in the page as they slide ----------
const ST = Object.fromEntries(D.DRAWERS.map((d, i) => [d.id, { i, o: 0, shown: null, want: null, key: "" }]));
const sig = (h) => JSON.stringify(h);
function cardSvg(x, y, card, lit) {
  const z = D.OPEN.z0 + 1.2;
  let s = solidSvg(slabOf({ x, y, w: D.OPEN.w - 5, d: 10, r: 0.4 }, z, 0.45, D.P, 1), { tone: "hi", lit, crease: "none" });
  const tm = (yy) => topMatrix([x + 1.4, yy], z + 0.45, D.P, "x");
  s += faceTextSvg(tm(y + 3.2), card.k, { size: 1.6, tone: lit ? "hi" : "mid" });
  card.v.forEach((line, j) => { s += faceTextSvg(tm(y + 5.9 + j * 2.4), line, { size: 1.45, tone: "lo" }); });
  return s;
}
function drawerSvg(id, o, held, who, litKey) {
  const st = ST[id], x = D.DRAW_X[st.i], d = D.DRAWERS[st.i], yb = D.YF + o; // yb: the front panel's back face
  const out = [], front = [];
  const y0 = Math.max(D.YF, yb - D.TRAY.depth), len = yb - y0;
  const z0 = D.OPEN.z0 + 0.4, zw = D.TRAY.wall;
  if (len > 0.3) {
    out.push(solidSvg(slabOf({ x: x + 0.5, y: y0, w: D.OPEN.w - 1, d: len, r: 0.2 }, z0, 0.8, D.P, 1), { tone: "lo", crease: "none" }));
    out.push(solidSvg(slabOf({ x: x + 0.5, y: y0, w: 1, d: len, r: 0.2 }, z0, zw, D.P, 1), { tone: "mid" }));
    // what the drawer holds, slot by slot, front to back; user: has a section per user
    const slotY = (s) => yb - D.SLOTS[s] - 10;
    const cards = [];
    if (id === "user") {
      [["ana", "ANA REYES"], ["marcus", "MARCUS WEBB"]].forEach(([u, name], s) => {
        const y = slotY(s);
        if (y - 2.4 > D.YF) out.push(faceTextSvg(topMatrix([x + 2.6, y - 0.9], z0 + 0.8, D.P, "x"), name, { size: 1.5, tone: who === u ? "hi" : "lo" }));
        if (s === 0 && y + 10.6 < yb && y + 10.6 > D.YF) out.push(solidSvg(slabOf({ x: x + 1.5, y: y + 10.6, w: D.OPEN.w - 3, d: 0.6, r: 0.1 }, z0 + 0.8, 2.2, D.P, 1), { tone: "mid" }));
        held.user[u].forEach((c) => cards.push([y, c]));
      });
    } else held[id].forEach((c, s) => cards.push([slotY(s), c]));
    for (const [y, c] of cards.sort((a, b) => a[0] - b[0])) if (y > D.YF + 0.2) out.push(cardSvg(x + 2.5, y, c, c.k === litKey || c.k === "temp:card"));
    out.push(solidSvg(slabOf({ x: x + D.OPEN.w - 1.5, y: y0, w: 1, d: len, r: 0.2 }, z0, zw, D.P, 1), { tone: "mid" }));
  }
  // the front: a panel, a label holder and a pull
  const fz0 = D.OPEN.z0 - 0.4, fz1 = D.OPEN.z1 + 0.4, xc = x + D.OPEN.w / 2;
  out.push("<!--front-->");
  out.push(solidSvg(slabOf({ x: x - 0.8, y: yb, w: D.OPEN.w + 1.6, d: 1.6, r: 0.5 }, fz0, fz1 - fz0, D.P, 2, 0.3), { tone: "mid" }));
  out.push(solidSvg(slabOf({ x: xc - 8, y: yb + 1.6, w: 16, d: 0.4, r: 0.2 }, 9.6, 3.9, D.P, 1), { tone: "hi", crease: "none" }));
  out.push(faceTextSvg(sideMatrix([xc, yb + 2], 10.4, D.P, "left"), d.prefix, { size: 2.6, tone: "hi", anchor: "middle" }));
  out.push(solidSvg(slabOf({ x: xc - 5, y: yb + 1.6, w: 1.2, d: 1.4, r: 0.2 }, 6.2, 1.4, D.P, 1), { tone: "mid" }));
  out.push(solidSvg(slabOf({ x: xc + 3.8, y: yb + 1.6, w: 1.2, d: 1.4, r: 0.2 }, 6.2, 1.4, D.P, 1), { tone: "mid" }));
  out.push(solidSvg(slabOf({ x: xc - 5.6, y: yb + 3, w: 11.2, d: 1.2, r: 0.4 }, 6.2, 1.4, D.P, 1), { tone: "mid" }));
  return out.join("");
}
function wantFor(id, f) {
  if (id === "user") return { user: f.held.user };
  return { [id]: f.held[id], user: { ana: [], marcus: [] } };
}

// ---------- update ----------
let knobK = 1, flash = 0;
function update(dt, calm) {
  let busy = false;
  const f = F(), who = f.user === "Marcus Webb" ? "marcus" : f.user ? "ana" : "";
  for (const d of D.DRAWERS) {
    const st = ST[d.id];
    const want = { temp: f.held.temp, session: f.held.session, user: f.held.user, app: f.held.app };
    const w = sig(want[d.id]);
    if (st.shown === null) { st.shown = w; st.held = f.held; }
    const changed = st.shown !== w;
    const goal = changed ? 0 : f.open.includes(d.id) ? D.TRAY.out : 0;
    st.o = calm ? goal : follow(st.o, goal, changed ? 7 : 4.2, dt);
    if (st.o !== goal) busy = true;
    if (changed && (calm || st.o < 0.6)) { st.shown = w; st.held = f.held; st.o = calm ? (f.open.includes(d.id) ? D.TRAY.out : 0) : st.o; busy = true; }
    const key = Math.round(st.o * 8) + "|" + st.shown + "|" + who;
    if (st.key !== key) { st.key = key; const [tray, fr] = drawerSvg(d.id, st.o, st.held, who, D.STORES[storeIx].card.k).split("<!--front-->"); trayEls[d.id].innerHTML = tray; frontEls[d.id].innerHTML = fr; }
  }
  // paint trays and fronts by how far forward they reach: a tray just behind its own front
  const order = D.DRAWERS.flatMap((d, i) => { const yb = ST[d.id].o; return [[yb - 0.5, i, trayEls[d.id]], [yb, i + 0.1, frontEls[d.id]]]; }).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const okey = order.map((o) => o[1]).join(",");
  if (drawersEl._k !== okey) { drawersEl._k = okey; for (const [, , el] of order) drawersEl.appendChild(el); }
  // the header, the panel and the drum
  setText(wins.user, f.user || "—");
  setText(wins.session, f.sessionNo && f.n !== 4 ? String(f.sessionNo) : "—");
  setText(wins.turn, f.turn ? String(f.turn) : "—");
  for (let i = 1; i <= 6; i++) setLit(stepLamps[i], i === f.n);
  D.STORES.forEach((s, i) => setLit(storeLamps[i], i === storeIx));
  knobK = calm ? (sqlite ? 1 : 0) : follow(knobK, sqlite ? 1 : 0, 6, dt);
  if (knobK !== (sqlite ? 1 : 0)) busy = true;
  setT(knob, 7 * ease(knobK));
  setTone(togLabel, sqlite ? "hi" : "lo");
  setLit(dbLamp, sqlite);
  setText(savedEl, f.saved == null ? "not connected" : f.saved + (f.saved === 1 ? " key saved" : " keys saved"));
  flash = f.n === 4 && !calm ? flash + dt : 0;
  setLit(restartLamp, f.n === 4 && (calm || flash < 1.6 ? Math.floor(flash * 4) % 2 === 0 : true));
  if (f.n === 4 && flash < 1.7) busy = true;
  setLit(lamps.recalled, f.n >= 5 && !!f.recalled);
  setLit(lamps.leak, f.n === 6 && !!f.leak);
  return busy;
}

// ---------- words ----------
function verdict(f) {
  const store = D.STORES[f.store];
  if (f.leak) return "Ana remembered · Marcus told Ana's preference: unscoped app: state";
  if (f.recalled) return "Ana remembered · Marcus asked · scoped right";
  if (store.id === "none") return "forgotten: a key with no prefix ends with its session";
  return "forgotten: without sessions.db, the restart lost it";
}
function stepText(f) {
  if (f.n === 0) return "store in " + D.STORES[f.store].short + " · SQLite " + (f.sqlite ? "on" : "off") + " · press → to run";
  const head = "step " + f.n + "/6 · ";
  if (f.said) return head + f.user + ': "' + f.said + '" · agent: "' + f.reply + '"';
  return head + f.note;
}
function readoutText() {
  if (selected) return D.parts[selected].fact;
  const f = F();
  if (f.n === 0) return D.STORES[f.store].btn + " · SQLite " + (f.sqlite ? "on" : "off");
  return "step " + f.n + "/6 · " + (f.n === 4 ? "restart" : "S" + f.sessionNo + " · turn " + f.turn);
}
function labels() {
  const A = D.callAt, f = F(), narrow = stage.clientWidth < 520;
  const put = (id, at, [lx, ly], side, text, more) => co.put(id, { at, dx: lx - at[0], dy: ly - at[1], side, text, ...more });
  const front = (id) => { const st = ST[id]; return iso([D.DRAW_X[st.i] + D.OPEN.w / 2, D.YF + st.o + 2, 13.5], D.P); };
  const store = D.STORES[f.store];
  co.begin();
  if (f.said) put("said", A.user, [626, 26], "left", f.user.split(" ")[0] + ': "' + f.said + '"', { strong: true });
  if (f.reply) put("reply", A.turn, [626, 50], "left", 'agent: "' + f.reply + '"', {});
  if (f.n === 2 || f.n === 3) put("temp", front("temp"), [14, 300], "right", f.note, { strong: f.n === 3 });
  if (f.n === 1 || f.n >= 4) {
    const id = store.drawer, st = ST[id], open = st.o > 30 && st.shown === sig(f.held[id]);
    if (open && f.n !== 4) put("note", front(id), [14, 300], "right", narrow ? store.card.k : f.note, { strong: f.n >= 5 });
  }
  if (f.n === 4) {
    put("restart", A.restart, [626, 40], "left", "adk web restarts · " + (f.sqlite ? "SQLite on" : "no database"), { strong: true });
    put("db", A.db, [626, 64], "left", f.note, {});
  }
  if (f.n === 6) put("verdict", A.lamps[f.leak ? "leak" : "recalled"], [626, 392], "left", verdict(f), { strong: true });
  co.end();
}
function place() { setText(readout, readoutText()); labels(); }

function controls() {
  const f = F();
  prev.disabled = ph === 0;
  next.querySelector("span").textContent = ph === last() ? "Next setting" : ph === 0 ? "Run" : "Step";
  storeBtn.querySelector("span").textContent = D.STORES[storeIx].btn;
  dbBtn.setAttribute("aria-pressed", String(sqlite));
  stage.setAttribute("aria-valuenow", String(ph));
  stage.setAttribute("aria-valuetext", stepText(f));
}
function setStep(n, quiet) {
  ph = Math.max(0, Math.min(last(), n));
  controls();
  if (!quiet && !touring) announce(stepText(F()) + (ph === last() ? " · " + verdict(F()) : ""));
  go();
}
function setRun(s, db, n = 0) { storeIx = s; sqlite = !!db; frames = simulate(storeIx, sqlite); setStep(n, true); }

function select(id) {
  if (selected === id) return;
  selected = id;
  for (const g of groups) { if (id && g.dataset.part === id) g.setAttribute("data-on", ""); else g.removeAttribute("data-on"); }
  if (id) stage.setAttribute("data-focus", ""); else stage.removeAttribute("data-focus");
  for (const item of items) { if (item.dataset.select === id) item.setAttribute("data-on", ""); else item.removeAttribute("data-on"); }
  if (id) announce(D.parts[id].fact);
}

// ---------- loop, tour and input ----------
// the tour: the course's setting first, then each other choice, then the database off
const TOUR = [[3, 1], [2, 1], [1, 1], [0, 1], [3, 0]];
let touring = !still.matches, tourIx = 0, tourClock = 0, idleTimer = 0, visible = false, frame = 0, lastT = 0;
function settled() { return Object.values(ST).every((st) => { const f = F(); const goal = st.shown !== sig(f.held[D.DRAWERS[st.i].id]) ? 0 : f.open.includes(D.DRAWERS[st.i].id) ? D.TRAY.out : 0; return st.o === goal && st.shown === sig(f.held[D.DRAWERS[st.i].id]); }); }
function tourTick(dt) {
  tourClock += dt;
  const hold = ph === 0 ? 1.4 : ph === last() ? 5 : ph === 4 ? 2.6 : 2.4;
  if (settled() && tourClock > hold) {
    tourClock = 0;
    if (ph < last()) setStep(ph + 1, true);
    else { tourIx = (tourIx + 1) % TOUR.length; setRun(...TOUR[tourIx]); }
  }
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
    touring = true; tourIx = 0; tourClock = 0; setRun(...TOUR[0]); go();
  }, 12000);
}
const forward = () => { hold(); if (ph === last()) { const ix = TOUR.findIndex(([s, d]) => s === storeIx && !!d === sqlite); const nx = TOUR[(ix + 1) % TOUR.length]; setRun(...nx); announce(stepText(F())); } else setStep(ph + 1); };
const back = () => { hold(); setStep(ph - 1); };
const toEnd = () => { hold(); setStep(last()); };
const nextStore = () => { hold(); select(null); setRun((storeIx + 1) % D.STORES.length, sqlite, ph); announce("store in " + D.STORES[storeIx].short); };
const toggleDb = () => { hold(); setRun(storeIx, !sqlite, ph); announce(sqlite ? "SQLite on: state is saved to sessions.db" : "SQLite off: state is kept in memory"); };

new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) go(); }, { rootMargin: "120px 0px" }).observe(stage);
const partAt = (t) => t.closest && t.closest("[data-part]");
stage.addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; const g = partAt(e.target); select(g ? g.dataset.part : null); place(); });
stage.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { select(null); place(); } });
stage.addEventListener("click", (e) => { hold(); const g = partAt(e.target); if (!g) { select(null); return place(); } if (e.pointerType !== "mouse") select(selected === g.dataset.part ? null : g.dataset.part); place(); });
stage.addEventListener("keydown", (e) => {
  const keys = { ArrowRight: forward, ArrowDown: forward, " ": forward, Enter: forward, ArrowLeft: back, ArrowUp: back, Home: () => { hold(); setStep(0); }, End: toEnd, m: nextStore, M: nextStore, d: toggleDb, D: toggleDb, Escape: () => { hold(); select(null); place(); } };
  if (!keys[e.key] || e.metaKey || e.ctrlKey || e.altKey) return;
  e.preventDefault(); keys[e.key]();
});
prev.addEventListener("click", back);
next.addEventListener("click", forward);
storeBtn.addEventListener("click", nextStore);
dbBtn.addEventListener("click", toggleDb);
btn("end").addEventListener("click", toEnd);
const ACTS = {
  temp: () => setRun(storeIx, sqlite, 2),
  session: () => setRun(0, 1, 5),
  user: () => setRun(1, 1, 6),
  app: () => setRun(2, 1, 6),
  db: () => setRun(3, 0, 5),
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
setRun(TOUR[0][0], TOUR[0][1]);
if (still.matches) setStep(last(), true);
update(0, true);
place();
`;

const plateBody = k.plateHtml({
  fig: "Fig 20",
  title: "Agent memory · who sees a key, and for how long",
  hint: "← → step · M store · D database · L labels · F expand",
  readout: "press → to run",
  keys: [
    { mark: "lit", label: "Lit: the step running, the storage choice, and cards for the user who is talking" },
    { mark: "raised", label: "Drawers by lifetime: temp: one turn, no prefix one session, user: one user, app: everyone" },
  ],
  caption: `The test is AI 420 Module 2's memory panel: Ana says she prefers email, adk web restarts, Ana returns, then Marcus asks. The facts are ADK's: an unprefixed key lives as long as its session; user: keys are shared by every session of one user_id; app: keys by every session of the app, so scoping them by customer is the tool's job; temp: keys are dropped when the turn ends and never saved. Without --session_service_uri, adk web keeps state in memory and a restart loses it. The payment turn is added here to show temp: and the rule that card numbers are never stored.`,
  body: `<div class="iso-stage" tabindex="0" role="slider" aria-label="Agent memory cabinet. Arrow keys step through the memory test; End runs it to the end; M chooses where the preference is stored; D connects or disconnects the database; hover or tap a drawer to read about it." aria-valuemin="0" aria-valuemax="6" aria-valuenow="0" aria-valuetext="ready">${svg}${calloutLayer(W, H)}</div>
<div class="pc-controls"><button type="button" class="pc-btn" data-prev aria-label="Back one step" disabled>←</button><button type="button" class="pc-btn pc-next" data-next><span>Run</span> →</button><button type="button" class="pc-btn" data-end aria-keyshortcuts="End">Run to end</button><span class="pc-right"></span><button type="button" class="pc-btn" data-storebtn aria-keyshortcuts="M">Store in <span>user:</span></button><button type="button" class="pc-btn" data-db aria-pressed="true" aria-keyshortcuts="D">SQLite</button>${LABELS_BUTTON}${EXPAND_BUTTON}<span class="pc-live" aria-live="polite" data-live></span></div>`,
});

const html = embedHtml({
  slug: "state-drawers",
  plate: plateBody,
  parts: partsHtml(DRAWERS.map((d) => PARTS.find((p) => p.id === d.id)).concat(PARTS.filter((p) => p.id === "db")), { tip: "Point at a drawer, or focus it, to find it in the figure. Click or press Enter to set up a run that shows it." }),
  css: CALLOUT_CSS,
  task: "Store the preference in app: as one list, with SQLite on, and run to the end. Who hears Ana's preference? Then switch SQLite off and run it again: what does Ana hear now?",
  live,
});
page("state-drawers", html, {
  title: "Anatomy of agent memory",
  lede: "A card cabinet with one drawer per ADK state prefix, wired to sessions.db: replay the course's memory test and see which drawer still holds Ana's preference after a restart, and who else can read it.",
  credit: `From AI 420 Module 2, Custom Tools, MCP &amp; Memory (City University of Seattle, CC BY 4.0). The memory test is the module simulator's Panel C.`,
});
