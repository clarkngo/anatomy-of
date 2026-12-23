// "Predict first": one question above each figure, answered before the reader touches it.
// predict.json at the repo root holds them, keyed by slug: { q, choices, answer (index), try, why }.
// Pick a choice and the card says what to try in the figure; "Show the answer" then marks it and
// explains why. A figure with no entry gets no card.
//
// Build:  ${predictCard(slug)} between the page header and the figure.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const CSS = `
.pq-wrap{max-width:650px;margin:0 auto;padding:0 16px}
.pc-page .pq-wrap{max-width:none;padding:0}
.pq{margin:18px 0 6px;padding:14px 16px;border:1px solid var(--border,var(--anatomy-faint));background:var(--surface,var(--anatomy-card));color:var(--text,var(--anatomy-text));font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
.pq p{margin:0 0 8px}
.pq-kicker{font:12px/1.4 ui-monospace,Menlo,monospace;text-transform:uppercase;letter-spacing:.06em;color:var(--muted,var(--anatomy-muted))}
.pq-q{font-weight:600}
.pq-choices{display:flex;flex-wrap:wrap;gap:8px;margin:4px 0 10px}
.pq button{font:13px/1.3 ui-monospace,Menlo,monospace;color:inherit;background:transparent;border:1px solid var(--border,var(--anatomy-faint));padding:6px 10px;cursor:pointer;text-align:left}
.pq button:hover:not(:disabled){border-color:var(--text,var(--anatomy-text))}
.pq button[aria-pressed="true"]{border-color:var(--text,var(--anatomy-text));font-weight:700}
.pq button:disabled{cursor:default}
.pq button[data-right]{border-color:var(--text,var(--anatomy-text));border-width:2px}
.pq button[data-right]::before{content:"✓ "}
.pq button[data-wrong]{opacity:.6;text-decoration:line-through}
.pq-try,.pq-ans{color:var(--muted,var(--anatomy-muted))}
.pq-ans b{color:var(--text,var(--anatomy-text))}
.pq [hidden]{display:none!important}
`;

const JS = `
document.querySelectorAll(".pq").forEach(function (card) {
  var right = Number(card.getAttribute("data-answer")), pick = -1;
  var choices = card.querySelectorAll("[data-choice]"), tryLine = card.querySelector(".pq-try"),
      reveal = card.querySelector(".pq-reveal"), ans = card.querySelector(".pq-ans"), mine = card.querySelector(".pq-mine");
  choices.forEach(function (b) {
    b.addEventListener("click", function () {
      pick = Number(b.getAttribute("data-choice"));
      choices.forEach(function (c) { c.setAttribute("aria-pressed", String(c === b)); });
      mine.textContent = b.textContent;
      tryLine.hidden = false; reveal.hidden = false;
    });
  });
  reveal.addEventListener("click", function () {
    choices.forEach(function (c, i) {
      c.disabled = true;
      if (i === right) c.setAttribute("data-right", ""); else if (i === pick) c.setAttribute("data-wrong", "");
    });
    ans.querySelector("b").textContent = pick === right ? "You were right." : "Not quite.";
    ans.hidden = false; reveal.hidden = true;
  });
});
`;

export function predictCard(slug) {
  let all;
  try { all = JSON.parse(readFileSync(join(ROOT, "predict.json"), "utf8")); } catch { return ""; }
  const p = all[slug];
  if (!p) return "";
  const id = "pq-" + slug;
  return `<style>${CSS}</style><div class="pq-wrap"><section class="pq" data-answer="${p.answer}" aria-labelledby="${id}">
<p class="pq-kicker">Predict first</p>
<p class="pq-q" id="${id}">${esc(p.q)}</p>
<div class="pq-choices" role="group" aria-label="Your prediction">${p.choices.map((c, i) => `<button type="button" data-choice="${i}" aria-pressed="false">${esc(c)}</button>`).join("")}</div>
<p class="pq-try" hidden aria-live="polite">Your guess: <span class="pq-mine"></span>. Now try it: ${esc(p.try)}</p>
<button type="button" class="pq-reveal" hidden>Show the answer</button>
<p class="pq-ans" hidden aria-live="polite"><b></b> ${esc(p.why)}</p>
</section></div><script>${JS}</script>`;
}
