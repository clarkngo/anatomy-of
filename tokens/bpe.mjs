// A real byte-pair encoder with a toy vocabulary, for the tokens figure.
//
// The algorithm is the one GPT-style tokenizers use: split text into word-like pieces (a leading
// space stays with its word, numbers go in groups of up to three digits), turn each piece into its
// UTF-8 bytes, then apply learned merges, lowest rank first, until none applies. The merges are
// learned here, at build time, from CORPUS below: about 900 words of plain English about a trip to
// Rome. So English chat words become one token each, and anything the corpus never saw (rare words,
// code, long numbers, French, Vietnamese) falls apart into smaller pieces, down to single bytes.
// A real tokenizer learns ~100,000 to 200,000 merges from terabytes of text; this one learns a few
// hundred from one page, so its counts are illustrative, not what any real model would report.

export const CORPUS = `
You are a helpful assistant. Always answer the question the user asks. Always answer in plain English unless the user asks for French. The user asks a question and the assistant gives an answer. Keep the answer short and clear.
What is the capital of Italy? The capital of Italy is Rome. What is the capital of France? The capital of France is Paris. What is the capital of Spain? The capital of Spain is Madrid. Rome is the capital and the largest city in Italy. Paris is the capital of France, and people in France speak French.
How many people live there? Almost three million people live in Rome. About two million people live in Paris. Many people live in the city, and many more people visit the city every year. How many people visit Rome? Millions of people visit Rome every year.
What should I see first? You should see the old town first, then the river and the market. See the old town first, then walk along the river. The old town is small, so you can see it in one day. Then see the river and the bridges, and then the market.
Is it warm in May? Yes, it is warm in May and June. It is warm and sunny in May. It is cold in winter and hot in summer. The weather in spring is mild and sunny, and the weather in summer is hot. Is it cold in winter? Yes, it can be cold in winter.
Where can I eat well? You can eat well near the market, where the food is good and the prices are fair. Eat near the market. The food near the river is good too. Where is the market? The market is near the old town.
Thanks! One more tip? Here is one more tip: book your tickets early, because the lines are long in summer. Book your tickets early. Thanks for the question. Here is the answer to your question. Good question.
Can you help me plan a trip? Yes, I can help you plan a trip. A trip to Rome is a good plan. Tell me what you want to see and I will help. What do you want to see first? I want to see the old town and the river. I want to eat well. Can you tell me more about the city?
The city has many old buildings, and you can walk from one to the next. Walk in the morning, when it is not hot. Take water with you in summer. The buses are good, and the trains are fast. You can buy tickets for the bus at the station or in a shop.
What time does the market open? The market opens early in the morning and closes in the afternoon. Go early, because the food is fresh in the morning. What can I buy there? You can buy fruit, bread, cheese and flowers.
Is the city safe? Yes, the city is safe, but keep your bag close in busy places. Where should I stay? Stay near the old town, so you can walk to the river and the market. A small hotel near the old town is a good choice.
How long should I stay? Stay three or four days if you can. In one day you can see the old town. In two days you can see the old town and the river. In three days you can see the old town, the river and the market, and you can eat well every day.
Thanks for the help! You are welcome. Have a good trip, and enjoy the food, the weather and the city. Ask me if you have one more question. I will answer in English, or in French if you ask me to answer in French.
`;

// Word-like pieces, GPT-2 style: contractions, a space plus letters, up to three digits, a space
// plus symbols, and runs of whitespace.
export function pretok(text) {
  return text.match(/'(?:s|t|re|ve|m|ll|d)| ?\p{L}+| ?\p{N}{1,3}| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+/gu) || [];
}

// Learn merges from the corpus: count adjacent pairs over every piece (weighted by how often the
// piece occurs), merge the most frequent pair into a new token, repeat. Stops when no pair occurs
// twice, or at `max` merges.
export function train(corpus, max = 1200) {
  const enc = new TextEncoder();
  const counts = new Map();
  for (const piece of pretok(corpus)) counts.set(piece, (counts.get(piece) || 0) + 1);
  const words = [...counts].map(([piece, n]) => ({ ids: [...enc.encode(piece)], n }));
  const merges = [];
  for (let next = 256; merges.length < max; next++) {
    const pairs = new Map();
    for (const w of words) for (let i = 0; i < w.ids.length - 1; i++) {
      const key = w.ids[i] + "," + w.ids[i + 1];
      pairs.set(key, (pairs.get(key) || 0) + w.n);
    }
    let best = null, bestN = 1;
    for (const [key, n] of pairs) if (n > bestN) { best = key; bestN = n; }
    if (!best) break;
    const [a, b] = best.split(",").map(Number);
    merges.push([a, b]);
    for (const w of words) {
      const out = [];
      for (let i = 0; i < w.ids.length; i++) {
        if (i < w.ids.length - 1 && w.ids[i] === a && w.ids[i + 1] === b) { out.push(next); i++; } else out.push(w.ids[i]);
      }
      w.ids = out;
    }
  }
  return merges;
}

// The bytes each token stands for: 0..255 are single bytes, 256+ are merges.
export function vocabOf(merges) {
  const vocab = Array.from({ length: 256 }, (_, i) => [i]);
  for (const [a, b] of merges) vocab.push([...vocab[a], ...vocab[b]]);
  return vocab;
}

// Encode text into token ids. Self-contained, so the page inlines it with toString().
export function bpeEncode(text, merges) {
  const rank = bpeEncode.rank && bpeEncode.merges === merges ? bpeEncode.rank : new Map(merges.map(([a, b], i) => [a + "," + b, i]));
  bpeEncode.rank = rank; bpeEncode.merges = merges;
  const pieces = text.match(/'(?:s|t|re|ve|m|ll|d)| ?\p{L}+| ?\p{N}{1,3}| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s+/gu) || [];
  const enc = new TextEncoder();
  const out = [];
  for (const piece of pieces) {
    let ids = [...enc.encode(piece)];
    for (;;) {
      let best = -1, at = Infinity;
      for (let i = 0; i < ids.length - 1; i++) { const r = rank.get(ids[i] + "," + ids[i + 1]); if (r !== undefined && r < at) { at = r; best = i; } }
      if (best < 0) break;
      const a = ids[best], b = ids[best + 1], merged = [];
      for (let i = 0; i < ids.length; i++) {
        if (i < ids.length - 1 && ids[i] === a && ids[i + 1] === b) { merged.push(256 + at); i++; } else merged.push(ids[i]);
      }
      ids = merged;
    }
    out.push(...ids);
  }
  return out;
}

// How a token reads on a tile: a leading space as "·", a newline as "↵", and a byte that is only
// part of a character as <e1>.
export function tokLabel(bytes) {
  let text;
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(bytes)); }
  catch { return bytes.map((b) => "<" + b.toString(16).padStart(2, "0") + ">").join(""); }
  return text.replace(/ /g, "·").replace(/\n/g, "↵").replace(/\t/g, "→");
}
