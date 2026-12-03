// Readable labels for the figures: real HTML text laid over the drawing, upright and at a fixed
// size, joined to the part it names by a thin leader. The drawing's engraved text stays as texture;
// anything a reader must read goes here instead.
//
// Build:   put calloutLayer(W, H) inside .iso-stage, right after the figure's <svg>, and add CALLOUT_CSS.
// Page:    inline CALLOUT_JS, then  const co = Callouts(stage, W, H);
//          each frame: co.begin(); co.put("id", { at: [x, y], dx, dy, text, side, minor, strong }); co.end();
//          `at` is a point in the figure's SVG units (iso(p, P)); dx, dy offset the label from it, in the
//          same units. side "right" puts the label's left edge at the end of the leader, "left" its right
//          edge. Labels on the same side are pushed apart so they never overlap, and a label that would run
//          off the figure flips to the other side. `minor` labels are hidden on narrow screens.

export const calloutLayer = (W, H) =>
  `<div class="iso-callouts" aria-hidden="true"><svg class="iso-leaders" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"></svg></div>`;

export const CALLOUT_CSS = `
.iso-stage{position:relative}
.iso-callouts{position:absolute;inset:0;pointer-events:none;z-index:1}
.iso-leaders{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.iso-leaders line{stroke:var(--anatomy-mid);stroke-width:1;vector-effect:non-scaling-stroke}
.iso-leaders circle{fill:var(--anatomy-strong,var(--anatomy-hi))}
.iso-callout{position:absolute;left:0;top:0;font:500 12px/1.3 var(--anatomy-mono,ui-monospace,Menlo,monospace);color:var(--text,var(--anatomy-strong));background:color-mix(in srgb,var(--anatomy-card) 92%,transparent);border:1px solid var(--anatomy-faint);padding:2px 6px;white-space:nowrap;border-radius:2px;transition:opacity .25s}
.iso-callout[data-strong]{font-weight:700;border-color:var(--anatomy-mid)}
.iso-callout[hidden]{display:none}
@media (max-width:560px){.iso-callout{font-size:10.5px;padding:1px 4px;max-width:58%;overflow:hidden;text-overflow:ellipsis}.iso-callout[data-minor]{display:none}}
`;

export const CALLOUT_JS = `
function Callouts(stage, W, H) {
  const layer = stage.querySelector(".iso-callouts"), lead = layer.querySelector("svg"), NS = "http://www.w3.org/2000/svg";
  const items = new Map();
  let seen = new Set();
  function get(id) {
    let it = items.get(id);
    if (!it) {
      const el = document.createElement("span"); el.className = "iso-callout"; layer.appendChild(el);
      const ln = document.createElementNS(NS, "line"), dot = document.createElementNS(NS, "circle");
      dot.setAttribute("r", "1.4"); lead.append(ln, dot);
      it = { el, ln, dot, key: "" }; items.set(id, it);
    }
    return it;
  }
  const narrow = () => layer.clientWidth < 520;
  return {
    begin() { seen = new Set(); },
    put(id, o) { seen.add(id); const it = get(id); it.o = o; },
    end() {
      const s = layer.clientWidth / W || 1, wide = layer.clientWidth;
      const live = [];
      for (const [id, it] of items) {
        const on = seen.has(id) && !(it.o.minor && narrow());
        it.el.hidden = !on; it.ln.style.display = it.dot.style.display = on ? "" : "none";
        if (!on) continue;
        const o = it.o;
        if (it.el.textContent !== o.text) it.el.textContent = o.text;
        o.strong ? it.el.setAttribute("data-strong", "") : it.el.removeAttribute("data-strong");
        o.minor ? it.el.setAttribute("data-minor", "") : it.el.removeAttribute("data-minor");
        let side = o.side || "right", x = (o.at[0] + (o.dx || 0)) * s, y = (o.at[1] + (o.dy || 0)) * s;
        const w = it.el.offsetWidth, h = it.el.offsetHeight;
        if (side === "right" && x + w > wide - 2) { side = "left"; x = (o.at[0] - Math.abs(o.dx || 0)) * s; }
        else if (side === "left" && x - w < 2) { side = "right"; x = (o.at[0] + Math.abs(o.dx || 0)) * s; }
        live.push({ it, side, x, y, w, h });
      }
      // push labels on the same side apart, top to bottom
      for (const side of ["left", "right"]) {
        const col = live.filter((l) => l.side === side).sort((a, b) => a.y - b.y);
        for (let i = 1; i < col.length; i++) {
          const a = col[i - 1], b = col[i];
          const overlapX = side === "right" ? Math.abs(a.x - b.x) < Math.max(a.w, b.w) : Math.abs(a.x - b.x) < Math.max(a.w, b.w);
          const gap = (a.h + b.h) / 2 + 3;
          if (overlapX && b.y - a.y < gap) b.y = a.y + gap;
        }
      }
      for (const { it, side, x, y, w } of live) {
        const left = Math.max(2, Math.min(wide - w - 2, side === "right" ? x : x - w));
        const t = "translate(" + Math.round(left) + "px," + Math.round(y) + "px) translateY(-50%)";
        if (it.el._t !== t) { it.el._t = t; it.el.style.transform = t; }
        const ax = it.o.at[0], ay = it.o.at[1], ex = (side === "right" ? left : left + w) / s, ey = y / s;
        it.ln.setAttribute("x1", ax.toFixed(1)); it.ln.setAttribute("y1", ay.toFixed(1));
        it.ln.setAttribute("x2", ex.toFixed(1)); it.ln.setAttribute("y2", ey.toFixed(1));
        it.dot.setAttribute("cx", ax.toFixed(1)); it.dot.setAttribute("cy", ay.toFixed(1));
      }
    },
  };
}
`;
