// The AI learning path: path.json at the repo root lists the figures in order, each with one line
// on what it builds on. Figure pages on the path get a footer with the step, that line, and links
// to the previous and next steps; the home page shows the same order as its "path" collection.
//
// Build:  ${pathNav(slug)} at the end of the page's <main>. It returns "" for a figure off the path.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => JSON.parse(readFileSync(join(ROOT, f), "utf8"));

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const CSS = `
.lp{margin:40px 0 0;padding:18px 0 0;border-top:1px solid var(--border,var(--anatomy-faint));font:14px/1.5 ui-monospace,Menlo,monospace;color:var(--muted,var(--anatomy-muted))}
.lp p{margin:0 0 6px}
.lp-step{text-transform:uppercase;letter-spacing:.06em;font-size:12px}
.lp-why{color:var(--text,var(--anatomy-text));font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
.lp-links{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:14px 0 10px}
.lp a{color:var(--text,var(--anatomy-text));text-decoration:none}
.lp a:hover{text-decoration:underline;text-underline-offset:3px}
.lp-links a[rel="next"]{margin-left:auto;text-align:right}
.lp-all{font-size:12px}
`;

export function pathNav(slug) {
  const path = read("path.json"), figs = read("anatomies.json");
  const i = path.findIndex((p) => p.slug === slug);
  if (i < 0) return "";
  const title = (s) => (figs.find((f) => f.slug === s) || { title: s }).title;
  const link = (j, rel) => {
    if (j < 0 || j >= path.length) return "";
    const arrow = rel === "prev" ? "← " : "", tail = rel === "next" ? " →" : "";
    return `<a rel="${rel}" href="../${path[j].slug}/">${arrow}${rel === "prev" ? "back" : "next"}: ${esc(title(path[j].slug))}${tail}</a>`;
  };
  return `<style>${CSS}</style><nav class="lp" aria-label="Learning path">
<p class="lp-step">Learning path · step ${i + 1} of ${path.length}</p>
<p class="lp-why">${esc(path[i].why)}</p>
<div class="lp-links">${link(i - 1, "prev")}${link(i + 1, "next")}</div>
<a class="lp-all" href="../?c=path">See the whole path</a>
</nav>`;
}
