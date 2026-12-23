// Anatomy of MCP (the Model Context Protocol): one standard plug between an AI app and its tools.
//
// A host console on a bench. On the console: the model's sealed booth, the context desk it reads,
// the user's tray, and a bay of three client modules, one per server. In front, three server boxes,
// each with three drawers (tools, resources, prompts). Every server joins its client by the same
// keyed plug and cable: two servers are local processes on stdio, the third is remote, reached
// over HTTP through a network jack. Plugging in runs the handshake (initialize, then tools/list):
// small packets run along the cable, the drawers the server declared light up, and a card listing
// its tools goes to the desk. The model reads the cards, chooses a tool and writes a call slip; the
// client sends tools/call down the cable, the server's tools drawer runs, and the result comes back
// the same way into the model's context. The booth itself never touches a cable.
//
// Every server, tool and result is scripted to show one behaviour each (a remote call, a local
// call, a tool error, an unplugged server). Nothing is a live model or a live server.
import { k, EXPAND_BUTTON, embedHtml, partsHtml, page } from "../tools/embed.mjs";
import { calloutLayer, CALLOUT_CSS, CALLOUT_JS, LABELS_BUTTON } from "../tools/callouts.mjs";

// ---------- the script ----------
const VERSION = "2025-06-18";
const SERVERS = [
  { name: "files", transport: "stdio", where: "local process", caps: [1, 1, 1],
    tools: [{ name: "read_file", desc: "Reads a text file from the allowed folder.", props: { path: "string" } }, { name: "list_dir", desc: "Lists the files in a folder.", props: { path: "string" } }] },
  { name: "github", transport: "stdio", where: "local process", caps: [1, 1, 1],
    tools: [{ name: "list_issues", desc: "Lists a repository's issues, open or closed.", props: { repo: "string", state: "string" } }, { name: "create_issue", desc: "Opens a new issue in a repository.", props: { repo: "string", title: "string" } }] },
  { name: "weather", transport: "HTTP", where: "remote server", caps: [1, 0, 0],
    tools: [{ name: "get_forecast", desc: "Forecast for one city, up to 7 days ahead.", props: { city: "string", days: "integer" } }] },
];
const CAP_NAMES = ["tools", "resources", "prompts"];
const QUESTIONS = [
  { q: "Will it rain in Seattle tomorrow?", lines: ["RAIN IN SEATTLE", "TOMORROW?"], server: 2, tool: "get_forecast", args: { city: "Seattle", days: 1 },
    result: "Rain likely: 90%, 9 °C", isError: false, answer: "Yes, rain is likely tomorrow: 90%, around 9 °C.", verdict: "remote call",
    why: "The weather card on the desk says get_forecast returns a forecast for a city, so the model asks for it. The host's client for that server sends tools/call as JSON-RPC over HTTP to a remote server, and the text that comes back goes into the model's context like any tool result.",
    offline: "I can't check the forecast: no weather tool is connected.",
    offWhy: "Unplugged, the weather server has no client and its tools are gone from the desk, so the model never sees get_forecast. It can only answer in text. Plug it back in and its client runs initialize and tools/list again." },
  { q: "How many open issues on anatomy-of?", lines: ["OPEN ISSUES ON", "ANATOMY-OF?"], server: 1, tool: "list_issues", args: { repo: "anatomy-of", state: "open" },
    result: "3 open issues", isError: false, answer: "There are 3 open issues on anatomy-of.", verdict: "local call",
    why: "Same plug, different server and transport: the host started the github server as a local process and talks to it over stdio, one JSON-RPC message per line. The model can't tell: it only ever sees the tool card and the result.",
    offline: "I can't look that up: no GitHub tool is connected.",
    offWhy: "With the github server unplugged, list_issues is not on the desk, so the model says it can't help instead of calling it." },
  { q: "Summarize notes.md.", lines: ["SUMMARIZE", "NOTES.MD"], server: 0, tool: "read_file", args: { path: "notes.md" },
    result: "ENOENT: no such file: notes.md", isError: true, answer: "I couldn't open notes.md: the file doesn't exist. Is it in another folder?", verdict: "tool error",
    why: "The call itself worked: the server ran read_file, it failed, and the server reported the failure inside the result with isError: true. That goes back into the context, so the model can read it and explain. A protocol error, such as an unknown tool name, would come back as a JSON-RPC error instead.",
    offline: "I can't read files right now: no file tool is connected.",
    offWhy: "With the files server unplugged, read_file is not on the desk, so the model can only answer in text." },
];

// ---------- world ----------
const W = 640, H = 430;
const PLATE = { x: -162, y: -114, w: 300, d: 200, r: 9 };
const PLATE_H = 9, FOOT_H = 5;
const box = (cx, cy, w, d, r = 0.8) => ({ x: cx - w / 2, y: cy - d / 2, w, d, r });

// the host console
const HB = { x: -152, y: -106, w: 226, d: 84, r: 3 };
const T = 6; // the console's top
const DESK = { x: -146, y: -100, w: 120, d: 46, r: 3 };
const DESK_H = 2;
const BOOTH = { x: -18, y: -102, w: 80, d: 32, r: 3 };
const BOOTH_H = 24, BT = T + BOOTH_H;
const RUN = { x: -12, y: BOOTH.y + BOOTH.d, w: 56, d: 16, r: 1.4 };
const RUN_H = 2;
const DIAL = [BOOTH.x + 62, BOOTH.y + 16], DIAL_R = 11, KNOB_R = 4.6, KNOB_TOP = BT + 6;
const STOP_A = [0, 1, 2, 3, 4].map((i) => Math.PI * (0.25 + (i - 2) * 0.21));
const STOP_LABEL = ["", "1", "2", "3", "TXT"];
const LAMP = [BOOTH.x + 44, BOOTH.y + 24];
const UT = { x: -146, y: -50, w: 52, d: 26, r: 2 };
const UT_H = 2.5;

// the client bay: one module per server, on the console's front edge
const CX = [-40, 6, 52];
const CL = { y: -46, w: 34, d: 22 }, CL_H = 14, CLT = T + CL_H;
const client = (i) => ({ x: CX[i] - CL.w / 2, y: CL.y, w: CL.w, d: CL.d, r: 1.4 });
const FACE_Y = CL.y + CL.d; // the clients' front face, where the sockets are
const PLUG = { w: 9, d: 5, z0: T + 4, h: 6 }, BOOT = { w: 5, d: 3, h: 3 };
const PLUG_OUT = 7; // how far a pulled plug sits out of its socket
const CABLE_R = 1.4;

// servers
const SY = 30, SD = 30, SW = 40, SH = 20;
const SX = [-116, -20, 104]; // centres
const server = (i) => ({ x: SX[i] - SW / 2, y: SY, w: SW, d: SD, r: 1.6 });
const SOCK = [[SX[0], SY + 6], [SX[1], SY + 6], [SX[2] - 12, SY + 16]];
const DRAWER_Z = [[13.6, 18.6], [7.8, 12.8], [2, 7]]; // tools, resources, prompts: top to bottom
const DRAWER_OUT = 9;
// the network jack between the third client and the remote server
const JACK = { x: 45, y: 14, w: 14, d: 12, r: 1 }, JACK_H = 9;

// cards and slips
const TCARD = { w: 30, d: 20, h: 0.8 };
const QCARD = { w: 36, d: 12, h: 0.8 };
const SLIP = { w: 36, d: 11, h: 0.7 };
const deskSeat = (i) => [-126 + i * 36, -86, T + DESK_H];
const clientTop = (i) => [CX[i], CL.y + CL.d / 2, CLT];
const Q_HOME = [UT.x + UT.w / 2, UT.y + 9, T + UT_H];
const Q_DESK = [-124, -64, T + DESK_H];
const RES_DESK = [-84, -64, T + DESK_H];
const RUN_AT = [RUN.x + RUN.w / 2, RUN.y + 8, T + RUN_H];
const ANS_USER = [UT.x + UT.w / 2, UT.y + 17, T + UT_H];

// ---------- cables: one route function, shared by the build and the page ----------
// A plug's cable runs out of the socket, drops to the bench, runs to the back of its server, rises
// behind it and comes over the top edge into the socket on the server's lid. The remote server's
// run goes into the network jack, and a second cable runs from the jack to the server.
const CABLE_SRC = `
function smooth3(pts, n) {
  let p = pts;
  for (let it = 0; it < n; it++) {
    const q = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i], b = p[i + 1];
      q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25, a[2] * 0.75 + b[2] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75, a[2] * 0.25 + b[2] * 0.75]);
    }
    q.push(p[p.length - 1]);
    p = q;
  }
  return p;
}
function cableRoute(c, e) {
  if (c.pts) return smooth3(c.pts, 3);
  const x = c.x, y0 = c.y0 + e, z0 = c.z0, r = c.r;
  const head = [[x, y0, z0], [x, y0 + 3, z0], [x, y0 + 7, z0 - 2], [x, y0 + 9, 4], [x, y0 + 11.5, r]];
  const tail = c.sy != null
    ? [[x, y0 + 15, r], [c.sx, c.sy - 9, r], [c.sx, c.sy - 2.4, 2.6], [c.sx, c.sy - 2.4, c.top - 1], [c.sx, c.sy - 2.2, c.top + 3.5], [c.sx, c.sy + 1.2, c.top + 6.5], [c.sx, c.sock - 0.6, c.top + 6.5], [c.sx, c.sock, c.top + 4.4]]
    : [[x, c.jy - 5, r], [x, c.jy - 2, 3.2], [x, c.jy + 1.5, 4.5]];
  return smooth3(head.concat(tail), 3);
}
// the part that runs over a server's top edge is drawn after the server, the rest before it
function splitRoute(pts, top) {
  if (top == null) return [pts, []];
  const i = pts.findIndex((p) => p[2] >= top - 0.4);
  return i < 0 ? [pts, []] : [pts.slice(0, i + 1), pts.slice(i)];
}
`;
const { smooth3, cableRoute, splitRoute } = new Function(CABLE_SRC + "; return { smooth3, cableRoute, splitRoute };")();
const RS = server(2);
const CABLES = [
  { id: 0, x: CX[0], y0: FACE_Y + PLUG.d + BOOT.d, z0: PLUG.z0 + PLUG.h / 2, r: CABLE_R, sx: SX[0], sy: SY, sock: SOCK[0][1], top: SH, plug: 0 },
  { id: 1, x: CX[1], y0: FACE_Y + PLUG.d + BOOT.d, z0: PLUG.z0 + PLUG.h / 2, r: CABLE_R, sx: SX[1], sy: SY, sock: SOCK[1][1], top: SH, plug: 1 },
  { id: 2, x: CX[2], y0: FACE_Y + PLUG.d + BOOT.d, z0: PLUG.z0 + PLUG.h / 2, r: CABLE_R, jy: JACK.y, plug: 2 },
  { id: 3, top: SH, pts: [[JACK.x + JACK.w, JACK.y + 6, 4.5], [JACK.x + JACK.w + 3.5, JACK.y + 6, 4.5], [JACK.x + JACK.w + 6, JACK.y + 6.5, 2.4], [JACK.x + JACK.w + 8, JACK.y + 7, CABLE_R], [RS.x - 20, SOCK[2][1] - 6, CABLE_R], [RS.x - 11, SOCK[2][1], CABLE_R], [RS.x - 2.4, SOCK[2][1], 2.6], [RS.x - 2.4, SOCK[2][1], SH - 1], [RS.x - 2.2, SOCK[2][1], SH + 3.5], [RS.x + 1.2, SOCK[2][1], SH + 6.5], [SOCK[2][0] - 0.6, SOCK[2][1], SH + 6.5], [SOCK[2][0], SOCK[2][1], SH + 4.4]] },
];
// each server's path for packets: the cables in order from client to server
const LINKS = [[0], [1], [2, 3]];

const P = k.fitProjection(
  [...k.boxCorners(PLATE, -PLATE_H - FOOT_H, 0), [BOOTH.x, BOOTH.y, BT + 8], [BOOTH.x + BOOTH.w, BOOTH.y, BT + 8], [RS.x + RS.w, RS.y, SH + 8], [RS.x + RS.w, RS.y + RS.d, SH]],
  W, H, { pad: 18, azimuth: 46 },
);

const at = (p) => k.iso(p, P);
const S = (paths, style) => k.solidSvg(paths, style);
const L = (d, style) => k.lineSvg(d, style);
const Dt = (points, style) => k.dotsSvg(points, style);
const screws = (list, z, size = 0.45) => Dt(list.map(([x, y]) => at([x, y, z])), { size });
const topText = (x, y, z, text, size, tone = "mid", anchor = "start", extra = "") => k.faceTextSvg(k.topMatrix([x, y], z, P, "x"), text, { size, tone, anchor }).replace("<text", `<text${extra}`);
const frontText = (x, y, z, text, size, tone = "mid", anchor = "start", extra = "") => k.faceTextSvg(k.sideMatrix([x, y], z, P, "left"), text, { size, tone, anchor }).replace("<text", `<text${extra}`);
const sideText = (x, y, z, text, size, tone = "mid", anchor = "start") => k.faceTextSvg(k.sideMatrix([x, y], z, P, "right"), text, { size, tone, anchor });
const facePath = (pts) => k.pathOf(pts.map(at).concat([at(pts[0])]));
const pathD = (pts) => "M" + pts.map((p) => at(p).map((v) => v.toFixed(1)).join(" ")).join("L");
const cableSvg = (pts) => pts.length < 2 ? "" : `<path class="mc-cable-o" d="${pathD(pts)}" style="fill:none;stroke:var(--anatomy-hi);stroke-width:3.1;stroke-linecap:round;stroke-linejoin:round"/><path class="mc-cable-i" d="${pathD(pts)}" style="fill:none;stroke:var(--anatomy-top);stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round"/>`;

// ---------- bench plate ----------
function plate() {
  const out = [`<path class="iso-halo" d="${k.haloOf(PLATE, -PLATE_H - FOOT_H, PLATE_H, P)}"/>`];
  for (const [x, y] of k.corners(PLATE, 22).sort((a, b) => k.depthOf([...a, 0], P) - k.depthOf([...b, 0], P))) {
    out.push(S(k.cylinder(x, y, 8, -PLATE_H - FOOT_H, 1.6, P, 28), { tone: "lo" }));
    out.push(S(k.cylinder(x, y, 6, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, P, 28), { tone: "mid" }));
  }
  out.push(S(k.slabOf(PLATE, -PLATE_H, PLATE_H, P, 8, 1.4), { tone: "mid" }));
  out.push(L(k.planOutline(k.insetPlan(PLATE, 5), 0, P), { tone: "lo" }));
  const corners = k.corners(PLATE, 11);
  out.push(L(corners.map(([x, y]) => k.ring(x, y, 2.3, 0, P, 16)).join(""), { tone: "lo" }));
  out.push(Dt(corners.map(([x, y]) => at([x, y, 0])), { size: 0.5 }));
  // engraved on the bench, in front of the servers
  out.push(topText(SX[0] - SW / 2, SY + SD + 9, 0, "SERVERS · tools · resources · prompts", 2.4, "lo"));
  // label plate, front left
  const label = { x: -36, y: 66, w: 54, d: 18, r: 1.2 };
  out.push(S(k.slabOf(label, 0, 0.8, P, 3), { tone: "mid", crease: "none" }));
  out.push(L(k.planOutline(k.insetPlan(label, 1.6), 0.8, P, 3), { tone: "faint" }));
  out.push(topText(label.x + 5, label.y + 6.6, 0.8, "MCP · ONE PLUG", 2.8, "mid"));
  out.push(topText(label.x + 5, label.y + 10.6, 0.8, "any host × any server", 1.9, "lo"));
  out.push(L([[13.6, 30]].map(([dy, len]) => k.lineOnTop([label.x + 5, label.y + dy], [label.x + 5 + len, label.y + dy], 0.8, P)).join(""), { tone: "lo", free: true }));
  out.push(screws([[label.x + 2.6, label.y + 2.6], [label.x + label.w - 2.6, label.y + label.d - 2.6]], 0.8, 0.4));
  return out.join("");
}

// ---------- the host console ----------
function hostBase() {
  const out = [S(k.slabOf(HB, 0, T, P, 5, 0.8), { tone: "mid", inner: L(k.sideSeam(HB, 2, P, 5), { tone: "faint" }) })];
  out.push(frontText(HB.x + 6, HB.y + HB.d, 3.6, "HOST APP · ONE MCP CLIENT PER SERVER", 2.2, "lo"));
  out.push(screws(k.corners(HB, 3), T, 0.45));
  return out.join("");
}
function desk() {
  const out = [S(k.slabOf(DESK, T, DESK_H, P, 4, 0.5), { tone: "mid", inner: L(k.sideSeam(DESK, T + 0.9, P, 4), { tone: "faint" }) })];
  out.push(L(k.planOutline(k.insetPlan(DESK, 3), T + DESK_H, P, 3), { tone: "faint" }));
  const seats = [0, 1, 2].map((i) => box(deskSeat(i)[0], deskSeat(i)[1], TCARD.w + 2, TCARD.d + 2, 1));
  seats.push(box(Q_DESK[0], Q_DESK[1], QCARD.w + 2, QCARD.d + 2, 1), box(RES_DESK[0], RES_DESK[1], SLIP.w + 2, SLIP.d + 2, 1));
  out.push(L(seats.map((s) => k.planOutline(s, T + DESK_H, P, 2)).join(""), { tone: "faint" }));
  out.push(topText(DESK.x + DESK.w - 5, DESK.y + 5.6, T + DESK_H, "CONTEXT", 2.6, "lo", "end"));
  out.push(screws(k.corners(DESK, 2.6), T + DESK_H, 0.4));
  return out.join("");
}
function userTray() {
  const out = [S(k.slabOf(UT, T, UT_H, P, 4, 0.5), { tone: "mid" })];
  out.push(L(k.planOutline(k.insetPlan(UT, 2.4), T + UT_H, P, 3), { tone: "faint" }));
  out.push(S(k.slabOf({ x: UT.x, y: UT.y, w: UT.w, d: 2.2, r: 0.6 }, T + UT_H, 2.4, P, 2), { tone: "mid" }));
  out.push(topText(UT.x + UT.w - 4, UT.y + UT.d - 1.4, T + UT_H, "USER", 2.2, "lo", "end"));
  return out.join("");
}
function runout() {
  const out = [S(k.slabOf(RUN, T, RUN_H, P, 3, 0.4), { tone: "mid" })];
  out.push(L(k.planOutline(box(RUN_AT[0], RUN_AT[1], SLIP.w + 2, SLIP.d + 2, 1), T + RUN_H, P, 2), { tone: "faint" }));
  return out.join("");
}
function booth() {
  const out = [S(k.slabOf(BOOTH, T, BOOTH_H, P, 5, 0.8), { tone: "mid", inner: L(k.sideSeam(BOOTH, BT - 4, P, 5), { tone: "faint" }) + L(k.sideSeam(BOOTH, T + 3, P, 5), { tone: "faint" }) })];
  out.push(L([0, 1, 2, 3, 4].map((j) => k.planOutline({ x: BOOTH.x + 6, y: BOOTH.y + 6 + j * 4.2, w: 18, d: 1.6, r: 0.6 }, BT, P, 2)).join(""), { tone: "lo" }));
  out.push(topText(BOOTH.x + 28, BOOTH.y + 9, BT, "MODEL", 3.2, "mid"));
  out.push(topText(BOOTH.x + 28, BOOTH.y + 13.2, BT, "no cable · no plug", 2.0, "lo"));
  const fy = BOOTH.y + BOOTH.d;
  const sx0 = RUN_AT[0] - SLIP.w / 2 - 1.5, sx1 = RUN_AT[0] + SLIP.w / 2 + 1.5;
  out.push(L(facePath([[sx0, fy, T + 3], [sx1, fy, T + 3], [sx1, fy, T + 6], [sx0, fy, T + 6]]), { tone: "hi" }));
  out.push(frontText(sx1 + 3, fy, T + 6, "OUT", 2.2, "lo"));
  out.push(frontText(BOOTH.x + BOOTH.w - 4, fy, BT - 8, "reads cards · writes calls", 2.2, "lo", "end"));
  out.push(screws(k.corners(BOOTH, 3), BT, 0.45));
  const [lx, ly] = LAMP;
  out.push(S(k.cylinder(lx, ly, 3.2, BT, 0.8, P, 24), { tone: "mid" }));
  out.push(`<g data-think>${S(k.cylinder(lx, ly, 2.2, BT + 0.8, 1.6, P, 20), { tone: "hi" })}</g>`);
  return out.join("");
}
function pointer(a) {
  const [cx, cy] = DIAL;
  return k.lineOnTop([cx + Math.cos(a) * 1.2, cy + Math.sin(a) * 1.2], [cx + Math.cos(a) * (KNOB_R - 0.6), cy + Math.sin(a) * (KNOB_R - 0.6)], KNOB_TOP, P);
}
function selector() {
  const [cx, cy] = DIAL;
  const out = [S(k.cylinder(cx, cy, DIAL_R + 1.6, BT, 1.6, P, 40), { tone: "mid" })];
  out.push(L(k.ring(cx, cy, DIAL_R, BT + 1.6, P, 40), { tone: "faint" }));
  const ticks = STOP_A.map((a, i) => {
    const r0 = KNOB_R + 1.4, r1 = DIAL_R - (i === 0 ? 2.2 : 0);
    return k.lineOnTop([cx + Math.cos(a) * r0, cy + Math.sin(a) * r0], [cx + Math.cos(a) * r1, cy + Math.sin(a) * r1], BT + 1.6, P);
  });
  out.push(L(ticks.join(""), { tone: "mid", free: "both" }));
  STOP_A.forEach((a, i) => { if (STOP_LABEL[i]) out.push(topText(cx + Math.cos(a) * (DIAL_R + 4.2), cy + Math.sin(a) * (DIAL_R + 4.2) + 1, BT, STOP_LABEL[i], 2.2, "mid", "middle")); });
  out.push(S(k.cylinder(cx, cy, KNOB_R, BT + 1.6, KNOB_TOP - BT - 1.6, P, 32), { tone: "hi" }));
  out.push(L(k.knurl(cx, cy, KNOB_R, BT + 1.6, KNOB_TOP, 24, P), { tone: "lo" }));
  out.push(`<path class="iso-line" data-tone="lit" data-pointer data-free="both" d="${pointer(STOP_A[0])}" style="stroke-width:1.1"/>`);
  out.push(Dt([at([cx, cy, KNOB_TOP])], { size: 0.55, tone: "hi" }));
  return out.join("");
}

// ---------- clients ----------
function clientBody(i) {
  const c = client(i);
  const out = [S(k.slabOf(c, T, CL_H, P, 3, 0.6), { tone: "mid", inner: L(k.sideSeam(c, CLT - 2.2, P, 3), { tone: "faint" }) })];
  // the card seat on the lid, where the tool list arrives
  out.push(L(k.planOutline(box(CX[i], CL.y + CL.d / 2, TCARD.w + 1.6, TCARD.d + 1.2, 1), CLT, P, 2), { tone: "faint" }));
  // the socket: a keyed opening on the front face, the same on every client
  const x0 = CX[i] - PLUG.w / 2 - 1.2, x1 = CX[i] + PLUG.w / 2 + 1.2, z0 = PLUG.z0 - 1.2, z1 = PLUG.z0 + PLUG.h + 1.2;
  out.push(L(facePath([[x0, FACE_Y, z0], [x1, FACE_Y, z0], [x1, FACE_Y, z1], [x0, FACE_Y, z1]]), { tone: "hi" }));
  out.push(Dt([at([x0 - 1.6, FACE_Y, z1 - 0.6]), at([x1 + 1.6, FACE_Y, z1 - 0.6])], { size: 0.35 }));
  out.push(frontText(c.x + 2.2, FACE_Y, CLT - 3.4, `CLIENT ${i + 1}`, 1.9, "mid"));
  return out.join("");
}
function clientLamp(i) {
  const lx = CX[i] + CL.w / 2 - 4, ly = CL.y + 3.4;
  return S(k.cylinder(lx, ly, 2.2, CLT, 0.6, P, 18), { tone: "mid" }) + `<g data-clamp="${i}">${S(k.cylinder(lx, ly, 1.5, CLT + 0.6, 1.1, P, 16), { tone: "hi" })}</g>`;
}
// the plug, drawn in its socket and moved out along +y when unplugged
function plug(i) {
  const x = CX[i];
  const body = { x: x - PLUG.w / 2, y: FACE_Y, w: PLUG.w, d: PLUG.d, r: 0.6 };
  const boot = { x: x - BOOT.w / 2, y: FACE_Y + PLUG.d, w: BOOT.w, d: BOOT.d, r: 0.8 };
  const zc = PLUG.z0 + PLUG.h / 2;
  let out = S(k.slabOf(body, PLUG.z0, PLUG.h, P, 2, 0.4), { tone: "hi", inner: L(k.sideSeam(body, PLUG.z0 + PLUG.h - 1.4, P, 2), { tone: "faint" }) });
  // the key ridge on the lid: every plug has the same one
  out += S(k.slabOf({ x: x - 1.2, y: FACE_Y + 0.6, w: 2.4, d: PLUG.d - 1.6, r: 0.3 }, PLUG.z0 + PLUG.h, 0.6, P, 1), { tone: "hi" });
  out += S(k.slabOf(boot, zc - BOOT.h / 2, BOOT.h, P, 2, 0.3), { tone: "mid" });
  return out;
}

// ---------- servers ----------
function serverBody(i) {
  const s = server(i), sv = SERVERS[i], top = SH;
  const out = [S(k.slabOf(s, 0, SH, P, 4, 0.6), { tone: "mid", inner: L(k.sideSeam(s, SH - 1.6, P, 4), { tone: "faint" }) })];
  // vents, a name plate, the status lamp and the socket boss on the lid
  const vx = s.x + s.w - 16;
  out.push(L([0, 1, 2, 3].map((j) => k.planOutline({ x: vx, y: s.y + 4 + j * 3.6, w: 11, d: 1.4, r: 0.5 }, top, P, 2)).join(""), { tone: "lo" }));
  const np = { x: s.x + 3, y: s.y + s.d - 12, w: 24, d: 9, r: 0.8 };
  out.push(S(k.slabOf(np, top, 0.5, P, 2), { tone: "mid", crease: "none", inner: topText(np.x + 2, np.y + 4, top + 0.5, sv.name, 2.6, "hi") + topText(np.x + 2, np.y + 7.4, top + 0.5, `${sv.transport} · ${sv.where}`, 1.6, "lo") }));
  const [bx, by] = SOCK[i];
  out.push(S(k.cylinder(bx, by, 3.2, top, 1.6, P, 24), { tone: "mid" }));
  out.push(screws([[s.x + 2.4, s.y + 2.4], [s.x + s.w - 2.4, s.y + 2.4], [s.x + s.w - 2.4, s.y + s.d - 2.4]], top, 0.4));
  // the +x face: a seam and, on the remote one, its address
  if (i === 2) out.push(sideText(s.x + s.w, s.y + 4, SH - 6, "https://…/mcp", 2.0, "lo"));
  return out.join("");
}
function serverLamp(i) {
  const s = server(i), lx = s.x + s.w - 4, ly = s.y + s.d - 4.4;
  return S(k.cylinder(lx, ly, 2.2, SH, 0.6, P, 18), { tone: "mid" }) + `<g data-slamp="${i}">${S(k.cylinder(lx, ly, 1.5, SH + 0.6, 1.1, P, 16), { tone: "hi" })}</g>`;
}
function relief(i) {
  const [bx, by] = SOCK[i];
  return S(k.cylinder(bx, by, 1.9, SH + 1.6, 2.8, P, 18), { tone: "hi" });
}
const drawerFront = (i) => ({ x: server(i).x + 3, y: SY + SD, w: SW - 6, d: 1.4, r: 0.4 });
function drawer(i, row) {
  const [z0, z1] = DRAWER_Z[row], f = drawerFront(i), has = SERVERS[i].caps[row];
  const name = CAP_NAMES[row];
  const label = has ? (row === 0 ? `tools · ${SERVERS[i].tools.length}` : name) : `no ${name}`;
  const out = [S(k.slabOf(f, z0, z1 - z0, P, 2, 0.3), { tone: "mid", inner: frontText(f.x + 2.4, f.y + f.d, z1 - 2, label, 2.1, has ? "mid" : "lo") })];
  if (has) {
    // the pull: it lights when the server has declared this capability
    out.push(`<g data-cap="${i}-${row}">${S(k.slabOf({ x: f.x + f.w - 10, y: f.y + f.d, w: 7, d: 1.2, r: 0.3 }, (z0 + z1) / 2 - 0.9, 1.8, P, 1), { tone: "hi" })}</g>`);
  }
  out.push(Dt([at([f.x + 1.4, f.y + f.d, z1 - 1.3]), at([f.x + f.w - 1.4, f.y + f.d, z1 - 1.3])], { size: 0.35 }));
  return out.join("");
}
function jack() {
  const out = [S(k.slabOf(JACK, 0, JACK_H, P, 2, 0.5), { tone: "mid", inner: L(k.sideSeam(JACK, JACK_H - 1.6, P, 2), { tone: "faint" }) })];
  out.push(topText(JACK.x + 2.4, JACK.y + 5, JACK_H, "NET", 2.2, "mid"));
  out.push(topText(JACK.x + 2.4, JACK.y + 8.4, JACK_H, "HTTP", 1.7, "lo"));
  // the outgoing socket on the +x face
  const x = JACK.x + JACK.w, yc = JACK.y + 6;
  out.push(L(facePath([[x, yc - 2.6, 2.6], [x, yc + 2.6, 2.6], [x, yc + 2.6, 6.6], [x, yc - 2.6, 6.6]]), { tone: "hi" }));
  out.push(Dt([at([JACK.x + 2, JACK.y + JACK.d - 2, JACK_H])], { size: 0.4 }));
  // a link lamp on the lid
  out.push(S(k.cylinder(JACK.x + JACK.w - 3, JACK.y + 3, 1.4, JACK_H, 0.6, P, 14), { tone: "mid" }));
  return out.join("");
}

// ---------- cards and slips (drawn at their homes, moved in the page) ----------
function toolCard(i) {
  const [cx, cy, z] = clientTop(i), sv = SERVERS[i];
  const plan = box(cx, cy, TCARD.w, TCARD.d, 0.8), top = z + TCARD.h;
  const inset = k.insetPlan(plan, 1.2);
  let inner = L(k.planOutline(inset, top, P, 3), { tone: "faint" });
  inner += topText(plan.x + 2.6, plan.y + 5, top, sv.name, 2.4, "hi");
  inner += topText(plan.x + plan.w - 2.6, plan.y + 5, top, String(i + 1), 2.4, "mid", "end");
  inner += L(k.lineOnTop([inset.x, plan.y + 6.8], [inset.x + inset.w, plan.y + 6.8], top, P), { tone: "faint" });
  sv.tools.forEach((t, n) => { inner += topText(plan.x + 2.6, plan.y + 10.4 + n * 3.4, top, t.name, 2.0, "mid"); });
  inner += topText(plan.x + 2.6, plan.y + plan.d - 2.4, top, "+ description, schema", 1.5, "lo");
  return S(k.slabOf(plan, z, TCARD.h, P, 3, 0.3), { tone: "hi", inner });
}
function questionCard() {
  const [cx, cy, z] = Q_HOME, plan = box(cx, cy, QCARD.w, QCARD.d, 0.8), top = z + QCARD.h;
  const inner = L(k.planOutline(k.insetPlan(plan, 1.2), top, P, 3), { tone: "faint" }) +
    [0, 1].map((n) => topText(plan.x + 2.6, plan.y + 5 + n * 3.8, top, QUESTIONS[0].lines[n], 2.4, "hi", "start", ` data-qline="${n}"`)).join("");
  return S(k.slabOf(plan, z, QCARD.h, P, 3, 0.3), { tone: "hi", inner });
}
function slip(kind, home) {
  const [cx, cy, z] = home, plan = box(cx, cy, SLIP.w, SLIP.d, 0.6), top = z + SLIP.h;
  const inner = topText(plan.x + 2.2, plan.y + 4.2, top, "", 2.0, kind === "ans" ? "hi" : "mid", "start", ` data-${kind}="0"`) +
    topText(plan.x + 2.2, plan.y + 8.4, top, "", 2.0, "hi", "start", ` data-${kind}="1"`);
  return S(k.slabOf(plan, z, SLIP.h, P, 2), { tone: "hi", crease: "none", inner });
}

// ---------- assemble ----------
const part = (id, svg, extra = "") => `<g data-part="${id}"${extra}>${svg}</g>`;
const routes = CABLES.map((c) => splitRoute(cableRoute(c, 0), c.top));
const cableLayer = (c, layer) => `<g data-part="${c.id === 2 || c.id === 3 ? "http" : "stdio"}" data-cable="${c.id}" data-layer="${layer}">${cableSvg(routes[c.id][layer === "low" ? 0 : 1])}</g>`;
const packet = (link, layer) => `<circle class="mc-packet" data-packet="${link}" data-layer="${layer}" r="3.2" cx="0" cy="0" style="opacity:0"/>`;
const FIGURE_LABEL = "A host console on a bench. On the console: a sealed booth labelled model with a selector dial and a lamp, a desk labelled context, a user tray, and three client modules along the front edge, one per server. In front stand three server boxes, files, github and weather, each with three drawers labelled tools, resources and prompts. Each server joins its client by the same keyed plug and cable: files and github are local processes on stdio, and weather is a remote server reached over HTTP through a network jack. Plugging in runs initialize and tools/list along the cable; each server's tool card goes to the desk; the model chooses a tool and writes a call slip, the client sends tools/call down the cable, the server's tools drawer runs, and the result comes back into the context.";

const BODY = [
  plate(),
  part("host", hostBase()),
  part("context", desk()),
  part("model", booth() + runout()),
  part("model", selector()),
  part("host", userTray()),
  ...[0, 1, 2].map((i) => part("clients", clientBody(i) + clientLamp(i))),
  ...[0, 1, 2].map((i) => `<g data-part="plug" data-plug="${i}">${plug(i)}</g>`),
  ...CABLES.map((c) => cableLayer(c, "low")),
  ...[0, 1, 2].map((i) => packet(i, "low")),
  part("http", jack()),
  ...[0, 1, 2].flatMap((i) => [
    part("server", serverBody(i) + serverLamp(i)),
    ...[0, 1, 2].map((row) => `<g data-part="${CAP_NAMES[row]}">${row === 0 ? `<g data-drawerbody="${i}"></g><g data-drawer="${i}">${drawer(i, row)}</g>` : drawer(i, row)}</g>`),
    ...CABLES.filter((c) => c.id === i || (i === 2 && c.id === 3)).filter((c) => c.top != null).map((c) => cableLayer(c, "high")),
    part(i === 2 ? "http" : "stdio", relief(i)),
  ]),
  ...[0, 1, 2].map((i) => packet(i, "high")),
  `<g data-fly>` +
    [0, 1, 2].map((i) => `<g data-part="context" data-tcard="${i}">${toolCard(i)}</g>`).join("") +
    `<g data-part="host" data-qcard>${questionCard()}</g>` +
    `<g data-part="context" data-res>${slip("res", RES_DESK)}</g>` +
    `<g data-part="model" data-call>${slip("call", RUN_AT)}</g>` +
    `<g data-part="model" data-ans>${slip("ans", RUN_AT)}</g>` +
  `</g>`,
];
const svg = k.figureSvg({ width: W, height: H, label: FIGURE_LABEL, body: BODY });

// ---------- steps and parts ----------
const STEPS = [
  { say: "ready", next: "Connect" },
  { say: "initialize", next: "List the tools" },
  { say: "tools/list", next: "Ask the model" },
  { say: "choose", next: "Send tools/call" },
  { say: "tools/call", next: "Return the result" },
  { say: "result", next: "Write the answer" },
  { say: "answer", next: "Ask another" },
];
const PARTS = [
  { id: "host", step: 0, title: "Host app", fact: "host · the AI app the user talks to", text: "The application the user works in: a chat app, an IDE, an agent. It holds the model's context and the conversation, starts one MCP client for each server it is configured to use, and decides what the model gets to see and which calls actually go out." },
  { id: "clients", step: 1, title: "Clients", fact: "client · one per server, inside the host", text: "Each client keeps one connection to one server: three servers, three clients. A client opens the session with initialize, asks for the server's tools, and carries every request and response for that server. Clients never talk to each other or share a server." },
  { id: "plug", step: 0, title: "The plug", fact: "MCP · the same plug on every server", text: "Every server has the same keyed plug, and every client the same socket. That is the whole point: without a standard, each app writes its own integration for each tool, M × N of them. With MCP, each app implements the client once and each tool ships one server, M + N, and any host can use any server." },
  { id: "stdio", step: 4, title: "stdio cable", fact: "transport · stdio, a local process", text: "For a local server, the host starts it as a child process and they trade JSON-RPC messages over its standard input and output, one message per line. The files and github servers run this way, on the same machine as the host." },
  { id: "http", step: 4, title: "Network jack", fact: "transport · Streamable HTTP, a remote server", text: "A remote server is reached by URL: the client POSTs each JSON-RPC message over HTTP, and the server can stream its replies back. The messages are the same as on stdio; only the cable is different. Remote servers usually ask the client to authorize first (OAuth)." },
  { id: "server", step: 1, title: "Server", fact: "server · exposes tools, resources, prompts", text: "A program that wraps one system (a folder, GitHub, a weather service) and offers it in MCP's three shapes. On initialize it says which of them it supports; the weather server here only has tools." },
  { id: "tools", step: 4, title: "Tools drawer", fact: "tools · functions the model can ask to call", text: "Actions with a name, a description and a JSON schema for their arguments. The client lists them with tools/list and runs one with tools/call. The model chooses; the host can ask the user before a call goes out." },
  { id: "resources", step: 1, title: "Resources drawer", fact: "resources · data the app can read by URI", text: "Read-only data the server can hand over by URI, such as a file or a README, listed with resources/list and fetched with resources/read. The app, not the model, usually decides which ones to put in the context." },
  { id: "prompts", step: 1, title: "Prompts drawer", fact: "prompts · templates the user can pick", text: "Ready-made prompt templates with arguments, such as “review this pull request”, listed with prompts/list. They are meant for the user to choose, often as slash commands in the host." },
  { id: "context", step: 2, title: "Context desk", fact: "context · tool cards, question and results", text: "What the model reads: the tool cards from every connected server (name, description, schema), the question and, later, the tool results. The host turns the tools/list answers into the model's tool definitions, so a server's tools reach the model only while it is connected." },
  { id: "model", step: 3, title: "Model", fact: "model · reads cards, writes calls, never speaks MCP", text: "The booth has no cable and no plug. It reads the cards and writes a call slip naming a tool and its arguments, exactly as in plain tool calling. It doesn't know MCP exists: the host turns the slip into tools/call for the right client." },
];

const unit = (vector) => { const o = at([0, 0, 0]); const p = at(vector); return [p[0] - o[0], p[1] - o[1]]; };
const DATA = {
  EX: unit([1, 0, 0]), EY: unit([0, 1, 0]), EZ: unit([0, 0, 1]),
  P, steps: STEPS, servers: SERVERS, questions: QUESTIONS, version: VERSION, capNames: CAP_NAMES,
  parts: Object.fromEntries(PARTS.map(({ id, step, fact }) => [id, { step, fact }])),
  cables: CABLES, links: LINKS, plugOut: PLUG_OUT,
  desk: [0, 1, 2].map(deskSeat), clientTop: [0, 1, 2].map(clientTop), qHome: Q_HOME, qDesk: Q_DESK, resDesk: RES_DESK, runAt: RUN_AT, ansUser: ANS_USER,
  dial: DIAL, knobR: KNOB_R, knobZ: KNOB_TOP, stops: STOP_A,
  drawerZ: DRAWER_Z[0], drawerOut: DRAWER_OUT, fronts: [0, 1, 2].map(drawerFront),
  jackY: JACK.y, jackX: [JACK.x, JACK.x + JACK.w],
  W, H,
  callAt: {
    booth: at([BOOTH.x + 30, BOOTH.y + 10, BT]),
    host: at([HB.x + 10, HB.y + 10, T]),
    desk: at([DESK.x + 18, DESK.y + 20, T + DESK_H]),
    plug: [0, 1, 2].map((i) => at([CX[i], FACE_Y + PLUG.d, PLUG.z0 + PLUG.h])),
    jack: at([JACK.x + JACK.w / 2, JACK.y + JACK.d / 2, JACK_H]),
    server: [0, 1, 2].map((i) => at([SX[i] + SW / 2, SY + SD / 2, SH * 0.6])),
    drawer: [0, 1, 2].map((i) => at([drawerFront(i).x + 6, SY + SD + 1.4 + DRAWER_OUT, (DRAWER_Z[0][0] + DRAWER_Z[0][1]) / 2])),
    client: [0, 1, 2].map((i) => at([CX[i] - 8, CL.y + 4, CLT])),
  },
};

const live = `
const D = ${JSON.stringify(DATA)};
${CABLE_SRC}
${CALLOUT_JS}
const LAST = D.steps.length - 1;
const stage = ROOT.querySelector(".iso-stage");
const readout = ROOT.querySelector("[data-readout]");
const liveText = ROOT.querySelector("[data-live]");
const prev = ROOT.querySelector("[data-prev]");
const next = ROOT.querySelector("[data-next]");
const dots = [...ROOT.querySelectorAll("[data-dot]")];
const items = [...ROOT.querySelectorAll("[data-select]")];
const askButton = ROOT.querySelector("[data-ask]");
const plugButtons = [...ROOT.querySelectorAll("[data-plugbtn]")].sort((a, b) => a.dataset.plugbtn - b.dataset.plugbtn);
const logEl = ROOT.querySelector("[data-log]");
const whyEl = ROOT.querySelector("[data-why]");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const sorted = (sel, key) => [...stage.querySelectorAll(sel)].sort((a, b) => a.dataset[key] - b.dataset[key]);
const tcards = sorted("[data-tcard]", "tcard");
const qcard = stage.querySelector("[data-qcard]");
const qlines = sorted("[data-qline]", "qline");
const callEl = stage.querySelector("[data-call]"), resEl = stage.querySelector("[data-res]"), ansEl = stage.querySelector("[data-ans]");
const callT = sorted("[data-call]:not(g)", "call"), resT = sorted("[data-res]:not(g)", "res"), ansT = sorted("[data-ans]:not(g)", "ans");
const pointerEl = stage.querySelector("[data-pointer]");
const thinkEl = stage.querySelector("[data-think] .iso-solid");
const clamps = sorted("[data-clamp]", "clamp").map((g) => g.querySelector(".iso-solid"));
const slamps = sorted("[data-slamp]", "slamp").map((g) => g.querySelector(".iso-solid"));
const caps = [...stage.querySelectorAll("[data-cap]")].map((g) => ({ i: Number(g.dataset.cap.split("-")[0]), row: Number(g.dataset.cap.split("-")[1]), el: g.querySelector(".iso-solid") }));
const plugs = sorted("[data-plug]", "plug");
const drawers = sorted("[data-drawer]", "drawer");
const drawerBodies = sorted("[data-drawerbody]", "drawerbody");
const cableEls = { low: sorted('[data-cable][data-layer="low"]', "cable"), high: [...stage.querySelectorAll('[data-cable][data-layer="high"]')] };
const packets = { low: sorted('[data-packet][data-layer="low"]', "packet"), high: sorted('[data-packet][data-layer="high"]', "packet") };
const groups = [...stage.querySelectorAll("[data-part]")];
const co = Callouts(stage, D.W, D.H);
const P3 = (p) => iso(p, D.P);

const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const clamp01 = (t) => Math.max(0, Math.min(1, t));
const seg = (t, a, b) => clamp01((t - a) / (b - a));
const shift = (dx, dy, dz) => [D.EX[0] * dx + D.EY[0] * dy + D.EZ[0] * dz, D.EX[1] * dx + D.EY[1] * dy + D.EZ[1] * dz];
const setT = (el, [x, y]) => { const t = Math.abs(x) < 0.005 && Math.abs(y) < 0.005 ? "" : "translate(" + x.toFixed(2) + " " + y.toFixed(2) + ")"; if (el._t !== t) { el._t = t; t ? el.setAttribute("transform", t) : el.removeAttribute("transform"); } };
const setO = (el, o) => { const v = o >= 0.999 ? "" : o.toFixed(2); if (el._o !== v) { el._o = v; el.style.opacity = v; } };
const setLit = (el, on) => { if (!!el._lit === on) return; el._lit = on; on ? el.setAttribute("data-lit", "") : el.removeAttribute("data-lit"); };
const follow = (x, target, rate, dt) => { const nx = target + (x - target) * Math.exp(-rate * dt); return Math.abs(nx - target) < 0.002 ? target : nx; };
const toward = (x, target, speed, dt) => (x < target ? Math.min(target, x + speed * dt) : Math.max(target, x - speed * dt));
const lerp3 = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
const hop = (a, b, t, h = 9) => { const f = ease(t), p = lerp3(a, b, f); return [p[0], p[1], p[2] + Math.sin(Math.PI * f) * h]; };
const moveTo = (el, home, p) => setT(el, shift(p[0] - home[0], p[1] - home[1], p[2] - home[2]));
const json = (o) => JSON.stringify(o);
const short = (s, n) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// ---------- state ----------
let qi = 0, step = 0, ph = 1, selected = null;
const plugged = [1, 1, 1];
const conn = [0, 0, 0], plugE = [0, 0, 0], card = [0, 0, 0], cardO = [0, 0, 0];
let dialA = D.stops[0], qv = 0, hopV = 0, resV = 0, ansV = 0;
let touring = !still.matches, tourClock = 0, tourLap = 0, idleTimer = 0, visible = false, frame = 0, last = 0;
const Q = () => D.questions[qi];
const O = () => { const q = Q(); return plugged[q.server] ? { ...q, tool_: q.tool, tool: q.server } : { ...q, tool_: q.tool, tool: -1, answer: q.offline, why: q.offWhy, verdict: "not connected" }; };
const hasCall = () => O().tool >= 0;
const toolCount = () => D.servers.reduce((n, s, i) => n + (plugged[i] ? s.tools.length : 0), 0);
const nPlugged = () => plugged.reduce((a, b) => a + b, 0);

// ---------- the cables ----------
const routeCache = {};
function route(id) {
  const c = D.cables[id], e = c.plug != null ? plugE[c.plug] * D.plugOut : 0, key = e.toFixed(2);
  if (!routeCache[id] || routeCache[id].key !== key) {
    const pts = cableRoute(c, e), [lo, hi] = splitRoute(pts, c.top);
    const len = [0];
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]));
    routeCache[id] = { key, pts, lo, hi, len, split: lo.length - 1, dirty: true };
  }
  return routeCache[id];
}
const dOf = (pts) => "M" + pts.map((p) => P3(p).map((v) => v.toFixed(1)).join(" ")).join("L");
function drawCables() {
  for (const c of D.cables) {
    if (c.plug == null) continue;
    const r = route(c.id);
    if (!r.dirty) continue;
    r.dirty = false;
    for (const p of cableEls.low[c.id].querySelectorAll("path")) p.setAttribute("d", dOf(r.lo));
  }
}
// a point a fraction f of the way along server i's link, from the client end; null while hidden in the jack
function along(i, f) {
  const ids = D.links[i], rs = ids.map(route), total = rs.reduce((n, r) => n + r.len[r.len.length - 1], 0);
  let d = clamp01(f) * total;
  for (const r of rs) {
    const L = r.len[r.len.length - 1];
    if (d <= L || r === rs[rs.length - 1]) {
      let j = 1; while (j < r.len.length - 1 && r.len[j] < d) j++;
      const t = (d - r.len[j - 1]) / Math.max(1e-6, r.len[j] - r.len[j - 1]);
      const p = lerp3(r.pts[j - 1], r.pts[j], clamp01(t));
      const inJack = ids.length > 1 && ((r === rs[0] && p[1] > D.jackY + 0.4) || (r === rs[1] && p[0] < D.jackX[1] + 0.4));
      return { p, front: j > r.split, hidden: inJack };
    }
    d -= L;
  }
}
// show the packet for server i at fraction f (going to the server) or hide it (f < 0)
function putPacket(i, f) {
  const lo = packets.low[i], hi = packets.high[i];
  if (f < 0 || f > 1) { setO(lo, 0); setO(hi, 0); return null; }
  const a = along(i, f);
  const [x, y] = P3([a.p[0], a.p[1], a.p[2] + 0.2]);
  const show = a.front ? hi : lo, hide = a.front ? lo : hi;
  show.setAttribute("cx", x.toFixed(1)); show.setAttribute("cy", y.toFixed(1));
  setO(show, a.hidden ? 0 : 1); setO(hide, 0);
  return a.hidden ? null : a.p;
}

// ---------- steps ----------
function announce(text) { if (liveText.textContent !== text) liveText.textContent = text; }
function stepText(n) {
  const o = O(), t = hasCall(), sv = t ? D.servers[o.server] : null;
  if (n === 0) return "ready · " + nPlugged() + " servers plugged in, nothing sent yet";
  if (n === 1) return "initialize · each client ↔ its server: version + capabilities";
  if (n === 2) return "tools/list · " + toolCount() + " tools from " + nPlugged() + " servers → the desk";
  if (n === 3) return t ? "choose · card " + (o.server + 1) + ", " + sv.name + "." + o.tool_ : "choose · no " + D.servers[o.server].name + " card on the desk, so text";
  if (n === 4) return t ? "tools/call · " + o.tool_ + " " + json(o.args) + " over " + sv.transport : "no call";
  if (n === 5) return t ? (o.isError ? "result · isError: true, " + short(o.result, 26) : "result · " + o.result) : "no result";
  return "answer · " + o.verdict;
}
// the local progress of an element through a step: 0 before it, ph during it, 1 after
const during = (s) => (step > s ? 1 : step < s ? 0 : ph);

function goals() {
  const o = O(), t = hasCall();
  return {
    conn: plugged.map((p) => (p ? Math.min(step, 2) : 0)),
    q: step >= 3 ? ease(seg(during(3), 0, 0.45)) : 0,
    dial: step >= 3 && (step > 3 || ph >= 0.5) ? D.stops[t ? o.server + 1 : 4] : D.stops[0],
  };
}

function fillText() {
  const o = O(), t = hasCall();
  qlines.forEach((el, n) => (el.textContent = Q().lines[n]));
  callT[0].textContent = t ? "call · " + o.tool_ : "";
  callT[1].textContent = t ? short(json(o.args), 30) : "";
  resT[0].textContent = t ? (o.isError ? "result · isError: true" : "result") : "";
  resT[1].textContent = t ? short(o.result, 30) : "";
  const lines = ["", ""];
  for (const w of o.answer.split(" ")) { const n = lines[1] || (lines[0] + " " + w).trim().length > 26 ? 1 : 0; lines[n] = (lines[n] + " " + w).trim(); }
  lines[1] = short(lines[1], 27);
  ansT[0].textContent = lines[0]; ansT[1].textContent = lines[1];
  whyEl.innerHTML = "<b>" + o.verdict + ".</b> " + esc(o.why);
  fillLog();
}

// the same session as JSON-RPC, for the server this question needs
function fillLog() {
  const o = O(), t = hasCall(), i = Q().server, sv = D.servers[i];
  const capsObj = {}; sv.caps.forEach((c, r) => { if (c) capsObj[D.capNames[r]] = {}; });
  const tools = sv.tools.map((tool) => ({ name: tool.name, description: tool.desc, inputSchema: { type: "object", properties: Object.fromEntries(Object.entries(tool.props).map(([k, v]) => [k, { type: v }])), required: Object.keys(tool.props) } }));
  const via = sv.transport === "HTTP" ? "over HTTP (POST to the server's URL)" : "over stdio (one line per message)";
  const blocks = [];
  if (plugged[i]) {
    blocks.push({ at: 1, who: "client " + (i + 1) + " → " + sv.name + " · " + via, text: json({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: D.version, capabilities: {}, clientInfo: { name: "host", version: "1.0" } } }) });
    blocks.push({ at: 1, who: sv.name + " → client " + (i + 1), text: json({ jsonrpc: "2.0", id: 1, result: { protocolVersion: D.version, capabilities: capsObj, serverInfo: { name: sv.name, version: "1.0" } } }) + "\\n" + "then the client: " + json({ jsonrpc: "2.0", method: "notifications/initialized" }) });
    blocks.push({ at: 2, who: "client " + (i + 1) + " → " + sv.name, text: json({ jsonrpc: "2.0", id: 2, method: "tools/list" }) });
    blocks.push({ at: 2, who: sv.name + " → client " + (i + 1), text: json({ jsonrpc: "2.0", id: 2, result: { tools } }) });
  } else {
    blocks.push({ at: 1, who: sv.name + " · unplugged", text: "No client, no session: nothing is sent, and " + sv.name + "'s tools are not listed." });
  }
  blocks.push({ at: 3, who: "host → model", text: "The tool definitions from every connected server (" + toolCount() + " tools), and the question: " + json(Q().q) });
  if (t) {
    blocks.push({ at: 4, who: "client " + (i + 1) + " → " + sv.name, text: json({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: o.tool_, arguments: o.args } }) });
    blocks.push({ at: 5, who: sv.name + " → client " + (i + 1) + " → the model's context", text: json({ jsonrpc: "2.0", id: 3, result: { content: [{ type: "text", text: o.result }], isError: o.isError } }) });
  }
  blocks.push({ at: 6, who: "model → user", text: o.answer });
  logEl.innerHTML = blocks.map((b) => '<div class="pc-msg" data-at="' + b.at + '"><span class="pc-who">' + esc(b.who) + '</span><pre>' + esc(b.text) + "</pre></div>").join("");
  markLog();
}
function markLog() {
  [...logEl.children].forEach((el) => { const a = Number(el.dataset.at); el.toggleAttribute("data-on", a === step); el.toggleAttribute("data-later", a > step); });
}

function setStep(n) {
  n = Math.max(0, Math.min(LAST, n));
  if (n === step) return;
  ph = n > step ? 0 : 1;
  // the model only chooses from cards already on the desk: finish any handshake still running
  if (n >= 3) for (let i = 0; i < 3; i++) if (plugged[i]) { conn[i] = 2; card[i] = 1; cardO[i] = 1; }
  step = n;
  controls();
  markLog();
  if (!touring) announce(stepText(step));
  run_();
}
// with no call, there is nothing to send: skip from the choice straight to the answer
const stepFwd = (s) => (!hasCall() && s >= 3 && s < LAST ? LAST : s + 1);
const stepBack = (s) => (!hasCall() && s === LAST ? 3 : s - 1);

function ask() {
  hold(); select(null);
  qi = (qi + 1) % D.questions.length;
  if (step > 2) { step = 2; ph = 1; }
  fillText(); controls(); run_();
  announce("question · “" + Q().q + "”");
}
function togglePlug(i) {
  hold();
  plugged[i] = plugged[i] ? 0 : 1;
  // unplugged mid-call: back to the choice; plugged back in: its handshake has to finish before the model can choose it
  if (!plugged[i] && step >= 4 && Q().server === i) { step = 3; ph = 1; }
  if (plugged[i] && step > 2) { step = 2; ph = 1; }
  fillText(); controls(); run_();
  announce(D.servers[i].name + (plugged[i] ? " plugged in · initialize, then tools/list" : " unplugged · its tools leave the desk"));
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

function controls() {
  prev.disabled = step === 0;
  next.querySelector("span").textContent = D.steps[step].next;
  next.setAttribute("aria-label", D.steps[step].next);
  const skip = !hasCall();
  dots.forEach((dot, index) => { const s = index + 1; dot.toggleAttribute("data-on", s <= step); dot.toggleAttribute("data-skip", skip && s >= 4 && s <= 5); });
  stage.setAttribute("aria-valuenow", String(step));
  stage.setAttribute("aria-valuetext", stepText(step));
  plugButtons.forEach((b, i) => { b.setAttribute("aria-pressed", String(!!plugged[i])); b.querySelector("span").textContent = plugged[i] ? "in" : "out"; });
}

function update(dt, calm) {
  const g = goals();
  let busy = false;
  const go = (x, target, rate) => { const nx = calm ? target : follow(x, target, rate, dt); if (nx !== target) busy = true; return nx; };
  // forward motion is the step's own clock; backward motion eases home
  const track = (x, target) => (target >= x ? target : go(x, target, 6));
  if (ph < 1) { ph = calm ? 1 : Math.min(1, ph + dt / 1.9); busy = true; }
  for (let i = 0; i < 3; i++) {
    const c = calm ? g.conn[i] : toward(conn[i], g.conn[i], g.conn[i] < conn[i] ? 6 : 0.72, dt);
    if (c !== g.conn[i]) busy = true;
    conn[i] = c;
    plugE[i] = go(plugE[i], plugged[i] ? 0 : 1, 5);
    const want = plugged[i] && conn[i] >= 2 ? 1 : 0;
    cardO[i] = go(cardO[i], plugged[i] ? 1 : 0, 6);
    if (!plugged[i] && cardO[i] < 0.02) card[i] = 0;
    else card[i] = calm ? want : toward(card[i], want, want ? 1.1 : 3, dt);
    if (card[i] !== want && plugged[i]) busy = true;
  }
  qv = track(qv, g.q);
  dialA = go(dialA, g.dial, 4);
  const o = O(), t = hasCall();
  hopV = track(hopV, t ? ease(seg(during(4), 0.18, 0.5)) : 0);
  resV = track(resV, t ? ease(seg(during(5), 0.55, 1)) : 0);
  ansV = track(ansV, ease(seg(during(6), 0.3, 1)));
  return busy;
}

function place() {
  const o = O(), t = hasCall(), si = Q().server;
  drawCables();
  // plugs: in, or pulled out along the cable
  plugs.forEach((el, i) => setT(el, shift(0, plugE[i] * D.plugOut, 0)));
  // the handshake packets: initialize out and back, then tools/list out and back
  const pk = [null, null, null];
  for (let i = 0; i < 3; i++) {
    const c = conn[i];
    let f = -1, dir = 1;
    if (c > 0 && c < 1) { f = c < 0.5 ? c * 2 : 2 - c * 2; dir = c < 0.5 ? 1 : -1; }
    else if (c > 1 && c < 2) { f = c < 1.5 ? (c - 1) * 2 : 4 - c * 2; dir = c < 1.5 ? 1 : -1; }
    pk[i] = f >= 0 ? { p: putPacket(i, f), dir, kind: c < 1 ? "init" : "list" } : null;
    if (!pk[i]) putPacket(i, -1);
    setLit(clamps[i], plugged[i] && c >= 1);
    setLit(slamps[i], plugged[i] && c >= 1);
  }
  for (const c of caps) setLit(c.el, plugged[c.i] && conn[c.i] >= 1);
  // tool cards: appear on the client's lid when tools/list returns, then go to the desk
  tcards.forEach((el, i) => {
    const appear = clamp01((conn[i] - 1.9) * 10);
    moveTo(el, D.clientTop[i], hop(D.clientTop[i], D.desk[i], card[i], 14));
    setO(el, Math.min(appear || (card[i] > 0 ? 1 : 0), cardO[i]));
    setLit(el.querySelector(".iso-solid"), step >= 3 && t && o.server === i && Math.abs(dialA - D.stops[i + 1]) < 0.05);
  });
  // the question
  moveTo(qcard, D.qHome, hop(D.qHome, D.qDesk, qv, 8));
  // the dial
  const a = dialA, [cx, cy] = D.dial;
  pointerEl.setAttribute("d", lineOnTop([cx + Math.cos(a) * 1.2, cy + Math.sin(a) * 1.2], [cx + Math.cos(a) * (D.knobR - 0.6), cy + Math.sin(a) * (D.knobR - 0.6)], D.knobZ, D.P));
  // the call slip: out of the booth onto the run-out, then to the chosen client's lid
  const p4 = during(4), out4 = ease(seg(p4, 0, 0.18));
  const cDest = D.clientTop[si];
  const cp = hopV > 0 ? hop(D.runAt, cDest, hopV, 12) : [D.runAt[0], D.runAt[1] - 5 * (1 - out4), D.runAt[2]];
  moveTo(callEl, D.runAt, cp);
  setO(callEl, t && step >= 4 ? (step === 4 ? out4 * (1 - seg(p4, 0.5, 0.6)) : 0) : 0);
  // tools/call down the cable, the tools drawer runs, the result comes back up
  if (t && step === 4 && p4 > 0.5 && p4 < 0.86) pk[si] = { p: putPacket(si, seg(p4, 0.52, 0.84)), dir: 1, kind: "call" };
  const p5 = during(5);
  if (t && step === 5 && p5 < 0.5) pk[si] = { p: putPacket(si, 1 - seg(p5, 0.06, 0.46)), dir: -1, kind: "result" };
  const runE = t ? (step === 4 ? seg(p4, 0.84, 1) : step === 5 ? 1 - seg(p5, 0, 0.2) : 0) : 0;
  drawers.forEach((el, i) => {
    const e = i === si ? ease(runE) * D.drawerOut : 0;
    setT(el, shift(0, e, 0));
    const key = e.toFixed(1);
    if (drawerBodies[i]._k !== key) {
      drawerBodies[i]._k = key;
      const [z0, z1] = D.drawerZ, f = D.fronts[i];
      drawerBodies[i].innerHTML = e > 0.05 ? solidSvg(slabOf({ x: f.x + 1.5, y: f.y, w: f.w - 3, d: e, r: 0.3 }, z0 + 0.6, z1 - z0 - 1.2, D.P, 1), { tone: "mid" }) : "";
    }
  });
  // the result slip: rises out of the client's lid, then goes to the desk
  const rUp = t ? ease(seg(p5, 0.44, 0.56)) : 0;
  const rp = resV > 0 ? hop(cDest, D.resDesk, resV, 14) : [cDest[0], cDest[1], cDest[2] - 1.5 * (1 - rUp)];
  moveTo(resEl, D.resDesk, rp);
  setO(resEl, t && step >= 5 ? rUp : 0);
  // the answer: out of the booth, then to the user
  const p6 = during(6), aOut = ease(seg(p6, 0, 0.3));
  const ap = ansV > 0 ? hop(D.runAt, D.ansUser, ansV, 10) : [D.runAt[0], D.runAt[1] - 5 * (1 - aOut), D.runAt[2]];
  moveTo(ansEl, D.runAt, ap);
  setO(ansEl, step >= 6 ? aOut : 0);
  setLit(thinkEl, (step === 3 && ph < 1) || (step === 4 && p4 < 0.2) || (step === 6 && p6 < 0.95));
  labels(o, t, si, pk, { cp, rp, ap, runE });
  const text = selected ? D.parts[selected].fact : stepText(step);
  if (readout.textContent !== text) readout.textContent = text;
}

// readable labels: what is on each cable, the choice, the call, the result and the answer.
// The current step's label is strong; the rest are minor, so phones show one or two at a time.
const toBox = (a, b, side, o = {}) => ({ ...o, at: a, dx: b[0] - a[0], dy: b[1] - a[1], side });
// fixed spots in the card's empty margins, in SVG units: top-left, top-right, bottom-left, bottom-right
const TL = (n) => [14, 30 + n * 24], TR = (n) => [626, 30 + n * 24], BL = (n) => [14, 262 + n * 24], BR = (n) => [626, 334 + n * 24], MR = (n) => [470, 236 + n * 26];
function labels(o, t, si, pk, { cp, rp, ap, runE }) {
  co.begin();
  const sv = (i) => D.servers[i];
  if (step < 4) co.put("model", toBox(D.callAt.booth, [626, 112], "left", { text: "model · never speaks MCP", minor: true }));
  if (step === 0) {
    co.put("host", toBox(D.callAt.host, [14, 110], "right", { text: "host · 1 client per server", strong: true }));
    co.put("plug", toBox(D.callAt.plug[2], MR(0), "right", { text: "same plug on every server", strong: true }));
    co.put("stdio", toBox(D.callAt.server[0], BL(0), "right", { text: "local · stdio", minor: true }));
    co.put("jack", toBox(D.callAt.jack, MR(1), "right", { text: "remote · Streamable HTTP", minor: true }));
  }
  for (let i = 0; i < 3; i++) {
    if (!plugged[i]) { co.put("off" + i, toBox(D.callAt.plug[i], i === 2 ? BR(2) : BL(2 + i), i === 2 ? "left" : "right", { text: sv(i).name + " · unplugged", strong: true })); continue; }
    const k = pk[i];
    if (k && k.p) {
      const text = k.kind === "init" ? (k.dir > 0 ? "initialize →" : "← capabilities: " + D.capNames.filter((_, r) => sv(i).caps[r]).join(", "))
        : k.kind === "list" ? (k.dir > 0 ? "tools/list →" : "← " + sv(i).tools.length + " tool" + (sv(i).tools.length > 1 ? "s" : ""))
        : k.kind === "call" ? "tools/call · " + o.tool_ + " →"
        : (o.isError ? "← isError: true" : "← result");
      const main = i === si || k.kind === "call" || k.kind === "result";
      co.put("pk" + i, toBox(P3(k.p), i === 2 ? BR(1) : BL(i), i === 2 ? "left" : "right", { text: sv(i).name + " " + text, strong: main, minor: !main }));
    }
  }
  if (step === 2 && conn.every((c, i) => !plugged[i] || c >= 2)) co.put("desk", toBox(D.callAt.desk, TL(0), "right", { text: toolCount() + " tool definitions → the model", strong: true }));
  if (step === 3) {
    co.put("q", toBox(P3([D.qDesk[0], D.qDesk[1], D.qDesk[2] + 1]), TL(0), "right", { text: "“" + Q().q + "”", strong: ph < 0.5, minor: ph >= 0.5 }));
    if (ph >= 0.5) co.put("tool", t ? toBox(P3([D.desk[si][0], D.desk[si][1] - 4, D.desk[si][2] + 1]), TL(1), "right", { text: "chose " + (si + 1) + " · " + o.tool_, strong: true })
      : toBox(P3([D.dial[0], D.dial[1], D.knobZ]), TR(1), "left", { text: "TXT · no " + sv(si).name + " tool connected", strong: true }));
  }
  if (t && step === 4 && !(pk[si] && pk[si].kind === "call")) {
    if (runE > 0.5) co.put("run", toBox(D.callAt.drawer[si], si === 2 ? BR(1) : BL(1), si === 2 ? "left" : "right", { text: sv(si).name + " runs " + o.tool_ + "()", strong: true }));
    else co.put("call", toBox(P3([cp[0], cp[1], cp[2] + 1]), TR(1), "left", { text: "call slip · " + o.tool_ + " " + short(json(o.args), 28), strong: true }));
  }
  if (t && step === 5 && !(pk[si] && pk[si].kind === "result")) co.put("res", toBox(P3([rp[0], rp[1], rp[2] + 1]), TL(0), "right", { text: (o.isError ? "isError: true · " : "result · ") + short(o.result, 30), strong: true }));
  if (step >= 6) co.put("ans", toBox(P3([ap[0], ap[1], ap[2] + 1]), TL(0), "right", { text: "“" + short(o.answer, 52) + "”", strong: true }));
  co.end();
}

// the idle tour: connect, then each question, then unplug the weather server and plug it back in
const TOUR = [[0, [1, 1, 1]], [1, [1, 1, 1]], [2, [1, 1, 1]], [0, [1, 1, 0]], [0, [1, 1, 1]]];
const BEAT = 2.6;
function settled() { return conn.every((c, i) => c === (plugged[i] ? Math.min(step, 2) : 0)) && ph >= 1; }
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
  last = now;
  if (touring) {
    tourClock += dt;
    if (tourClock >= BEAT && settled()) {
      tourClock = 0;
      if (step === LAST) {
        tourLap = (tourLap + 1) % TOUR.length;
        const [a, m] = TOUR[tourLap];
        qi = a; m.forEach((v, i) => (plugged[i] = v));
        if (tourLap === 0) { step = 0; ph = 1; for (let i = 0; i < 3; i++) conn[i] = 0; } else { step = 2; ph = 1; }
        fillText(); controls(); markLog();
      } else setStep(stepFwd(step));
    }
  }
  const busy = update(dt, still.matches);
  place();
  frame = visible && (busy || touring) ? requestAnimationFrame(tick) : 0;
}
function run_() { if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); } }

function hold() {
  touring = false;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (still.matches || selected || stage.matches(":hover, :focus-within") || ROOT.matches(":focus-within")) return hold();
    touring = true;
    tourClock = 0;
    run_();
  }, 9000);
}
const go = (n) => { hold(); setStep(n); };
const forward = () => { if (step === LAST) ask(); else go(stepFwd(step)); };
const back = () => go(stepBack(step));

new IntersectionObserver((entries) => { visible = entries[entries.length - 1].isIntersecting; if (visible) run_(); }, { rootMargin: "120px 0px" }).observe(stage);

const partAt = (target) => target.closest && target.closest("[data-part]");
stage.addEventListener("pointermove", (event) => { if (event.pointerType !== "mouse") return; hold(); const g = partAt(event.target); select(g ? g.dataset.part : null); });
stage.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") select(null); });
stage.addEventListener("click", (event) => {
  hold();
  const pl = event.target.closest && event.target.closest("[data-plug]");
  if (pl) return togglePlug(Number(pl.dataset.plug));
  const g = partAt(event.target); if (!g) return select(null);
  if (event.pointerType !== "mouse") select(selected === g.dataset.part ? null : g.dataset.part);
});
stage.addEventListener("keydown", (event) => {
  const keys = { ArrowRight: forward, ArrowDown: forward, ArrowLeft: back, ArrowUp: back, Home: () => go(0), End: () => go(LAST), " ": forward, Enter: forward, Escape: () => { hold(); select(null); }, q: ask, Q: ask, 1: () => togglePlug(0), 2: () => togglePlug(1), 3: () => togglePlug(2) };
  if (!keys[event.key]) return;
  event.preventDefault();
  keys[event.key]();
});
prev.addEventListener("click", back);
next.addEventListener("click", forward);
askButton.addEventListener("click", ask);
plugButtons.forEach((b, i) => b.addEventListener("click", () => togglePlug(i)));
for (const item of items) {
  const id = item.dataset.select;
  item.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") { hold(); select(id); } });
  item.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") select(null); });
  const pickPart = () => { hold(); select(id); let s = D.parts[id].step; if (!hasCall() && s >= 4 && s <= 5) s = 3; setStep(s); };
  item.addEventListener("click", pickPart);
  item.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); pickPart(); } });
  item.addEventListener("focus", () => { hold(); select(id); });
  item.addEventListener("blur", () => select(null));
}
fillText();
update(0, true);
controls();
place();
`;

const plateBody = k.plateHtml({
  fig: "Fig 17",
  title: "MCP · one plug, many tools",
  hint: "← → step · Q question · 1 2 3 plug · L labels · F expand",
  readout: "ready · 3 servers plugged in, nothing sent yet",
  keys: [
    { mark: "lit", label: "Live parts: a connected client and server, the drawers it declared, a packet on the cable, the card the model chose" },
    { mark: "raised", label: "The plug: the same on every server, local (stdio) or remote (HTTP)" },
  ],
  caption: "MCP, the Model Context Protocol. The host app runs one client per server. On connect, initialize agrees a protocol version and the capabilities each side has (tools, resources, prompts); then tools/list returns each tool's name, description and input schema, and the host gives those to the model as tool definitions. When the model asks for a tool, the host's client for that server sends tools/call as JSON-RPC, over stdio to a local process or over HTTP to a remote one, and the result goes back into the context. The servers, tools and results are scripted toy examples, one behaviour each, not live services.",
  body: `<div class="iso-stage" tabindex="0" role="slider" aria-label="MCP. Arrow keys step through connecting and one tool call; Q asks the next question; 1, 2 and 3 plug or unplug the files, github and weather servers; hover or tap a part to read about it." aria-valuemin="0" aria-valuemax="${STEPS.length - 1}" aria-valuenow="0" aria-valuetext="ready">${svg}${calloutLayer(W, H)}</div>
<div class="pc-controls"><button type="button" class="pc-btn" data-prev aria-label="Back one step" disabled>←</button><span class="pc-dots" aria-hidden="true">${STEPS.slice(1).map(() => "<i data-dot></i>").join("")}</span><button type="button" class="pc-btn pc-right" data-ask aria-keyshortcuts="Q">Next question</button>${SERVERS.map((s, i) => `<button type="button" class="pc-btn" data-plugbtn="${i}" aria-pressed="true" aria-keyshortcuts="${i + 1}" aria-label="${s.name} server: plugged in or out">${s.name} <span>in</span></button>`).join("")}<button type="button" class="pc-btn pc-next" data-next><span>${STEPS[0].next}</span> →</button>${LABELS_BUTTON}${EXPAND_BUTTON}<span class="pc-live" aria-live="polite" data-live></span></div>`,
});

const extra = `<h4 style="margin:6px 0 0">What happened</h4><p class="pc-why" data-why aria-live="polite"></p><h4 style="margin:14px 0 0">The same session as JSON-RPC</h4><p class="tip">The messages between the client and the server this question needs (protocol version ${VERSION}). The step you are on is marked; later messages are greyed.</p><div class="pc-log" data-log></div>`;
const CSS = `${CALLOUT_CSS}
.anatomy-embed .iso-plate{padding-bottom:58px}
.anatomy-embed .iso-plate-corner[data-corner="readout"]{bottom:18px}
@media (max-width:600px){.anatomy-embed .iso-plate{padding-bottom:50px}.anatomy-embed .iso-plate-corner[data-corner="readout"]{bottom:0;left:0;white-space:normal;text-align:right;line-height:1.35}}
.anatomy-embed [data-think] .iso-solid[data-lit]>.iso-fill,.anatomy-embed [data-think] .iso-solid[data-lit]>.iso-top,.anatomy-embed [data-think] .iso-solid[data-lit]>.iso-shade,
.anatomy-embed [data-clamp] .iso-solid[data-lit]>.iso-fill,.anatomy-embed [data-clamp] .iso-solid[data-lit]>.iso-top,.anatomy-embed [data-clamp] .iso-solid[data-lit]>.iso-shade,
.anatomy-embed [data-slamp] .iso-solid[data-lit]>.iso-fill,.anatomy-embed [data-slamp] .iso-solid[data-lit]>.iso-top,.anatomy-embed [data-slamp] .iso-solid[data-lit]>.iso-shade,
.anatomy-embed [data-cap] .iso-solid[data-lit]>.iso-fill,.anatomy-embed [data-cap] .iso-solid[data-lit]>.iso-top,.anatomy-embed [data-cap] .iso-solid[data-lit]>.iso-shade{fill:var(--anatomy-lit)}
.anatomy-embed [data-think] .iso-solid>*,.anatomy-embed [data-clamp] .iso-solid>*,.anatomy-embed [data-slamp] .iso-solid>*,.anatomy-embed [data-cap] .iso-solid>*{transition:fill .3s}
.anatomy-embed [data-plug]{cursor:pointer}
.anatomy-embed .mc-packet{fill:var(--anatomy-lit);stroke:var(--anatomy-card);stroke-width:1.1;paint-order:stroke}
.anatomy-embed .pc-dots i[data-skip]{border-style:dashed;opacity:.5}
.anatomy-embed .pc-why{margin:4px 0 0;color:var(--text);font-size:.95rem}
.anatomy-embed .pc-log{display:grid;gap:8px;margin:6px 0 12px}
.anatomy-embed .pc-msg{border:1px solid var(--border);background:var(--surface);padding:8px 10px;min-width:0}
.anatomy-embed .pc-msg[data-on]{border-color:var(--text)}
.anatomy-embed .pc-msg[data-later]{opacity:.45}
.anatomy-embed .pc-who{display:block;font:11px var(--anatomy-mono);color:var(--muted);text-transform:uppercase;letter-spacing:.04em;margin-bottom:4px}
.anatomy-embed .pc-msg pre{margin:0;font:12px/1.5 var(--anatomy-mono);color:var(--text);white-space:pre-wrap;overflow-wrap:anywhere}
`;
const html = embedHtml({ slug: "mcp", plate: plateBody, parts: partsHtml(PARTS, { extra }), css: CSS, task: "Step through “Will it rain in Seattle tomorrow?”: watch initialize and tools/list run down every cable, then the call go out over HTTP. Press Q for a local call over stdio, and Q again for “Summarize notes.md.”, where the tool fails and the error comes back as a result. Then unplug the weather server (3) and ask about the rain again: its card leaves the desk and the model can only answer in text.", live });
page("mcp", html, {
  title: "Anatomy of MCP",
  lede: `A host console with one client per server, and three servers on the same keyed plug: connect them, list their tools, run a call and break one. It builds on <a href="../tool-calling/">tool calling</a>: the model still only writes a call slip; MCP is how the host finds the tools and carries the call.`,
});
