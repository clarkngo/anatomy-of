// The learning paths: path.json at the repo root holds one path per course, each a list of figures
// in teaching order with the course module and one line on what the step builds on. A figure can
// sit on several paths. Its page gets a footer block for each, with the step, that line, and links
// to the previous and next steps; the home page shows each path as its own collection.
// Links along a path carry ?path=<id>, and the page then shows only that path's block.
//
// Build:  ${pathNav(slug)} at the end of the page's <main>. It returns "" for a figure on no path.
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
.lp+.lp{margin-top:24px}
.lp[hidden]{display:none}
`;

export function pathNav(slug) {
  const paths = read("path.json"), figs = read("anatomies.json");
  const title = (s) => (figs.find((f) => f.slug === s) || { title: s }).title;
  const blocks = paths.map((path) => {
    const steps = path.steps, i = steps.findIndex((p) => p.slug === slug);
    if (i < 0) return "";
    const link = (j, rel) => {
      if (j < 0 || j >= steps.length) return "";
      const arrow = rel === "prev" ? "← " : "", tail = rel === "next" ? " →" : "";
      return `<a rel="${rel}" href="../${steps[j].slug}/?path=${path.id}">${arrow}${rel === "prev" ? "back" : "next"}: ${esc(title(steps[j].slug))}${tail}</a>`;
    };
    return `<nav class="lp" data-path="${path.id}" aria-label="${esc(path.title)} learning path">
<p class="lp-step">${esc(path.title)} · Module ${steps[i].module} · step ${i + 1} of ${steps.length}</p>
<p class="lp-why">${esc(steps[i].why)}</p>
<div class="lp-links">${link(i - 1, "prev")}${link(i + 1, "next")}</div>
<a class="lp-all" href="../?c=${path.id}">See the whole ${esc(path.title.split(":")[0])} path</a>
</nav>`;
  }).filter(Boolean);
  if (!blocks.length) return "";
  // arriving along one path (?path=ai420) shows only that path's block
  const only = blocks.length > 1
    ? `<script>(function(){var p=new URLSearchParams(location.search).get("path"),n=document.querySelectorAll(".lp[data-path]");if(p&&[].some.call(n,function(e){return e.dataset.path===p}))n.forEach(function(e){if(e.dataset.path!==p)e.hidden=true})})()</script>`
    : "";
  return `<style>${CSS}</style>${blocks.join("\n")}${only}`;
}
