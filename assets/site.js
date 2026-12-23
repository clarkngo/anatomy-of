// Renders the home-page plates from anatomies.json, plus the learning path from path.json.
(async function () {
  const grid = document.getElementById("grid");
  const filters = document.getElementById("filters");
  const count = document.getElementById("count");
  if (!grid) return;

  let entries = [];
  try {
    const res = await fetch("anatomies.json", { cache: "no-cache" });
    entries = await res.json();
  } catch (err) {
    grid.innerHTML = '<p class="empty">Could not load anatomies.json.</p>';
    return;
  }

  // the learning path: figures in teaching order, each with what it builds on
  let path = [];
  try {
    const res = await fetch("path.json", { cache: "no-cache" });
    path = (await res.json()).filter((p) => entries.some((e) => e.slug === p.slug));
  } catch (err) { path = []; }

  const kinds = ["all", ...(path.length ? ["path"] : []), ...new Set(entries.map((e) => e.kind))];
  // the chosen collection lives in the URL (?c=systems, ?c=path), so a link to it can be shared
  const urlName = (kind) => (kind === "all" || kind === "path" ? kind : kind + "s");
  const label = (kind) => (kind === "path" ? "learning path" : urlName(kind));
  const fromUrl = () => {
    const c = (new URLSearchParams(location.search).get("c") || "").toLowerCase();
    return kinds.find((k) => k !== "all" && (urlName(k) === c || k === c)) || "all";
  };
  let active = fromUrl();
  function choose(kind) {
    active = kind;
    const url = new URL(location.href);
    if (kind === "all") url.searchParams.delete("c"); else url.searchParams.set("c", urlName(kind));
    if (url.href !== location.href) history.pushState(null, "", url);
    renderFilters(); renderGrid();
  }
  window.addEventListener("popstate", () => { active = fromUrl(); renderFilters(); renderGrid(); });
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

  function renderFilters() {
    filters.innerHTML = "";
    if (kinds.length < 3) return; // one kind: nothing to filter
    for (const kind of kinds) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label(kind);
      b.setAttribute("aria-pressed", String(kind === active));
      b.onclick = () => choose(kind);
      filters.appendChild(b);
    }
  }

  function renderGrid() {
    const onPath = active === "path";
    const shown = onPath
      ? path.map((p) => entries.find((e) => e.slug === p.slug))
      : entries.filter((e) => active === "all" || e.kind === active);
    count.textContent = onPath ? plural(shown.length, "step") + ", in order: each builds on the one before" : plural(shown.length, "figure") + ", all live";
    if (!shown.length) {
      grid.innerHTML = '<p class="empty">Nothing dissected here yet.</p>';
      return;
    }
    grid.innerHTML = "";
    shown.forEach((e, i) => {
      const a = document.createElement("a");
      a.className = "plate";
      a.href = e.slug + "/";
      a.innerHTML = `
        <span class="corner tl"></span>
        <span class="corner tr"></span>
        <img alt="" loading="lazy">
        <div class="cap"><strong></strong><span></span></div>`;
      a.querySelector(".tl").textContent = onPath ? "Step " + (i + 1) + " of " + shown.length : "Fig " + (entries.indexOf(e) + 1);
      a.querySelector(".tr").textContent = e.kind + (e.parts ? " · " + e.parts + " parts" : "");
      const img = a.querySelector("img");
      if (e.thumb) img.src = e.thumb; else img.remove();
      a.querySelector("strong").textContent = "Anatomy of " + e.title;
      a.querySelector(".cap span").textContent = onPath ? path[i].why : e.summary;
      a.setAttribute("aria-label", "Anatomy of " + e.title + ". " + e.summary);
      grid.appendChild(a);
    });
  }

  renderFilters();
  renderGrid();
  // a shared link to a collection opens at the grid
  if (active !== "all") document.getElementById("all").scrollIntoView();
})();
