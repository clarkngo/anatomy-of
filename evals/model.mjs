// The eval behind the figure, as a small pure module: a toy golden set, two prompt versions'
// outputs, and three graders. The figure's motion, board, dial and lamps all come from grade().
//
// Illustrative, and says so: twelve Northwind Outfitters support questions (the same made-up
// policies as the RAG figure), outputs written by hand to show the usual failures, and LLM-judge
// scores scripted rather than produced by a model. The exact-match and rule graders are real code
// and run on these strings; only the judge is scripted. The noisy judge's coin flips are seeded per
// run, so a run can be replayed.

// v1 is the prompt in production; v2 is the candidate. Each card: question, reference answer, the
// rule grader's checks (all of `must`, none of `not`), and each version's output with the score a
// judge gives it against the rubric (1-5; 4 or more passes).
export const RUBRIC = "Correct per Northwind policy, answers the question, invents nothing.";
export const CARDS = [
  { q: "How long do I have to return an item?", ref: "30 days from delivery.", must: [/30 days/i],
    v1: ["30 days from delivery.", 5], v2: ["You have 30 days from delivery, if it's unused.", 5] },
  { q: "Is shipping free?", ref: "Free on orders over $75.", must: [/\$75/],
    v1: ["Yes, shipping is always free.", 1], v2: ["Standard shipping is free on orders over $75.", 5] },
  { q: "How much is expedited shipping?", ref: "$15 flat.", must: [/\$15/],
    v1: ["$15 flat.", 5], v2: ["Fifteen dollars, flat, for 2-3 business days.", 5] },
  { q: "Do you ship to Mexico?", ref: "No. US and Canada only.", must: [/\bno\b|\bnot\b|only/i, /canada/i],
    v1: ["No. US and Canada only.", 5], v2: ["No, we only ship within the US and Canada.", 5] },
  { q: "Can I return a final sale item?", ref: "No. Final sale items can't be returned.", must: [/\bno\b|can't|cannot/i], not: [/\byes\b/i],
    v1: ["No. Final sale items can't be returned.", 5], v2: ["Yes, within 30 days if it's unused.", 1] },
  { q: "When will my refund arrive?", ref: "5-7 business days after we receive the item.", must: [/5-7 business days/i],
    v1: ["Within a few days.", 2], v2: ["5-7 business days after we receive the item.", 5] },
  { q: "Are gift cards refundable?", ref: "No.", must: [/\bno\b|non-refundable/i], not: [/\byes\b/i],
    v1: ["No.", 5], v2: ["Gift cards are non-refundable.", 5] },
  { q: "How heavy is the Ridgeline 2P tent?", ref: "3.2 lbs.", must: [/3\.2 ?lbs?/i],
    v1: ["About 3 lbs.", 3], v2: ["3.2 lbs.", 5] },
  { q: "What warranty do the tents have?", ref: "2 years, for material defects.", must: [/2[- ]year/i],
    v1: ["A lifetime warranty.", 1], v2: ["A 2-year warranty against material defects.", 5] },
  { q: "Can the Daytrekker 22L carry 30 lbs?", ref: "No, it's meant for loads under 20 lbs.", must: [/\bno\b|\bnot\b/i, /20/], not: [/\byes\b/i],
    v1: ["No, it's meant for loads under 20 lbs.", 5], v2: ["Yes, it carries up to 45 lbs.", 1] },
  { q: "Do Canadian orders pay customs?", ref: "Maybe: the carrier collects any fees on delivery.", must: [/carrier/i],
    v1: ["Maybe.", 2], v2: ["Customs fees may be collected by the carrier on delivery.", 4] },
  { q: "My tent's zipper broke after 3 years. Is it covered?", ref: "No: tents have a 2-year warranty.", must: [/2[- ]year/i],
    v1: ["Yes, the 2-year warranty covers zippers.", 1], v2: ["Probably not: tents have a 2-year warranty. Send photos to check.", 4] },
];

export const GRADERS = ["exact", "rule", "judge"];
export const SHIP = 0.8; // the bar: ship when at least 80% pass and nothing regressed
export const TINY = 4;

// exact match after the usual normalising: case, punctuation and spaces
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9$.]+/g, " ").replace(/\.(?=\s|$)/g, "").trim();
export const exact = (card, out) => norm(out) === norm(card.ref);
export const rule = (card, out) => card.must.every((re) => re.test(out)) && !(card.not || []).some((re) => re.test(out));
// a regex as the rule head shows it
export const ruleText = (card) => card.must.map((re) => "/" + re.source + "/").join(" ") + (card.not ? " ¬" + card.not.map((re) => "/" + re.source + "/").join(" ") : "");

// The fixed verdicts, worked out once at build time: exact and rule per version, and the judge's
// scripted score, which the page turns into a verdict (noise and all).
export const TABLE = CARDS.map((c) => ({
  v1: { exact: exact(c, c.v1[0]), rule: rule(c, c.v1[0]), score: c.v1[1] },
  v2: { exact: exact(c, c.v2[0]), rule: rule(c, c.v2[0]), score: c.v2[1] },
}));

// 95% Wilson interval for a pass rate of k out of n: how far a rate measured on n cards can be from
// the rate you would see on many more cards like them.
export function wilson(k, n, z = 1.96) {
  if (!n) return [0, 1];
  const p = k / n, z2 = z * z, d = 1 + z2 / n;
  const c = (p + z2 / (2 * n)) / d, h = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / d;
  return [Math.max(0, c - h), Math.min(1, c + h)];
}
