// The PINN loss from AI 440 Module 2, solved exactly for a small model.
//
// The wall: 20 cm, x scaled to [0, 1] (0 inside, 1 outside), t in hours, 0 to 12. It starts at
// 21 °C; at t = 0 the outside surface drops to −5 °C. Heat obeys du/dt = α d²u/dx², with the
// lesson simulator's α = 0.05 per hour in scaled units. Three sensors at 4, 10 and 16 cm read
// every 15 minutes for the first 3 hours, with ±0.3 °C noise (the simulator's readings, same seed).
//
// The lesson's loss is
//   data MSE at the readings  +  λ · mean squared residual at random collocation points  +  boundaries.
// Here the network is replaced by a model that is linear in its weights, so the loss is a sum of
// squares and its minimum can be found exactly (normal equations) instead of by gradient descent:
//   u(x, t) = 21 − 26x + Σn sin(nπx) · Σj c[n][j] · φj(t)
// The first two terms meet both boundaries by construction, so the boundary term is always zero.
// φj are free shapes in time: 1, t, t², and decaying exponentials at fixed rates. They can follow
// the heat equation (its solutions decay exponentially), or break it (a trend that keeps falling).
// With λ = 0 nothing ties the model to physics, and it is a data-only fit.
export const TI = 21, TO = -5, A0 = 0.05, TEND = 12, XS = [0.2, 0.5, 0.8], HOURS = 3, NOISE = 0.3;
export const LAMS = [0, 0.01, 0.1, 1, 10, 100, 1000];
export const ALPHAS = [0.5, 1, 1.5]; // the diffusivity the model assumes, as a share of the real one

// the true temperature: the simulator's 40-term series solution
const bn = (n) => 52 * (n % 2 ? 1 : -1) / (n * Math.PI);
export function truth(x, t) {
  let u = TI - 26 * x;
  for (let n = 1; n <= 40; n++) u += bn(n) * Math.sin(n * Math.PI * x) * Math.exp(-A0 * n * n * Math.PI * Math.PI * t);
  return u;
}
// the simulator's random numbers and readings
const rng = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
export function readings(H = HOURS, noise = NOISE) {
  const r = rng(5), out = [];
  for (let t = 0; t <= H + 1e-9; t += 0.25) for (const x of XS) { const g = (r() + r() + r() - 1.5) * 1.4; out.push([x, t, truth(x, t) + g * noise]); }
  return out;
}
// collocation points: random over the whole wall and all twelve hours
export function collocation(n = 600, seed = 11) {
  const r = rng(seed), out = [];
  for (let i = 0; i < n; i++) out.push([0.01 + 0.98 * r(), TEND * r()]);
  return out;
}

const NM = 5;
const RATES = [0.08, 0.2, 0.5, 1.2, 3, 7.5, 18]; // per hour
const S = (t) => t / TEND;
// each time shape and its derivative
const SHAPES = [
  [() => 1, () => 0],
  [(t) => S(t), () => 1 / TEND],
  [(t) => S(t) * S(t), (t) => 2 * S(t) / TEND],
  ...RATES.map((b) => [(t) => Math.exp(-b * t), (t) => -b * Math.exp(-b * t)]),
];
const NP = NM * SHAPES.length;
// the value row and the residual row (du/dt − α d²u/dx²) of one point
function valueRow(x, t) {
  const f = [];
  for (let n = 1; n <= NM; n++) { const s = Math.sin(n * Math.PI * x); for (const [p] of SHAPES) f.push(s * p(t)); }
  return f;
}
function residualRow(x, t, a) {
  const f = [];
  for (let n = 1; n <= NM; n++) {
    const s = Math.sin(n * Math.PI * x), k2 = n * n * Math.PI * Math.PI;
    for (const [p, dp] of SHAPES) f.push(s * (dp(t) + a * k2 * p(t)));
  }
  return f;
}
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
function solve(A, b) {
  const n = b.length; A = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) {
    let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j;
    [A[i], A[p]] = [A[p], A[i]];
    const d = A[i][i] || 1e-12;
    for (let j = i; j <= n; j++) A[i][j] /= d;
    for (let k = 0; k < n; k++) if (k !== i) { const f = A[k][i]; if (f) for (let j = i; j <= n; j++) A[k][j] -= f * A[i][j]; }
  }
  return A.map((r) => r[n]);
}

// Minimise  mean (u − y)² at the readings  +  λ · mean r² at the collocation points  (+ a tiny ridge
// so λ = 0 has one answer: the smallest weights that fit the data).
export function train(lam, alphaScale, R = readings(), C = collocation()) {
  const a = A0 * alphaScale, RIDGE = 1e-4;
  const A = Array.from({ length: NP }, () => new Array(NP).fill(0)), b = new Array(NP).fill(0);
  const add = (row, y, w) => { for (let i = 0; i < NP; i++) { if (!row[i]) continue; b[i] += w * row[i] * y; for (let j = 0; j < NP; j++) A[i][j] += w * row[i] * row[j]; } };
  for (const [x, t, y] of R) add(valueRow(x, t), y - (TI - 26 * x), 1 / R.length);
  if (lam > 0) for (const [x, t] of C) add(residualRow(x, t, a), 0, lam / C.length);
  for (let i = 0; i < NP; i++) A[i][i] += RIDGE;
  const c = solve(A, b);
  const u = (x, t) => TI - 26 * x + dot(valueRow(x, t), c);
  const res = (x, t) => dot(residualRow(x, t, a), c);
  const dataMse = R.reduce((s, [x, t, y]) => s + (u(x, t) - y) ** 2, 0) / R.length;
  const physMse = C.reduce((s, [x, t]) => s + res(x, t) ** 2, 0) / C.length;
  return { lam, alphaScale, a, c, u, res, dataMse, physMse };
}

// The lesson's three regions, scored against the truth (mean absolute error, °C), and the count of
// impossible predictions (outside −5 … 21 °C), on the simulator's own grids.
export function score(m) {
  const mae = (pts) => pts.reduce((s, [x, t]) => s + Math.abs(m.u(x, t) - truth(x, t)), 0) / pts.length;
  const at = [], btw = [], bey = [];
  for (let t = 0.25; t <= HOURS + 1e-9; t += 0.25) { for (const x of XS) at.push([x, t]); for (const x of [0.35, 0.65]) btw.push([x, t]); }
  for (let t = HOURS + 0.5; t <= TEND + 1e-9; t += 0.5) for (const x of [0.2, 0.35, 0.5, 0.65, 0.8]) bey.push([x, t]);
  let imp = 0;
  for (let t = 0; t <= TEND + 1e-9; t += 0.5) for (let x = 0.05; x < 1; x += 0.1) { const v = m.u(x, t); if (v < TO - 0.3 || v > TI + 0.3) imp++; }
  return { at: mae(at), between: mae(btw), beyond: mae(bey), impossible: imp };
}
