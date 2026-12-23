// Anatomy of a job queue, for AI 410 Module 3 (Lecture Part 3, "Async: moving slow work off the
// request path"). The lecture's own analogy: the waiter hands the kitchen a ticket and takes a
// number; the ticket number is the job_id and the cook in the back is the worker process.
//
// A ticket-rail bench. Requests ride in on the front lane to the API counter. In queue mode the
// counter prints a job ticket, hands back a stub with its job_id at once (about 50 ms), and the
// ticket rides the Redis rail to the worker. The worker is a separate station on its own mat
// (python worker.py): it takes the head ticket, lays the document on its platen, and its cutter
// chunks and embeds it into the Chroma drawer. The status board shows what GET /jobs/{id} returned
// at the client's last poll: queued, started, finished or failed. Switch the worker off and new
// tickets wait on the rail with no error (the lecture's most common AIC 3 bug). Switch the counter
// to inline and it does the ingest inside the request: the upload takes the whole ingest time, and
// a "hi" sent meanwhile waits at the gate behind it.
//
// The numbers are the lecture's: a 40-page PDF takes 25 seconds to ingest (0.625 s a page),
// POST /documents answers in about 50 ms with a job ID, the client polls every second or two
// (here every 2 s), and statuses go queued → started → finished / failed.
import { k, EXPAND_BUTTON, embedHtml, partsHtml, page } from "../tools/embed.mjs";
import { calloutLayer, CALLOUT_CSS, CALLOUT_JS, LABELS_BUTTON } from "../tools/callouts.mjs";

// ---------- the model ----------
const SEC_PER_PAGE = 25 / 40; // the lecture's worked example: 40 pages, 25 seconds
const ENQUEUE_S = 0.05; // POST /documents answers in about 50 ms
const POLL_S = 2; // the client asks GET /jobs/{id} every second or two
const SPEED = 5; // simulated seconds per real second, so a 25 s ingest plays in 5 s
const DOCS = [
  { name: "lecture-3.pdf", pages: 40 },
  { name: "syllabus.pdf", pages: 8 },
  { name: "handbook.pdf", pages: 24 },
  { name: "scan.pdf", pages: 12, fail: "no text to chunk", failAt: 0.12 },
];

// ---------- world ----------
const W = 640, H = 420;
const PLATE = { x: -152, y: -92, w: 292, d: 128, r: 9 };
const PLATE_H = 9, FOOT_H = 5;
const box = (cx, cy, w, d, r = 0.8) => ({ x: cx - w / 2, y: cy - d / 2, w, d, r });

// the API counter, back left, and its parts
const COUNTER = { x: -146, y: -84, w: 54, d: 48, r: 3 };
const COUNTER_H = 24;
const SLOT_X = -119, TICKET_Y = -63; // tickets leave the printer and hang in the plane y = -63
const PRINTER = box(SLOT_X, TICKET_Y, 22, 12, 1), PRINTER_H = 6;
const TIMER = { x: -142, y: -55.5, w: 19, d: 7.4, r: 0.6 };
const MODE = { x: -142, y: -45.4, w: 28, d: 4.6, r: 1 };
const MODE_X = [MODE.x + 5, MODE.x + MODE.w - 5]; // QUEUE, INLINE
const BUSY = [-101, -50];
// the response tray on the counter's right
const TRAY = { x: -91, y: -55, w: 19, d: 16, r: 0.8 };
const STUB = { w: 14, d: 8.6 };

// the Redis rail, overhead, from above the printer to above the worker
const RAIL = { x: -136, y: -69.75, w: 252, d: 3.5, r: 0.4 };
const RAIL_Z = 54, RAIL_H = 3.5;
const POSTS = [-84, 72];
const CARR = { w: 7, d: 9 }; // clip carriage on the rail
const TICKET = { w: 14, d: 0.6, z0: 34, z1: 51 };
const HEAD_X = 100; // over the worker's intake
const SLOT_STEP = 17;
const slotX = (i) => 82 - i * SLOT_STEP; // where the i-th waiting ticket stops

// the worker, back right, on its own mat
const MAT = { x: 76, y: -90, w: 60, d: 64, r: 3 };
const WORKER = { x: 80, y: -86, w: 52, d: 56, r: 3 };
const WORKER_H = 24;
const INTAKE = box(HEAD_X, TICKET_Y, 18, 2.6, 0.4);
const PLATEN = { x: 84, y: -58, w: 44, d: 17, r: 0.8 };
const DOC = { x: 89, y: -55.5, w: 32, d: 12 };
const BRIDGE = { y0: -60, y1: -39.5, x0: DOC.x - 1, x1: DOC.x + DOC.w + 1 };
const SWITCH = { x: 84, y: -37.5, w: 15, d: 4.6, r: 1 };
const SWITCH_X = [SWITCH.x + 3.8, SWITCH.x + SWITCH.w - 3.8]; // ON, OFF
const RUN_LAMP = [122, -35.2];

// the Chroma drawer, in front of the worker
const CHROMA = { x: 84, y: -21, w: 46, d: 27, r: 2 };
const CHROMA_H = 12;
const TILE = { w: 5, d: 3.6 };
const tileAt = (row, col) => [CHROMA.x + 5 + col * 6.4, CHROMA.y + 5.4 + row * 5];

// the request lane, front left, into the counter
const LANE = { x: -136, y: -36, w: 22, d: 66, r: 0.6 };
const LANE_X = -125, LANE_IN = 24, LANE_END = -30, GATE_Y = -17, WAIT_Y = -9;
const BASE_H = 2;
const GATE = { up: 12, down: 3.4 };

// the status board, front middle
const BOARD = { x: -104, y: -26, w: 136, d: 46, r: 2 };
const BOARD_H = 5;
const ROWS = 5;
const rowY = (i) => BOARD.y + 15 + i * 6.2;
const COLS = [BOARD.x + 66, BOARD.x + 84, BOARD.x + 102, BOARD.x + 120]; // queued, started, finished, failed
const POLL_LAMP = [BOARD.x + 36, BOARD.y + 5.4];

const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), [RAIL.x, RAIL.y, RAIL_Z + RAIL_H + 3], [RAIL.x + RAIL.w, RAIL.y + RAIL.d, RAIL_Z + RAIL_H + 3]],
  W, H, { pad: 14, azimuth: 60 },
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
const rightText = (x, y, z, text, size, tone = "mid", anchor = "start") => k.faceTextSvg(k.sideMatrix([x, y], z, P, "right"), text, { size, tone, anchor });
const pathAt = (pts, closed = false) => k.pathOf(pts.map(at), closed);

// ---------- bench plate ----------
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
  // the two paths, engraved: the request path in milliseconds, the background in seconds
  out.push(topText(-108, 28, 0, "REQUEST PATH · MILLISECONDS", 2.6, "lo"));
  out.push(topText(-50, -46, 0, "QUEUE · FIRST IN, FIRST OUT", 2.6, "lo"));
  // label plate, front right
  const label = { x: 40, y: 12, w: 58, d: 15, r: 1.2 };
  out.push(S(k.slabOf(label, 0, 0.8, P, 3), { tone: "mid", crease: "none" }));
  out.push(L(k.planOutline(k.insetPlan(label, 1.6), 0.8, P, 3), { tone: "faint" }));
  out.push(topText(label.x + 5, label.y + 7, 0.8, "AIC 3 · JOB QUEUE", 3, "mid"));
  out.push(topText(label.x + 5, label.y + 12, 0.8, "redis + rq", 2.4, "lo"));
  out.push(L(k.lineOnTop([label.x + 24, label.y + 11.2], [label.x + 56, label.y + 11.2], 0.8, P), { tone: "faint", free: true }));
  out.push(screws([[label.x + 2.6, label.y + 2.6], [label.x + label.w - 2.6, label.y + label.d - 2.6]], 0.8, 0.4));
  return out.join("");
}

// ---------- the request lane and its gate ----------
const lip = (plan) => S(k.slabOf({ ...plan, r: 0.4 }, BASE_H, 2.2, P, 1), { tone: "mid" });
function lane() {
  const out = [S(k.slabOf(LANE, 0, BASE_H, P, 2), { tone: "mid" })];
  const d = [];
  for (let y = LANE.y + 4; y <= LANE.y + LANE.d - 3; y += 5) d.push(k.lineOnTop([LANE.x + 1.6, y], [LANE.x + LANE.w - 1.6, y], BASE_H, P));
  out.push(L(d.join(""), { tone: "faint" }));
  out.push(lip({ x: LANE.x, y: LANE.y + 1, w: 1.6, d: LANE.d - 1 }));
  out.push(lip({ x: LANE.x + LANE.w - 1.6, y: LANE.y + 1, w: 1.6, d: LANE.d - 1 }));
  out.push(screws([[LANE_X, LANE.y + LANE.d - 3]], BASE_H, 0.35));
  return out.join("");
}
const GATE_POSTS = [LANE.x - 2.5, LANE.x + LANE.w + 2.5];
const gatePost = (x) => S(k.slabOf(box(x, GATE_Y, 3, 3, 0.5), 0, GATE.up + 4, P, 2, 0.3), { tone: "mid" }) + S(k.slabOf(box(x, GATE_Y, 5, 5, 0.8), 0, 1, P, 2), { tone: "lo" });
const barPlan = box(LANE_X, GATE_Y, LANE.w + 5, 1.8, 0.4);
const barSvg = () => S(k.slabOf(barPlan, GATE.up, 1.6, P, 2), { tone: "hi" });

// ---------- the API counter ----------
function counter() {
  const out = [S(k.slabOf(COUNTER, 0, COUNTER_H, P, 5, 0.8), { tone: "mid", inner: L(k.sideSeam(COUNTER, 3, P, 5), { tone: "faint" }) })];
  const fy = COUNTER.y + COUNTER.d;
  // the in-slot where requests enter, on the front face, over the lane
  out.push(L(pathAt([[LANE_X - 8, fy, BASE_H + 0.6], [LANE_X + 8, fy, BASE_H + 0.6], [LANE_X + 8, fy, BASE_H + 3], [LANE_X - 8, fy, BASE_H + 3]], true), { tone: "hi" }));
  out.push(frontText(COUNTER.x + 3, fy, COUNTER_H - 5, "POST /documents", 2.6, "mid"));
  out.push(frontText(COUNTER.x + 3, fy, COUNTER_H - 9.4, "uvicorn · main.py", 2.1, "lo"));
  out.push(rightText(COUNTER.x + COUNTER.w, -42, 12, "OUT", 2.2, "lo"));
  // vents along the back of the top
  out.push(L([0, 1, 2].map((j) => k.planOutline({ x: COUNTER.x + 26, y: COUNTER.y + 4 + j * 3.4, w: 14, d: 1.5, r: 0.6 }, COUNTER_H, P, 2)).join(""), { tone: "lo" }));
  out.push(topText(COUNTER.x + 4, COUNTER.y + 7.4, COUNTER_H, "API", 3.4, "mid"));
  // the response timer
  out.push(S(k.slabOf(TIMER, COUNTER_H, 0.6, P, 2), { tone: "lo", crease: "none" }));
  out.push(topText(TIMER.x + TIMER.w - 1.6, TIMER.y + 5, COUNTER_H + 0.6, "— ms", 3, "lo", "end", " data-timer"));
  out.push(topText(TIMER.x + TIMER.w + 2, TIMER.y + 5, COUNTER_H, "RESPONSE", 2, "lo"));
  // the mode slot: QUEUE or INLINE
  out.push(S(k.slabOf(MODE, COUNTER_H, 0.5, P, 2), { tone: "lo", crease: "none" }));
  out.push(L(k.lineOnTop([MODE_X[0], MODE.y + MODE.d / 2], [MODE_X[1], MODE.y + MODE.d / 2], COUNTER_H + 0.5, P), { tone: "faint" }) + screws([[MODE_X[0], MODE.y + MODE.d / 2], [MODE_X[1], MODE.y + MODE.d / 2]], COUNTER_H + 0.5, 0.35));
  out.push(topText(MODE.x, MODE.y + MODE.d + 3.6, COUNTER_H, "QUEUE", 2.2, "hi", "start", " data-queue-text"));
  out.push(topText(MODE.x + MODE.w, MODE.y + MODE.d + 3.6, COUNTER_H, "INLINE", 2.2, "lo", "end", " data-inline-text"));
  // busy lamp
  out.push(L(k.ring(BUSY[0], BUSY[1], 3, COUNTER_H, P, 20), { tone: "lo" }));
  out.push(`<g data-busy>${S(k.cylinder(BUSY[0], BUSY[1], 2, COUNTER_H, 1.2, P, 20), { tone: "mid" })}</g>`);
  out.push(topText(BUSY[0], BUSY[1] + 6.2, COUNTER_H, "BUSY", 2, "lo", "middle"));
  out.push(screws(k.corners(COUNTER, 3), COUNTER_H, 0.45));
  return out.join("");
}
const modeKnob = () => S(k.slabOf(box(MODE_X[0], MODE.y + MODE.d / 2, 3.6, 3.8, 0.8), COUNTER_H + 0.5, 1.4, P, 2, 0.3), { tone: "hi" });
// the ticket printer, split around the ticket plane so a ticket rises out of its slot
function printerBack() {
  const back = { ...PRINTER, d: TICKET_Y - 0.3 - PRINTER.y };
  return S(k.slabOf(back, COUNTER_H, PRINTER_H, P, 2, 0.4), { tone: "mid" }) +
    S(k.cylinder(PRINTER.x + 3, PRINTER.y + 2.6, 1.6, COUNTER_H + PRINTER_H, 3, P, 18), { tone: "mid" });
}
function printerFront() {
  const front = { ...PRINTER, y: TICKET_Y + 0.9, d: PRINTER.y + PRINTER.d - TICKET_Y - 0.9 };
  return S(k.slabOf(front, COUNTER_H, PRINTER_H, P, 2, 0.4), { tone: "mid" }) +
    frontText(PRINTER.x + 2, PRINTER.y + PRINTER.d, COUNTER_H + 3.6, "enqueue()", 1.8, "lo") +
    screws([[PRINTER.x + 2, PRINTER.y + PRINTER.d - 1.6], [PRINTER.x + PRINTER.w - 2, PRINTER.y + PRINTER.d - 1.6]], COUNTER_H + PRINTER_H, 0.35);
}
function tray() {
  const out = [S(k.slabOf(TRAY, 0, 3, P, 2, 0.4), { tone: "mid" })];
  out.push(L(k.planOutline(k.insetPlan(TRAY, 1.6), 3, P, 2), { tone: "lo" }));
  out.push(screws([[TRAY.x + TRAY.w - 2, TRAY.y + 2], [TRAY.x + TRAY.w - 2, TRAY.y + TRAY.d - 2]], 3, 0.35));
  return out.join("");
}

// ---------- the Redis rail ----------
function railPost(x) {
  const out = [S(k.slabOf(box(x, RAIL.y + RAIL.d / 2, 9, 9, 1), 0, 1.4, P, 2), { tone: "lo" })];
  out.push(S(k.slabOf(box(x, RAIL.y + RAIL.d / 2, 4, 4, 0.6), 1.4, RAIL_Z - 1.4, P, 2, 0.4), { tone: "mid", inner: L(k.sideSeam(box(x, RAIL.y + RAIL.d / 2, 4, 4, 0.6), RAIL_Z - 6, P, 2), { tone: "faint" }) }));
  out.push(screws([[x - 3.2, RAIL.y + RAIL.d / 2 - 3.2], [x + 3.2, RAIL.y + RAIL.d / 2 + 3.2]], 1.4, 0.35));
  return out.join("");
}
function rail() {
  const out = [S(k.slabOf(RAIL, RAIL_Z, RAIL_H, P, 2, 0.3), { tone: "mid" })];
  // a groove along the top the carriages ride in
  out.push(L(k.lineOnTop([RAIL.x + 2, RAIL.y + RAIL.d / 2], [RAIL.x + RAIL.w - 2, RAIL.y + RAIL.d / 2], RAIL_Z + RAIL_H, P), { tone: "lo" }));
  // ruler ticks on the front face, hanging from its top edge, a major every fifth
  const fy = RAIL.y + RAIL.d, ticks = [];
  for (let i = 0, x = RAIL.x + 6; x <= RAIL.x + RAIL.w - 6; x += 4, i++) {
    if (x > -108 && x < -90) continue; // the name plate
    ticks.push(pathAt([[x, fy, RAIL_Z + RAIL_H], [x, fy, RAIL_Z + RAIL_H - (i % 5 === 0 ? 1.6 : 0.9)]]));
  }
  out.push(L(ticks.join(""), { tone: "lo" }));
  out.push(frontText(-106, fy, RAIL_Z + 0.8, "REDIS", 1.9, "mid"));
  // end stops
  for (const x of [RAIL.x + 1.5, RAIL.x + RAIL.w - 1.5]) out.push(S(k.slabOf(box(x, RAIL.y + RAIL.d / 2, 3, 5, 0.4), RAIL_Z + RAIL_H, 2.4, P, 2), { tone: "mid" }));
  return out.join("");
}

// ---------- the worker ----------
function workerBody() {
  const out = [S(k.slabOf(MAT, 0, 1, P, 3), { tone: "lo", crease: "none" })];
  out.push(topText(MAT.x + 3, MAT.y + MAT.d - 1.4, 1, "SEPARATE PROCESS", 2, "lo"));
  out.push(S(k.slabOf(WORKER, 1, WORKER_H - 1, P, 5, 0.8), { tone: "mid", inner: L(k.sideSeam(WORKER, 4, P, 5), { tone: "faint" }) }));
  const fy = WORKER.y + WORKER.d, z = WORKER_H;
  out.push(frontText(WORKER.x + 4, fy, WORKER_H - 5, "python worker.py", 2.6, "mid"));
  out.push(frontText(WORKER.x + 4, fy, WORKER_H - 9.4, "ingest_document_job", 2.1, "lo"));
  // the intake slot under the head of the rail
  out.push(S(k.slabOf(INTAKE, z, 0.3, P, 1), { tone: "lo", crease: "none" }));
  out.push(topText(INTAKE.x + INTAKE.w + 2, INTAKE.y + 2, z, "NEXT JOB", 2, "lo"));
  // vents on the back corner
  out.push(L([0, 1, 2].map((j) => k.planOutline({ x: WORKER.x + 5, y: WORKER.y + 4 + j * 3.4, w: 14, d: 1.5, r: 0.6 }, z, P, 2)).join(""), { tone: "lo" }));
  // the platen the document lies on, with its bridge rails either side
  out.push(S(k.slabOf(PLATEN, z, 0.4, P, 2), { tone: "lo", crease: "none" }));
  for (const y of [BRIDGE.y0, BRIDGE.y1]) {
    out.push(S(k.slabOf({ x: BRIDGE.x0 - 2, y: y - 1, w: BRIDGE.x1 - BRIDGE.x0 + 4, d: 2, r: 0.4 }, z, 1, P, 1), { tone: "mid" }));
    out.push(screws([[BRIDGE.x0 - 1, y], [BRIDGE.x1 + 1, y]], z + 1, 0.3));
  }
  // the power switch and the running lamp
  out.push(S(k.slabOf(SWITCH, z, 0.5, P, 2), { tone: "lo", crease: "none" }));
  out.push(L(k.lineOnTop([SWITCH_X[0], SWITCH.y + SWITCH.d / 2], [SWITCH_X[1], SWITCH.y + SWITCH.d / 2], z + 0.5, P), { tone: "faint" }) + screws([[SWITCH_X[0], SWITCH.y + SWITCH.d / 2], [SWITCH_X[1], SWITCH.y + SWITCH.d / 2]], z + 0.5, 0.35));
  out.push(topText(SWITCH.x + SWITCH.w + 2, SWITCH.y + 3, z, "ON", 2.2, "hi", "start", " data-on-text"));
  out.push(topText(SWITCH.x + SWITCH.w + 8, SWITCH.y + 3, z, "OFF", 2.2, "lo", "start", " data-off-text"));
  out.push(L(k.ring(RUN_LAMP[0], RUN_LAMP[1], 3, z, P, 20), { tone: "lo" }));
  out.push(`<g data-run>${S(k.cylinder(RUN_LAMP[0], RUN_LAMP[1], 2, z, 1.2, P, 20), { tone: "mid" })}</g>`);
  out.push(topText(RUN_LAMP[0] + 4.6, RUN_LAMP[1] + 1, z, "RUN", 2, "lo"));
  out.push(screws(k.corners(WORKER, 3), z, 0.45));
  return out.join("");
}
const switchKnob = () => S(k.slabOf(box(SWITCH_X[0], SWITCH.y + SWITCH.d / 2, 4, 5, 0.8), WORKER_H + 0.5, 2, P, 2, 0.3), { tone: "hi" });

// ---------- the Chroma drawer ----------
function chroma() {
  const out = [S(k.slabOf(CHROMA, 0, CHROMA_H, P, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(CHROMA, 3, P, 4), { tone: "faint" }) })];
  const well = k.insetPlan(CHROMA, 2.4);
  out.push(S(k.slabOf(well, CHROMA_H, 0.3, P, 2), { tone: "lo", crease: "none" }));
  out.push(frontText(CHROMA.x + 3, CHROMA.y + CHROMA.d, CHROMA_H - 3.4, "CHROMA", 2.6, "mid"));
  // the drawer pull
  out.push(S(k.slabOf(box(CHROMA.x + CHROMA.w - 9, CHROMA.y + CHROMA.d + 0.6, 10, 1.2, 0.4), 4, 2, P, 2), { tone: "mid" }));
  // tiles: one row per ingested document, six chunks a row
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
    const [x, y] = tileAt(r, c);
    out.push(`<g data-tile="${r * 6 + c}" style="opacity:0">${S(k.slabOf({ x, y, w: TILE.w, d: TILE.d, r: 0.3 }, CHROMA_H + 0.3, 0.6, P, 1), { tone: "hi", crease: "none" })}</g>`);
  }
  return out.join("");
}

// ---------- the status board ----------
function board() {
  const out = [S(k.slabOf(BOARD, 0, BOARD_H, P, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(BOARD, 1.6, P, 4), { tone: "faint" }) })];
  const z = BOARD_H, x0 = BOARD.x;
  out.push(topText(x0 + 5, BOARD.y + 6.4, z, "GET /jobs/{id}", 2.8, "mid"));
  out.push(topText(POLL_LAMP[0] + 4.4, POLL_LAMP[1] + 1, z, "POLL · EVERY 2 S", 2, "lo"));
  out.push(L(k.ring(POLL_LAMP[0], POLL_LAMP[1], 2.6, z, P, 18), { tone: "lo" }));
  out.push(`<g data-poll>${S(k.cylinder(POLL_LAMP[0], POLL_LAMP[1], 1.7, z, 1, P, 18), { tone: "mid" })}</g>`);
  ["QUEUED", "STARTED", "FINISHED", "FAILED"].forEach((t, i) => out.push(topText(COLS[i], BOARD.y + 10.6, z, t, 1.9, "lo", "middle")));
  out.push(topText(x0 + 5, BOARD.y + 10.6, z, "JOB", 1.9, "lo"));
  out.push(topText(x0 + 17, BOARD.y + 10.6, z, "DOCUMENT", 1.9, "lo"));
  out.push(L(k.lineOnTop([x0 + 3, BOARD.y + 11.8], [x0 + BOARD.w - 3, BOARD.y + 11.8], z, P), { tone: "faint" }) + screws([[x0 + 3, BOARD.y + 11.8], [x0 + BOARD.w - 3, BOARD.y + 11.8]], z, 0.35));
  for (let i = 0; i < ROWS; i++) {
    const y = rowY(i);
    out.push(`<g data-row="${i}">`);
    out.push(topText(x0 + 5, y + 1.1, z, "", 2.2, "mid", "start", " data-id"));
    out.push(topText(x0 + 17, y + 1.1, z, "", 2.2, "lo", "start", " data-doc"));
    COLS.forEach((cx, c) => {
      out.push(L(k.ring(cx, y, 1.9, z, P, 16), { tone: "faint" }));
      out.push(`<g data-cell="${c}">${S(k.cylinder(cx, y, 1.3, z, 0.8, P, 16), { tone: "mid" })}</g>`);
    });
    out.push(`</g>`);
  }
  out.push(screws(k.corners(BOARD, 2.6), z, 0.4));
  return out.join("");
}

// ---------- moving parts, built once here and copied in the page ----------
function ticketSvg() {
  const carr = box(0, RAIL.y + RAIL.d / 2 + 1.5, CARR.w, CARR.d, 0.8);
  const hanger = box(0, TICKET_Y - 1.2, 1.2, 1.4, 0.2);
  const t = { x: -TICKET.w / 2, y: TICKET_Y - TICKET.d / 2, w: TICKET.w, d: TICKET.d, r: 0.2 };
  const fy = TICKET_Y + TICKET.d / 2;
  return S(k.slabOf(carr, RAIL_Z + RAIL_H, 2.2, P, 2, 0.4), { tone: "mid" }) +
    Dt([at([-1.8, carr.y + carr.d / 2, RAIL_Z + RAIL_H + 2.2]), at([1.8, carr.y + carr.d / 2, RAIL_Z + RAIL_H + 2.2])], { size: 0.35 }) +
    S(k.slabOf(hanger, TICKET.z1, RAIL_Z + RAIL_H + 1 - TICKET.z1, P, 1), { tone: "mid" }) +
    S(k.slabOf(t, TICKET.z0, TICKET.z1 - TICKET.z0, P, 1), {
      tone: "hi", crease: "none",
      inner: frontText(-TICKET.w / 2 + 1.4, fy, TICKET.z1 - 3.6, "job", 1.8, "lo") +
        frontText(-TICKET.w / 2 + 1.4, fy, TICKET.z1 - 7.4, "", 2.6, "hi", "start", " data-tid") +
        frontText(-TICKET.w / 2 + 1.4, fy, TICKET.z1 - 10.6, "", 1.6, "lo", "start", " data-tdoc"),
    });
}
const docSvg = () => S(k.slabOf({ x: DOC.x, y: DOC.y, w: DOC.w, d: DOC.d, r: 0.4 }, WORKER_H + 0.4, 0.5, P, 1), {
  tone: "hi", crease: "none",
  inner: topText(DOC.x + 2, DOC.y + 4.4, WORKER_H + 0.9, "", 2.2, "hi", "start", " data-pdoc") + topText(DOC.x + 2, DOC.y + 8.4, WORKER_H + 0.9, "", 1.9, "lo", "start", " data-ppages"),
});
function bridgeSvg() {
  const z = WORKER_H + 1;
  return S(k.slabOf(box(0, BRIDGE.y0, 4, 3, 0.4), z, 4, P, 2), { tone: "mid" }) +
    S(k.slabOf(box(0, (BRIDGE.y0 + BRIDGE.y1) / 2, 2.4, BRIDGE.y1 - BRIDGE.y0 + 3, 0.4), z + 4, 2.4, P, 2), { tone: "mid" }) +
    S(k.slabOf(box(0, (BRIDGE.y0 + BRIDGE.y1) / 2, 0.8, DOC.d + 1, 0.2), WORKER_H + 1, 3, P, 1), { tone: "hi" }) +
    S(k.slabOf(box(0, BRIDGE.y1, 4, 3, 0.4), z, 4, P, 2), { tone: "mid" });
}
// a request card on the lane: a document or a chat message
function cardSvg(kind) {
  const plan = kind === "doc" ? box(0, 0, 14, 17, 0.5) : box(0, 0, 10, 7, 0.5);
  const z = BASE_H + 0.8;
  return S(k.slabOf(plan, BASE_H, 0.8, P, 1), {
    tone: "hi", crease: "none",
    inner: kind === "doc"
      ? topText(plan.x + 1.4, -3.6, z, "PDF", 2.2, "hi") + topText(plan.x + 1.4, 0.6, z, "", 1.6, "lo", "start", " data-cname") + topText(plan.x + 1.4, 4.4, z, "", 1.6, "lo", "start", " data-cpages")
      : topText(0, 1.2, z, '"hi"', 2.6, "hi", "middle"),
  });
}
function stubSvg() {
  const plan = box(0, 0, STUB.w, STUB.d, 0.4), z = 3;
  return S(k.slabOf(plan, z, 0.5, P, 1), { tone: "hi", crease: "none", inner: topText(plan.x + 1.2, -0.8, z + 0.5, "", 1.6, "lo", "start", " data-skey") + topText(plan.x + 1.2, 2.8, z + 0.5, "", 2.2, "hi", "start", " data-sval") });
}

// ---------- assemble ----------
const part = (id, svg) => `<g data-part="${id}">${svg}</g>`;
const FIGURE_LABEL = `A ticket-rail bench for a job queue. Requests ride a lane at the front left into an API counter. In queue mode the counter prints a job ticket, hands back a stub with the job ID in about 50 milliseconds, and the ticket rides an overhead Redis rail to a worker station on its own mat at the back right. The worker takes the head ticket, lays the document on its platen and a cutter chunks it into a Chroma drawer. A status board at the front shows what each poll of GET /jobs/{id} returned: queued, started, finished or failed. Switched off, the worker leaves tickets waiting on the rail with no error. In inline mode the counter does the ingest itself, and a chat message waits at a gate until it is done.`;

const BODY = [
  plate(),
  part("rail", railPost(POSTS[0]) + railPost(POSTS[1])),
  part("worker", workerBody()),
  part("api", counter() + printerBack() + `<g data-modeknob>${modeKnob()}</g>`),
  part("rail", rail()),
  `<g data-tickets></g>`,
  part("api", printerFront()),
  part("worker", `<g data-doc style="opacity:0">${docSvg()}</g><g data-bridge>${bridgeSvg()}</g><g data-switch>${switchKnob()}</g>`),
  part("api", tray() + `<g data-stubs></g>`),
  part("chroma", chroma()),
  part("lane", lane() + gatePost(GATE_POSTS[0])),
  `<g data-cards-back></g>`,
  part("lane", `<g data-bar>${barSvg()}</g>` + gatePost(GATE_POSTS[1])),
  `<g data-cards-front></g>`,
  part("board", board()),
];
const svg = k.figureSvg({ width: W, height: H, label: FIGURE_LABEL, body: BODY });

// ---------- parts ----------
const PARTS = [
  { id: "api", act: "upload", title: "API counter", fact: "POST /documents · enqueue, return {\"job_id\"} in ~50 ms", text: "The producer. upload_document never calls the ingest function: queue.enqueue() records \"someone should run this, with this path\" in Redis and the counter hands back a stub with the job_id at once. Switch it to INLINE and it does the 25-second ingest inside the request instead." },
  { id: "rail", act: "upload", title: "Redis rail", fact: "Redis (Upstash) · holds jobs in order, first in, first out", text: "The queue. Each ticket is one job: a function name and its argument, a path, not the whole file. Tickets wait here, in order, until a worker takes them. The rail stores work; it never does any." },
  { id: "worker", act: "worker", title: "Worker", fact: "python worker.py · a separate process, in its own terminal", text: "The consumer. It takes the head ticket, runs ingest_document_job (chunk, embed, insert into Chroma) and takes the next. It runs as its own process, so the API stays free. Switch it OFF: new tickets sit on queued forever and nothing errors. That is the most common AIC 3 bug." },
  { id: "chroma", act: "worker", title: "Chroma drawer", fact: "Chroma · where the chunks and their embeddings land", text: "One row of chunks for each document the worker finished. The work takes just as long as it did inline; it just no longer blocks anyone." },
  { id: "board", act: "poll", title: "Status board", fact: "GET /jobs/{id} · queued → started → finished / failed", text: "What the client saw at its last poll. It asks every 2 seconds until the job is finished or failed, so the board can lag the worker by up to one poll. AIC 4 replaces polling with a push notification." },
  { id: "lane", act: "hi", title: "Request lane and gate", fact: "the request path · everything between a request arriving and its response", text: "Documents and chat messages ride in here. In queue mode the gate stays up and a \"hi\" is answered at once. In inline mode the counter is busy for the whole ingest, the gate drops, and the \"hi\" waits behind the upload." },
];

const unit = (vector) => { const o = at([0, 0, 0]); const p = at(vector); return [p[0] - o[0], p[1] - o[1]]; };
const DATA = {
  EX: unit([1, 0, 0]), EY: unit([0, 1, 0]), EZ: unit([0, 0, 1]),
  P, W, H, SPEED, SEC_PER_PAGE, ENQUEUE_S, POLL_S, DOCS, ROWS,
  slot0: slotX(0), slotStep: SLOT_STEP, headX: HEAD_X, entryX: SLOT_X, worker: WORKER, workerH: WORKER_H,
  lane: { x: LANE_X, in: LANE_IN, end: LANE_END, gate: GATE_Y, wait: WAIT_Y }, gate: GATE,
  bridge: BRIDGE, doc: DOC, modeX: MODE_X, switchX: SWITCH_X,
  stub: { from: [TRAY.x - 4, TRAY.y + TRAY.d / 2], to: [TRAY.x + TRAY.w / 2 + 0.5, TRAY.y + TRAY.d / 2] },
  svg: { ticket: ticketSvg(), doc: cardSvg("doc"), hi: cardSvg("hi"), stub: stubSvg() },
  parts: Object.fromEntries(PARTS.map(({ id, act, fact }) => [id, { act, fact }])),
  callAt: {
    api: at([PRINTER.x + 4, PRINTER.y + 2, COUNTER_H + PRINTER_H]),
    busy: at([BUSY[0], BUSY[1], COUNTER_H + 1.2]),
    rail: at([0, RAIL.y + RAIL.d / 2, RAIL_Z + RAIL_H]),
    worker: at([RUN_LAMP[0], RUN_LAMP[1], WORKER_H + 1.2]),
    intake: at([HEAD_X, TICKET_Y, RAIL_Z + RAIL_H + 2]),
    chroma: at([CHROMA.x + 20, CHROMA.y + 13, CHROMA_H]),
    poll: at([POLL_LAMP[0], POLL_LAMP[1], BOARD_H + 1]),
    gate: at([LANE_X, GATE_Y, GATE.up + 1.6]),
    tray: at([TRAY.x + TRAY.w / 2, TRAY.y + TRAY.d / 2, 3.5]),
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
const btn = (name) => ROOT.querySelector("[data-" + name + "]");
const uploadBtn = btn("upload"), hiBtn = btn("hi"), workerBtn = btn("workerbtn"), modeBtn = btn("modebtn"), resetBtn = btn("reset");
const docName = ROOT.querySelector("[data-docname]");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const q = (sel) => stage.querySelector(sel);
const ticketsEl = q("[data-tickets]"), stubsEl = q("[data-stubs]"), cardsBack = q("[data-cards-back]"), cardsFront = q("[data-cards-front]");
const docEl = q("[data-doc]"), bridgeEl = q("[data-bridge]"), switchEl = q("[data-switch]"), modeKnobEl = q("[data-modeknob]"), barEl = q("[data-bar]");
const timerEl = q("[data-timer]"), busyEl = q("[data-busy]"), runEl = q("[data-run]"), pollEl = q("[data-poll]");
const onText = q("[data-on-text]"), offText = q("[data-off-text]"), queueText = q("[data-queue-text]"), inlineText = q("[data-inline-text]");
const tiles = [...stage.querySelectorAll("[data-tile]")].sort((a, b) => a.dataset.tile - b.dataset.tile);
const rows = [...stage.querySelectorAll("[data-row]")].sort((a, b) => a.dataset.row - b.dataset.row);
const groups = [...stage.querySelectorAll("[data-part]")];

const shift = (dx, dy, dz) => [D.EX[0] * dx + D.EY[0] * dy + D.EZ[0] * dz, D.EX[1] * dx + D.EY[1] * dy + D.EZ[1] * dz];
const setT = (el, [x, y]) => { const t = Math.abs(x) < 0.005 && Math.abs(y) < 0.005 ? "" : "translate(" + x.toFixed(2) + " " + y.toFixed(2) + ")"; if (el._t !== t) { el._t = t; t ? el.setAttribute("transform", t) : el.removeAttribute("transform"); } };
const setO = (el, o) => { const v = o >= 0.999 ? "" : Math.max(0, o).toFixed(2); if (el._o !== v) { el._o = v; el.style.opacity = v; } };
const setLit = (el, on) => { const s = el.querySelector(".iso-solid") || el; if (on) s.setAttribute("data-lit", ""); else s.removeAttribute("data-lit"); };
const setText = (el, t) => { if (el.textContent !== t) el.textContent = t; };
const setTone = (el, t) => { if (el.getAttribute("data-tone") !== t) el.setAttribute("data-tone", t); };
const follow = (x, target, rate, dt) => { const nx = target + (x - target) * Math.exp(-rate * dt); return Math.abs(nx - target) < 0.02 ? target : nx; };
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const make = (html) => { const g = document.createElementNS("http://www.w3.org/2000/svg", "g"); g.innerHTML = html; return g; };
const secs = (s) => (s < 1 ? Math.round(s * 1000) + " ms" : s.toFixed(1) + " s");
const durOf = (doc) => doc.pages * D.SEC_PER_PAGE;
function announce(text) { if (liveText.textContent !== text) liveText.textContent = text; }

// ---------- the simulation: pure state, advanced in simulated seconds ----------
let S0;
function fresh() {
  return { t: 0, mode: "queue", workerOn: true, stopping: false, jobs: [], queue: [], current: null, inline: null, waiting: [], nextId: 0, docIx: 0, rowsDone: [], lastPoll: 0, events: {} };
}
let st = fresh();
const ids = ["a41c", "7f3a", "c9e2", "1b07", "e58d", "36fa", "d20b", "94c1", "5e6d", "b8a3", "0c4f", "fa17"];
const event = (key, text, ttl = 2.6) => { st.events[key] = { text, until: performance.now() / 1000 + ttl }; if (!touring) announce(text); };
const eventText = (key) => { const e = st.events[key]; return e && e.until > performance.now() / 1000 ? e.text : null; };

// visuals that follow the state
const tickets = new Map(); // job id -> { el, x, z, o }
const cards = []; // { kind, doc, el, y, o, arrived }
const stubs = []; // { el, x, o, born }

function nextDoc() { const d = D.DOCS[st.docIx % D.DOCS.length]; return d; }
function upload(doc) {
  doc = doc || nextDoc();
  st.docIx = (D.DOCS.indexOf(doc) + 1) % D.DOCS.length;
  fillDocName();
  const el = make(D.svg.doc);
  setText(el.querySelector("[data-cname]"), doc.name);
  setText(el.querySelector("[data-cpages]"), doc.pages + " pages");
  cardsFront.appendChild(el);
  cards.push({ kind: "doc", doc, el, y: D.lane.in, o: 0, sent: st.t });
  run();
}
function sayHi() {
  const el = make(D.svg.hi);
  cardsFront.appendChild(el);
  cards.push({ kind: "hi", el, y: D.lane.in, o: 0, sent: st.t });
  run();
}
const apiBusy = () => !!st.inline;
// a card reaching the counter
function arrive(c) {
  if (c.kind === "hi") {
    const waited = c.waited || 0;
    event("hi", 'POST /chat "hi" · answered · waited ' + (waited < 0.05 ? "0 s" : secs(waited)));
    setText(timerEl, "hi " + (waited < 0.05 ? "0 s" : secs(waited)));
    return;
  }
  if (st.mode === "inline") {
    st.inline = { doc: c.doc, start: st.t, dur: c.doc.fail ? durOf(c.doc) * c.doc.failAt : durOf(c.doc) };
    event("api", "POST /documents · ingesting inside the request…");
    return;
  }
  const id = ids[st.nextId++ % ids.length];
  const job = { id, doc: c.doc, status: "queued", seen: null, polled: -1, enq: st.t, progress: 0 };
  st.jobs.push(job); st.queue.push(job);
  // the stub goes back at once: the response doesn't wait for the work
  stub('{"job_id":', '"' + id + '"');
  setText(timerEl, Math.round(D.ENQUEUE_S * 1000) + " ms");
  event("api", 'POST /documents → {"job_id": "' + id + '"} · 50 ms');
  const el = make(D.svg.ticket);
  setText(el.querySelector("[data-tid]"), id);
  setText(el.querySelector("[data-tdoc]"), job.doc.name);
  ticketsEl.appendChild(el);
  tickets.set(id, { el, x: D.entryX, z: -8, o: 0 });
}
function stub(key, val) {
  const el = make(D.svg.stub);
  setText(el.querySelector("[data-skey]"), key);
  setText(el.querySelector("[data-sval]"), val);
  stubsEl.appendChild(el);
  stubs.push({ el, x: 0, o: 0, born: performance.now(), inline: st.mode === "inline" });
  while (stubs.length > 2) { const s = stubs.shift(); s.el.remove(); }
}

function step(dt) {
  st.t += dt;
  // inline ingest occupies the counter
  if (st.inline && st.t - st.inline.start >= st.inline.dur) {
    const d = st.inline, took = st.t - d.start;
    st.inline = null;
    if (d.doc.fail) { stub("HTTP", "500"); event("api", "POST /documents → HTTP 500 after " + secs(took) + " · " + d.doc.fail); }
    else { stub('{"status":', '"done"}'); addRow(d.doc); event("api", "POST /documents → done · took " + secs(took)); }
    setText(timerEl, secs(took));
  }
  // the worker
  if (st.current) {
    const j = st.current;
    j.progress = Math.min(1, (st.t - j.start) / durOf(j.doc));
    if (j.doc.fail && j.progress >= j.doc.failAt) { j.status = "failed"; j.end = st.t; st.current = null; event("worker", "worker · " + j.doc.name + " failed: " + j.doc.fail + " · the API is fine"); }
    else if (j.progress >= 1) { j.status = "finished"; j.end = st.t; st.current = null; addRow(j.doc); event("worker", "worker · " + j.doc.name + " finished in " + secs(durOf(j.doc))); }
    if (!st.current && st.stopping) { st.stopping = false; st.workerOn = false; event("worker", "worker stopped (warm shutdown after its job)"); }
  }
  if (!st.current && st.workerOn && st.queue.length) {
    const j = st.queue.shift();
    j.status = "started"; j.start = st.t; j.progress = 0;
    st.current = j;
  }
  // the client polls every POLL_S while it has a job that isn't done
  if (st.t - st.lastPoll >= D.POLL_S) {
    st.lastPoll = st.t;
    const open = st.jobs.filter((j) => j.seen !== "finished" && j.seen !== "failed");
    if (open.length) {
      pollFlash = 1;
      for (const j of open) {
        const was = j.seen;
        j.seen = j.status;
        if (was !== j.seen) event("poll", "GET /jobs/" + j.id + ' → "' + j.seen + '"', 2.2);
      }
    }
  }
}
function addRow(doc) { st.rowsDone.push(doc.name); if (st.rowsDone.length > 4) st.rowsDone.shift(); tileBorn = performance.now(); }
let pollFlash = 0, tileBorn = 0;

// ---------- the user's controls ----------
function setWorker(on) {
  if (on) { st.workerOn = true; st.stopping = false; event("worker", st.queue.length ? "worker started · takes the " + st.queue.length + " waiting" : "worker started · waiting for a job"); }
  else if (st.current) { st.stopping = true; event("worker", "stopping · finishes " + st.current.doc.name + " first"); }
  else { st.workerOn = false; event("worker", "worker stopped · new jobs will wait on queued"); }
  controls(); run();
}
function setMode(m) {
  if (m === st.mode) return;
  st.mode = m;
  event("api", m === "inline" ? "INLINE · the request does the ingest itself" : "QUEUE · enqueue and answer at once");
  controls(); run();
}
function reset() {
  for (const [, t] of tickets) t.el.remove();
  tickets.clear();
  for (const c of cards) c.el.remove();
  cards.length = 0;
  for (const s of stubs) s.el.remove();
  stubs.length = 0;
  st = fresh();
  setText(timerEl, "— ms");
  controls(); fillDocName(); run();
}
function fillDocName() { const d = nextDoc(); docName.textContent = d.name; }
function controls() {
  workerBtn.setAttribute("aria-pressed", String(!st.workerOn || st.stopping));
  workerBtn.querySelector("span").textContent = st.workerOn && !st.stopping ? "on" : st.stopping ? "stopping" : "off";
  modeBtn.setAttribute("aria-pressed", String(st.mode === "inline"));
  modeBtn.querySelector("span").textContent = st.mode;
  setTone(onText, st.workerOn ? "hi" : "lo");
  setTone(offText, st.workerOn ? "lo" : "hi");
  setTone(queueText, st.mode === "queue" ? "hi" : "lo");
  setTone(inlineText, st.mode === "inline" ? "hi" : "lo");
}

// ---------- drawing the state ----------
let selected = null, switchK = 0, modeK = 0, bar = 0, bridgeX = 0, docO = 0;
function update(dt, calm) {
  let busy = false;
  const go = (x, target, rate) => { const nx = calm ? target : follow(x, target, rate, dt); if (nx !== target) busy = true; return nx; };
  // tickets: waiting ones line up from the head; the running one goes down the intake
  const waitingIx = new Map(st.queue.map((j, i) => [j.id, i]));
  for (const [id, t] of tickets) {
    if (waitingIx.has(id)) {
      // rise out of the printer onto the rail, then ride to its place in the line
      t.z = go(t.z, 0, 6);
      if (t.z > -0.6) t.x = go(t.x, D.slot0 - waitingIx.get(id) * D.slotStep, 2.4);
      t.o = go(t.o, 1, 6);
    } else {
      // taken: ride to the head, then drop into the worker's intake and fade before the slot
      t.x = go(t.x, D.headX, 4);
      if (Math.abs(t.x - D.headX) < 0.6) t.z = go(t.z, -9, 4);
      t.o = Math.max(0, Math.min(t.o, 1 + t.z / 7));
      if (calm) { t.z = -9; t.o = 0; }
    }
    setT(t.el, shift(t.x, 0, t.z));
    setO(t.el, t.o);
    if (!waitingIx.has(id) && t.z <= -6.9) { t.el.remove(); tickets.delete(id); }
  }
  // cards on the lane; a card held at the gate counts the simulated seconds it waits
  for (let i = cards.length - 1; i >= 0; i--) {
    const c = cards[i];
    const stop = !apiBusy() ? null : c.y > D.lane.gate ? (c.kind === "hi" ? D.lane.wait : D.lane.wait + 10) : D.lane.end + 7;
    const target = stop != null ? stop : D.lane.end;
    if (stop != null && Math.abs(c.y - stop) < 1.5) { c.waited = (c.waited || 0) + dt * D.SPEED; c.held = true; }
    c.y = go(c.y, target, 2.2);
    c.o = go(c.o, c.y < D.lane.end + 6 ? 0 : 1, 5);
    const slot = c.y < D.lane.gate ? cardsBack : cardsFront;
    if (c.el.parentNode !== slot) slot.appendChild(c.el);
    setT(c.el, shift(D.lane.x, c.y, 0));
    setO(c.el, c.o);
    if (c.y <= D.lane.end + 0.5) { arrive(c); c.el.remove(); cards.splice(i, 1); }
  }
  // stubs slide out onto the tray, then fade
  const now = performance.now();
  for (let i = stubs.length - 1; i >= 0; i--) {
    const s = stubs[i], age = (now - s.born) / 1000;
    s.x = go(s.x, 1, 5);
    s.o = go(s.o, age > 6 && i < stubs.length - 1 ? 0 : 1, 4);
    const fx = D.stub.from[0] + (D.stub.to[0] - D.stub.from[0]) * ease(s.x);
    setT(s.el, shift(fx, D.stub.to[1], i === stubs.length - 1 ? 0.5 : 0));
    setO(s.el, s.o);
  }
  // the worker: document on the platen, the cutter's bridge across it
  const j = st.current;
  docO = go(docO, j ? 1 : 0, 6);
  setO(docEl, docO);
  if (j) { setText(docEl.querySelector("[data-pdoc]"), j.doc.name); setText(docEl.querySelector("[data-ppages]"), j.doc.pages + " pages · " + Math.round(j.progress * 100) + "%"); }
  const bx = D.bridge.x0 + (D.bridge.x1 - D.bridge.x0) * (j ? j.progress : 0);
  bridgeX = go(bridgeX, bx, j ? 14 : 3);
  setT(bridgeEl, shift(bridgeX, 0, 0));
  switchK = go(switchK, st.workerOn && !st.stopping ? 0 : 1, 6);
  setT(switchEl, shift((D.switchX[1] - D.switchX[0]) * ease(switchK), 0, 0));
  modeK = go(modeK, st.mode === "inline" ? 1 : 0, 6);
  setT(modeKnobEl, shift((D.modeX[1] - D.modeX[0]) * ease(modeK), 0, 0));
  bar = go(bar, apiBusy() ? 1 : 0, 6);
  setT(barEl, shift(0, 0, (D.gate.down - D.gate.up) * ease(bar)));
  setLit(busyEl, apiBusy());
  setLit(runEl, st.workerOn && !!j);
  setO(runEl, st.workerOn ? 1 : 0.35);
  // poll lamp: a short envelope on every poll
  pollFlash = go(pollFlash, 0, 5);
  setLit(pollEl, pollFlash > 0.4);
  // the board: the last five jobs, each as the client last saw it
  const shown = st.jobs.slice(-D.ROWS);
  rows.forEach((row, i) => {
    const job = shown[i];
    setText(row.querySelector("[data-id]"), job ? job.id : "");
    setText(row.querySelector("[data-doc]"), job ? job.doc.name : "");
    const cells = [...row.querySelectorAll("[data-cell]")].sort((a, b) => a.dataset.cell - b.dataset.cell);
    const c = job && job.seen ? ["queued", "started", "finished", "failed"].indexOf(job.seen) : -1;
    cells.forEach((el, n) => { setLit(el, n === c); setO(el, job ? 1 : 0.3); });
  });
  // the Chroma drawer: a row of six chunks per finished document, newest at the front
  const n = st.rowsDone.length, cut = j && !j.doc.fail ? Math.floor(j.progress * 6) : 0;
  const tileAge = Math.min(1, (now - tileBorn) / 500);
  tiles.forEach((el, ix) => {
    const r = Math.floor(ix / 6), c = ix % 6;
    let o = r < n ? (r === n - 1 ? (calm ? 1 : tileAge) : 1) : 0;
    if (r === n && c < cut) o = 0.45; // the current document, chunk by chunk
    setO(el, o);
  });
  if (tileAge < 1) busy = true;
  return busy || tickets.size > 0 || cards.length > 0 || pollFlash > 0;
}

function select(id) {
  if (selected === id) return;
  selected = id;
  for (const g of groups) { if (id && g.dataset.part === id) g.setAttribute("data-on", ""); else g.removeAttribute("data-on"); }
  if (id) stage.setAttribute("data-focus", ""); else stage.removeAttribute("data-focus");
  for (const item of items) { if (item.dataset.select === id) item.setAttribute("data-on", ""); else item.removeAttribute("data-on"); }
  if (id) announce(D.parts[id].fact);
}

function readoutText() {
  if (selected) return D.parts[selected].fact;
  const qn = st.queue.length;
  const w = st.stopping ? "worker stopping" : st.workerOn ? (st.current ? "worker busy" : "worker idle") : "worker off";
  return "t " + st.t.toFixed(1) + " s · " + qn + " queued · " + w + (st.mode === "inline" ? " · inline" : "");
}

// readable labels, each in an empty margin, with a leader back to the part it names
function labels() {
  const A = D.callAt, narrow = stage.clientWidth < 520;
  const put = (id, at, [lx, ly], side, text, more) => co.put(id, { at, dx: lx - at[0], dy: ly - at[1], side, text, ...more });
  co.begin();
  const api = eventText("api");
  if (st.inline) put("api", A.busy, [14, 40], "right", "API busy · ingesting " + st.inline.doc.name + " inline · " + secs(st.t - st.inline.start), { strong: true });
  else put("api", A.api, [14, 40], "right", api || (st.mode === "inline" ? "API · inline mode" : "API · free"), { strong: !!api, minor: !api });
  const qn = st.queue.length;
  if (qn || !narrow) put("rail", A.rail, [300, 18], "right", qn ? "Redis queue · " + qn + " waiting" : "Redis queue · empty", { strong: qn > 0 && !st.workerOn, minor: !qn });
  const wk = eventText("worker");
  const j = st.current;
  let wt = wk;
  if (!wt) wt = !st.workerOn ? (qn ? "no worker running · " + qn + " stuck on queued, no error" : "worker off") : j ? "worker · chunk + embed " + j.doc.name + " · " + Math.round(j.progress * 100) + "%" : "worker · waiting for a job";
  put("worker", A.worker, [626, 120], "left", wt, { strong: !!wk || (!st.workerOn && qn > 0) || !!j });
  const pe = eventText("poll");
  if (pe) put("poll", A.poll, [626, 330], "left", pe, { strong: true });
  const hi = eventText("hi");
  const waiting = cards.find((c) => c.kind === "hi" && c.held && apiBusy());
  if (waiting) put("hi", A.gate, [14, 300], "right", '"hi" · waiting behind the upload · ' + secs(waiting.waited), { strong: true });
  else if (hi) put("hi", A.gate, [14, 300], "right", hi, { strong: true });
  if (stubs.length && (now() - stubs[stubs.length - 1].born) < 2600) { const s = stubs[stubs.length - 1]; put("stub", A.tray, [14, 120], "right", s.inline ? (narrow ? "the response, at last" : "the response, after the whole ingest") : narrow ? "the response, at once" : "the response, back at once", { minor: true }); }
  co.end();
}
const now = () => performance.now();

function place() {
  setText(readout, readoutText());
  labels();
}

// ---------- the idle tour: the lecture's scenarios, in order ----------
const TOUR = [
  { do: () => { setMode("queue"); setWorker(true); upload(D.DOCS[0]); }, wait: 1.4 },
  { do: () => sayHi(), until: () => st.jobs.length && st.jobs[0].status === "finished", wait: 1.2 },
  { do: () => setWorker(false), wait: 1 },
  { do: () => upload(D.DOCS[1]), wait: 0.9 },
  { do: () => upload(D.DOCS[2]), wait: 4.5 },
  { do: () => setWorker(true), until: () => !st.queue.length && !st.current && st.jobs.every((j) => j.seen === j.status), wait: 1.2 },
  { do: () => upload(D.DOCS[3]), until: () => st.jobs.some((j) => j.seen === "failed"), wait: 1.6 },
  { do: () => setMode("inline"), wait: 1 },
  { do: () => upload(D.DOCS[0]), until: () => !!st.inline, wait: 0.6 },
  { do: () => sayHi(), until: () => !st.inline && !cards.length, wait: 2 },
  { do: () => setMode("queue"), wait: 1.6 },
  { do: () => reset(), wait: 0.6 },
];
let touring = !still.matches, tourIx = 0, tourClock = 0, tourArmed = false, idleTimer = 0, visible = false, frame = 0, last = 0;
function tourTick(dt) {
  const s = TOUR[tourIx];
  if (!tourArmed) { s.do(); tourArmed = true; tourClock = 0; return; }
  if (s.until && !s.until()) return;
  tourClock += dt;
  if (tourClock >= s.wait) { tourIx = (tourIx + 1) % TOUR.length; tourArmed = false; }
}

function tick(t) {
  const dt = last ? Math.min((t - last) / 1000, 1 / 30) : 1 / 60;
  last = t;
  if (touring) tourTick(dt);
  step(dt * D.SPEED);
  const busy = update(dt, still.matches);
  place();
  // the clock only matters while something is moving or waiting
  const active = busy || st.current || st.inline || st.queue.length || touring || st.jobs.some((j) => j.seen !== "finished" && j.seen !== "failed");
  frame = visible && active ? requestAnimationFrame(tick) : 0;
}
function run() { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } }
function hold() {
  touring = false;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (still.matches || selected || stage.matches(":hover, :focus-within") || ROOT.matches(":focus-within")) return hold();
    reset(); touring = true; tourIx = 0; tourArmed = false; run();
  }, 12000);
}
const act = (fn) => () => { if (touring) { touring = false; } hold(); fn(); };
const doUpload = act(() => upload());
const doHi = act(() => sayHi());
const doWorker = act(() => setWorker(!(st.workerOn && !st.stopping)));
const doMode = act(() => setMode(st.mode === "queue" ? "inline" : "queue"));
const doReset = act(() => reset());

new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) run(); }, { rootMargin: "120px 0px" }).observe(stage);
const partAt = (target) => target.closest && target.closest("[data-part]");
stage.addEventListener("pointermove", (event) => { if (event.pointerType !== "mouse") return; const g = partAt(event.target); select(g ? g.dataset.part : null); place(); });
stage.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") { select(null); place(); } });
stage.addEventListener("click", (event) => { hold(); const g = partAt(event.target); if (!g) { select(null); return place(); } if (event.pointerType !== "mouse") select(selected === g.dataset.part ? null : g.dataset.part); place(); });
stage.addEventListener("keydown", (event) => {
  const keys = { u: doUpload, U: doUpload, h: doHi, H: doHi, w: doWorker, W: doWorker, m: doMode, M: doMode, "0": doReset, Escape: () => { hold(); select(null); place(); } };
  if (!keys[event.key] || event.metaKey || event.ctrlKey || event.altKey) return;
  event.preventDefault();
  keys[event.key]();
});
uploadBtn.addEventListener("click", doUpload);
hiBtn.addEventListener("click", doHi);
workerBtn.addEventListener("click", doWorker);
modeBtn.addEventListener("click", doMode);
resetBtn.addEventListener("click", doReset);
const ACTS = { upload: doUpload, worker: () => { hold(); if (st.workerOn && !st.queue.length && !st.current) upload(); }, poll: () => { hold(); if (!st.jobs.length) upload(); }, hi: () => { hold(); setMode("inline"); upload(D.DOCS[0]); setTimeout(sayHi, 500); } };
for (const item of items) {
  const id = item.dataset.select;
  item.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") { hold(); select(id); place(); } });
  item.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") { select(null); place(); } });
  const pickPart = () => { select(id); ACTS[D.parts[id].act](); place(); };
  item.addEventListener("click", pickPart);
  item.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); pickPart(); } });
  item.addEventListener("focus", () => { hold(); select(id); place(); });
  item.addEventListener("blur", () => { select(null); place(); });
}
controls();
fillDocName();
update(0, true);
place();
`;

const plateBody = k.plateHtml({
  fig: "Fig 18",
  title: "Job queue · enqueue now, work later",
  hint: "U upload · H hi · W worker · M mode · L labels · F expand",
  readout: "t 0.0 s · 0 queued · worker idle",
  keys: [
    { mark: "lit", label: "The ticket for each job, the lamp of the status each poll returned, and the worker's RUN lamp" },
    { mark: "raised", label: "The worker is a separate process on its own mat: the API never runs the job" },
  ],
  caption: `A document upload through Redis and RQ as AIC 3 builds it. The timings are the lecture's: a 40-page PDF takes 25 seconds to ingest (0.625 s a page), POST /documents answers in about 50 ms with a job ID, and the client polls GET /jobs/{id} every 2 seconds, so the board can lag the worker by up to one poll. Time runs ${SPEED}× fast. scan.pdf fails on purpose (an image-only scan has no text to chunk) to show the failed status; stopping the worker is a warm shutdown, so it finishes the job it holds first.`,
  body: `<div class="iso-stage" tabindex="0" role="group" aria-label="Job queue. U uploads the next document; H sends a chat message; W switches the worker on or off; M switches between queue and inline mode; 0 resets; hover or tap a part to read about it.">${svg}${calloutLayer(W, H)}</div>
<div class="pc-controls"><button type="button" class="pc-btn" data-upload aria-keyshortcuts="U">Upload <span data-docname>lecture-3.pdf</span></button><button type="button" class="pc-btn" data-hi aria-keyshortcuts="H">Send "hi"</button><span class="pc-right"></span><button type="button" class="pc-btn" data-workerbtn aria-pressed="false" aria-keyshortcuts="W">Worker <span>on</span></button><button type="button" class="pc-btn" data-modebtn aria-pressed="false" aria-keyshortcuts="M">Mode <span>queue</span></button><button type="button" class="pc-btn" data-reset aria-keyshortcuts="0" aria-label="Reset">Reset</button>${LABELS_BUTTON}${EXPAND_BUTTON}<span class="pc-live" aria-live="polite" data-live></span></div>`,
});

const html = embedHtml({
  slug: "job-queue",
  plate: plateBody,
  parts: partsHtml(PARTS, { tip: "Point at a part, or focus it, to find it in the figure. Click or press Enter to run a short scenario for it." }),
  css: CALLOUT_CSS,
  task: "Switch the worker off, upload three documents, and watch the board. Then switch it back on. Finally, switch to inline, upload lecture-3.pdf and send \"hi\" straight after: how long does the hi wait?",
  live,
});
page("job-queue", html, {
  title: "Anatomy of a job queue",
  lede: "A ticket rail: the API hands back a job_id at once and puts the slow work on a Redis queue, where a separate worker process picks it up and the client polls for its status.",
  credit: `From the async part of <a href="https://github.com/cityuseattle/ai410/blob/main/module-3/index.html">AI 410 Module 3</a> (City University of Seattle, CC BY 4.0): Redis + RQ, POST /documents and GET /jobs/{id}.`,
});
