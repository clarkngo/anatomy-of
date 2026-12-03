// Offline: embeds the figure's texts with a real embedding model and writes space.json.
// The page never calls a model; it reads the numbers this script saved.
//
//   ollama pull nomic-embed-text
//   node embeddings/embed.mjs        (needs Ollama running on localhost:11434)
//
// Every text gets the same task prefix, "clustering: ", so cards and questions share one space
// (nomic-embed-text's retrieval prefixes, search_query / search_document, shift questions away
// from documents, which a 2-D map would show as a gap). Similarity is the cosine of the full
// 768-number vectors. The 2-D table positions come from metric MDS (SMACOF) on cosine distance
// (1 − cosine): a squashed map that keeps the distances as well as two dimensions can.
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const MODEL = "nomic-embed-text", PREFIX = "clustering: ";

// the store's cards: short lines taken from the RAG figure's documents (rag-pipeline/docs.json)
export const CARDS = [
  { text: "Returns within 30 days for a full refund", doc: "Return Policy" },
  { text: "Refunds go to the original payment", doc: "Return Policy" },
  { text: "Final sale items cannot be returned", doc: "Return Policy" },
  { text: "Standard shipping takes 5-7 business days", doc: "Shipping" },
  { text: "Track your order online", doc: "Shipping" },
  { text: "Customs fees on Canadian orders", doc: "Shipping" },
  { text: "Warranty against manufacturing defects", doc: "Warranty" },
  { text: "Claims need proof of purchase", doc: "Warranty" },
  { text: "Ridgeline 2P backpacking tent", doc: "Tents" },
  { text: "Full-coverage rainfly", doc: "Tents" },
  { text: "Sleeping bags", doc: "Tents" },
  { text: "Traverse 55L with a ventilated back panel", doc: "Backpacks" },
  { text: "Hydration bladder sleeve", doc: "Backpacks" },
  { text: "Hip belt pockets", doc: "Backpacks" },
];
// what a reader can drop in
export const DROPS = [
  "Can I send back a worn jacket?", "send back", "refund", "return", "tent", "backpack",
  "How long until my order arrives?", "Something to carry water on a hike", "My tent pole snapped", "Where do I sleep at camp?",
];

async function embed(texts) {
  const res = await fetch("http://localhost:11434/api/embed", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model: MODEL, input: texts.map((t) => PREFIX + t) }) });
  if (!res.ok) throw new Error("ollama: " + res.status);
  return (await res.json()).embeddings.map((v) => { const n = Math.hypot(...v); return v.map((x) => x / n); });
}
const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);

// classical MDS start (top two eigenvectors by power iteration), then SMACOF to lower the stress
function mds(D, iters = 600) {
  const n = D.length, J = (i, j) => (i === j ? 1 : 0) - 1 / n;
  const B = D.map((row, i) => row.map((_, j) => { let s = 0; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) s += J(i, a) * D[a][b] ** 2 * J(b, j); return -s / 2; }));
  const eig = (M, not) => { let v = M.map((_, i) => Math.sin(i + 1 + (not ? 7 : 0))); for (let t = 0; t < 500; t++) { let w = M.map((r) => dot(r, v)); if (not) { const p = dot(w, not); w = w.map((x, i) => x - p * not[i]); } const m = Math.hypot(...w); v = w.map((x) => x / m); } return [v, dot(M.map((r) => dot(r, v)), v)]; };
  const [v1, l1] = eig(B), [v2, l2] = eig(B, v1);
  let X = v1.map((_, i) => [v1[i] * Math.sqrt(l1), v2[i] * Math.sqrt(l2)]);
  for (let t = 0; t < iters; t++) {
    const Y = X.map(() => [0, 0]);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const d = Math.hypot(X[i][0] - X[j][0], X[i][1] - X[j][1]) || 1e-9, b = D[i][j] / d;
      Y[i][0] += b * (X[i][0] - X[j][0]) + X[j][0]; Y[i][1] += b * (X[i][1] - X[j][1]) + X[j][1];
    }
    X = Y.map(([x, y]) => [x / n, y / n]);
  }
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const d = Math.hypot(X[i][0] - X[j][0], X[i][1] - X[j][1]); num += (d - D[i][j]) ** 2; den += D[i][j] ** 2; }
  return { X, stress: Math.sqrt(num / den) };
}

const texts = [...CARDS.map((c) => c.text), ...DROPS];
const V = await embed(texts);
const D = V.map((a) => V.map((b) => Math.max(0, 1 - dot(a, b))));
const { X, stress } = mds(D);
const r3 = (x) => Math.round(x * 1000) / 1000;
const nc = CARDS.length;
const out = {
  model: MODEL, prefix: PREFIX, dims: V[0].length,
  note: "Cosines are of the full vectors. xy is a 2-D MDS map of cosine distance; stress " + r3(stress) + ".",
  stress: r3(stress),
  cards: CARDS.map((c, i) => ({ ...c, xy: X[i].map(r3), head: V[i].slice(0, 12).map(r3) })),
  drops: DROPS.map((t, j) => ({ text: t, xy: X[nc + j].map(r3), head: V[nc + j].slice(0, 12).map(r3), cos: CARDS.map((_, i) => r3(dot(V[nc + j], V[i]))) })),
};
writeFileSync(join(HERE, "space.json"), JSON.stringify(out, null, 1) + "\n");
console.log("wrote embeddings/space.json · " + out.dims + " dims · MDS stress " + out.stress);
for (const d of out.drops) console.log(d.text.padEnd(36), d.cos.map((c, i) => [c, i]).sort((a, b) => b[0] - a[0]).slice(0, 3).map(([c, i]) => CARDS[i].text.slice(0, 20) + " " + c).join(" | "));
