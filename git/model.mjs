// A toy git repository, scripted command by command. The figure's cars, signs, crates, status
// board and terminal all come from scenario(style, conflict), computed at build time for each of
// the six combinations and shipped to the page as JSON.
//
// Honest, but small: three files, about ten commits, one remote. Hashes are fake: the first seven
// hex digits of a SHA-1 over the toy commit's message, author, file versions and its parents'
// hashes. Like a real hash, a commit with a different parent gets a different one; unlike git, the
// input is not git's object format, so these never match a real repository.
import { createHash } from "node:crypto";

export const FILES = ["README.md", "app.py", "search.py"];
export const LETTER = { "README.md": "R", "app.py": "A", "search.py": "S" };
export const STYLES = ["ff", "merge", "squash"];

// where each commit's car stands in both yards: a column and a line
export const PLACE = {
  A: [0, "main"], B: [1, "main"], C: [2, "main"], D: [3, "side"], H: [3, "main"],
  M: [4, "main"], Q: [4, "main"], S: [5, "main"], P1: [2, "pr"], P2: [3, "pr"],
};

const fake = (text) => createHash("sha1").update(text).digest("hex").slice(0, 7);

export function scenario(style, conflict) {
  const commits = {};
  const make = (id, msg, parents, tree, author = "you") => {
    const hash = fake(JSON.stringify([msg, author, tree, parents.map((p) => commits[p].hash)]));
    const before = parents[0] ? commits[parents[0]].tree : {};
    const changed = FILES.filter((f) => tree[f] !== before[f]);
    commits[id] = { id, msg, parents, tree, hash, author, changed };
    return id;
  };
  make("A", "Initial commit", [], { "README.md": "v1" });
  make("B", "Add login", ["A"], { "README.md": "v1", "app.py": "v1" });
  make("P1", "Fix typo", ["B"], { "README.md": "v2", "app.py": "v1" }, "sam");
  make("P2", "Reword intro", ["P1"], { "README.md": "v3", "app.py": "v1" }, "sam");

  const st = {
    local: ["A", "B"], origin: ["A", "B", "P1", "P2"], dim: [],
    refs: { main: "B", search: null }, head: { branch: "main", at: null },
    track: "B", oref: { main: "B", typo: "P2" },
    work: { ...commits.B.tree }, index: { ...commits.B.tree }, conflict: false,
  };
  const headId = () => (st.head.branch ? st.refs[st.head.branch] : st.head.at);
  const reach = (id) => { const seen = new Set(), todo = [id]; while (todo.length) { const c = todo.pop(); if (!c || seen.has(c)) continue; seen.add(c); todo.push(...commits[c].parents); } return seen; };
  const h = (id) => commits[id].hash;
  const steps = [];
  const snap = (id, cmd, lever, say, out, extra = {}) => {
    const head = headId(), tree = commits[head].tree;
    const crates = FILES.map((f) => {
      const w = st.work[f], i = st.index[f], t = tree[f];
      const unmerged = st.conflict && f === "app.py";
      return {
        work: w === undefined ? null : { v: w, mark: unmerged ? "U" : i === undefined ? "?" : w !== i ? "M" : "" },
        index: i === undefined ? null : { v: i, mark: unmerged ? "U" : t === undefined ? "A" : i !== t ? "M" : "" },
      };
    });
    const staged = crates.filter((c) => c.index && c.index.mark && c.index.mark !== "U").length;
    const modified = crates.filter((c) => c.work && c.work.mark === "M").length;
    let line2;
    if (!st.head.branch) line2 = "not on any branch";
    else if (st.head.branch !== "main") line2 = "no upstream yet";
    else {
      const mine = reach(st.refs.main), theirs = reach(st.track);
      const ahead = [...mine].filter((c) => !theirs.has(c)).length, behind = [...theirs].filter((c) => !mine.has(c)).length;
      line2 = ahead || behind ? `ahead ${ahead} · behind ${behind}` : "up to date · origin/main";
    }
    const line3 = st.conflict ? "conflict: app.py" : [staged && `${staged} staged`, modified && `${modified} modified`].filter(Boolean).join(" · ") || "clean";
    steps.push({
      id, cmd, lever, say, out,
      local: [...st.local], origin: [...st.origin], dim: [...st.dim],
      refs: { ...st.refs }, head: { branch: st.head.branch, at: head }, track: st.track, oref: { ...st.oref },
      crates, conflict: st.conflict,
      status: [st.head.branch ? `On branch ${st.head.branch}` : `HEAD detached at ${h(head)}`, line2, line3],
      up: [], down: [], made: [], add: [],
      ...extra,
    });
  };
  const commitOn = (id, msg, parents, author) => {
    make(id, msg, parents, { ...st.index }, author);
    st.local.push(id);
    if (st.head.branch) st.refs[st.head.branch] = id;
    return id;
  };

  snap("start", "git status", null, "clean: main and origin/main point at the same car",
    ["On branch main", "Your branch is up to date with 'origin/main'.", "nothing to commit, working tree clean"]);

  st.work["app.py"] = "v2";
  snap("edit", "edit app.py", null, "app.py changed in the working directory only",
    ["# in your editor, not git: app.py v1 → v2", "git status: modified: app.py (not staged)"]);

  st.index["app.py"] = "v2";
  snap("add", "git add app.py", "add", "git add copies app.py v2 into the staging area",
    ["(no output: the staging area now holds app.py v2)", "git status: Changes to be committed: app.py"], { add: ["app.py"] });

  commitOn("C", "Fix login", ["B"]);
  snap("commit", `git commit -m "Fix login"`, "commit", `new car ${h("C")}: a snapshot coupled to its parent ${h("B")}`,
    [`[main ${h("C")}] Fix login`, " 1 file changed, 1 insertion(+), 1 deletion(-)"], { made: ["C"] });

  st.refs.search = "C";
  snap("branch", "git branch search", "switch", "a new label on the same car: no car is made",
    [`(no output: a label named search now points at ${h("C")})`]);

  st.head.branch = "search";
  snap("switch", "git switch search", "switch", "HEAD moves to the search label; the files don't change",
    ["Switched to branch 'search'"]);

  st.work["app.py"] = "v3"; st.work["search.py"] = "v1";
  st.index["app.py"] = "v3"; st.index["search.py"] = "v1";
  commitOn("D", "Add search", ["C"]);
  snap("commitB", `git add . && git commit -m "Add search"`, "commit", `search moves to ${h("D")}; main stays where it was`,
    [`[search ${h("D")}] Add search`, " 2 files changed, 9 insertions(+), 1 deletion(-)", " create mode 100644 search.py"], { made: ["D"], add: ["app.py", "search.py"] });

  st.head.branch = "main";
  st.work = { ...commits.C.tree }; st.index = { ...commits.C.tree };
  snap("back", "git switch main", "switch", "back on main: the working directory matches its car again",
    ["Switched to branch 'main'", "Your branch is ahead of 'origin/main' by 1 commit."]);

  if (conflict) {
    st.work["app.py"] = "v2.1"; st.index["app.py"] = "v2.1";
    commitOn("H", "Hotfix login", ["C"]);
    snap("hotfix", `edit app.py; git commit -am "Hotfix login"`, "commit", "main moves on too: both lines changed line 12 of app.py",
      [`[main ${h("H")}] Hotfix login`, " 1 file changed, 1 insertion(+), 1 deletion(-)"], { made: ["H"] });
  }

  const flag = style === "ff" ? "" : style === "merge" ? " --no-ff" : " --squash";
  const tip = st.refs.main;
  const merged = conflict ? { "README.md": "v1", "app.py": "v4", "search.py": "v1" } : { ...commits.D.tree };
  if (conflict) {
    st.conflict = true;
    st.work = { ...merged, "app.py": "<<<>>>" };
    st.index = { ...merged, "app.py": "1·2·3" };
    snap("merge", `git merge${flag} search`, "merge", style === "ff" ? "can't fast-forward: main moved; and line 12 clashes" : "CONFLICT: both sides changed line 12 of app.py",
      ["Auto-merging app.py", "CONFLICT (content): Merge conflict in app.py", ...(style === "squash" ? ["Squash commit -- not updating HEAD"] : []), "Automatic merge failed; fix conflicts and then commit the result."]);
    st.conflict = false;
    st.work = { ...merged }; st.index = { ...merged };
    if (style === "squash") {
      commitOn("Q", "Add search", [tip]);
      snap("resolve", `edit app.py; git add app.py; git commit -m "Add search"`, "commit", `one new car ${h("Q")} with ONE parent: search's history stays behind`,
        [`[main ${h("Q")}] Add search`, " 2 files changed, 10 insertions(+), 2 deletions(-)"], { made: ["Q"] });
    } else {
      commitOn("M", "Merge branch 'search'", [tip, "D"]);
      snap("resolve", "edit app.py; git add app.py; git commit --no-edit", "commit", `merge car ${h("M")} has TWO parents: ${h(tip)} and ${h("D")}`,
        [`[main ${h("M")}] Merge branch 'search'`], { made: ["M"] });
    }
  } else if (style === "ff") {
    st.refs.main = "D"; st.work = { ...merged }; st.index = { ...merged };
    snap("merge", "git merge search", "merge", "fast-forward: the main label slides to search's car; no new car",
      [`Updating ${h("C")}..${h("D")}`, "Fast-forward", " app.py    | 2 +-", " search.py | 8 ++++++++"]);
  } else if (style === "merge") {
    st.work = { ...merged }; st.index = { ...merged };
    commitOn("M", "Merge branch 'search'", [tip, "D"]);
    snap("merge", "git merge --no-ff search", "merge", `merge car ${h("M")} has TWO parents, though a fast-forward was possible`,
      ["Merge made by the 'ort' strategy.", " app.py    | 2 +-", " search.py | 8 ++++++++"], { made: ["M"] });
  } else {
    st.work = { ...merged }; st.index = { ...merged };
    commitOn("Q", "Add search", [tip]);
    snap("merge", `git merge --squash search && git commit -m "Add search"`, "merge", `one new car ${h("Q")} with ONE parent: search's history stays behind`,
      ["Squash commit -- not updating HEAD", `[main ${h("Q")}] Add search`, " 2 files changed, 9 insertions(+), 1 deletion(-)"], { made: ["Q"] });
  }

  // push: every car main can reach that origin doesn't have yet, copied over, oldest first
  const sent = [...reach(st.refs.main)].filter((c) => !st.origin.includes(c)).sort((a, b) => PLACE[a][0] - PLACE[b][0]);
  const was = st.oref.main;
  st.origin.push(...sent); st.oref.main = st.refs.main; st.track = st.refs.main;
  snap("push", "git push", "push", `${sent.length} car${sent.length === 1 ? "" : "s"} copied to origin; origin/main follows`,
    ["To github.com:example/shop.git", `   ${h(was)}..${h(st.refs.main)}  main -> main`], { up: sent });

  // a teammate's pull request, squashed on GitHub into one new car on origin's main
  make("S", "Fix typos (#12)", [st.oref.main], { ...commits[st.oref.main].tree, "README.md": "v3" }, "sam");
  st.origin.push("S"); st.oref.main = "S"; st.oref.typo = null; st.dim = ["P1", "P2"];
  snap("pr", "GitHub: Squash and merge #12", null, `on origin: #12's two cars squashed into ${h("S")}; nothing local changed`,
    ["Sam's pull request #12 “Fix typos” had 2 commits.", `Squash and merge made ONE new commit ${h("S")} on main.`, "Branch typo deleted. (Your machine doesn't know yet.)"]);

  const mine = st.refs.main;
  st.local.push("S"); st.track = "S";
  snap("fetch", "git fetch", "fetch", "behind origin/main by 1: the car is here, main hasn't moved to it",
    ["From github.com:example/shop", `   ${h(mine)}..${h("S")}  main -> origin/main`, " - [deleted]  origin/typo"], { down: ["S"] });

  st.refs.main = "S"; st.work = { ...commits.S.tree }; st.index = { ...commits.S.tree };
  snap("pull", "git pull", "fetch", "pull = fetch + merge: main fast-forwards to origin/main",
    [`Updating ${h(mine)}..${h("S")}`, "Fast-forward", " README.md | 4 ++--"]);

  st.head = { branch: null, at: "B" }; st.work = { ...commits.B.tree }; st.index = { ...commits.B.tree };
  snap("detach", `git switch --detach ${h("B")}`, "switch", "detached HEAD: you're on a car, not on a label",
    [`HEAD is now at ${h("B")} Add login`, "You are in 'detached HEAD' state. Commits made here", "belong to no branch; git switch -c <name> keeps them."]);

  const parents = Object.fromEntries(Object.values(commits).map((c) => [c.id, c.parents]));
  const info = Object.fromEntries(Object.values(commits).map((c) => [c.id, { hash: c.hash, msg: c.msg, author: c.author, files: FILES.filter((f) => c.tree[f]), changed: c.changed }]));
  return { steps, parents, info };
}

export const ALL = Object.fromEntries(STYLES.flatMap((s) => [false, true].map((c) => [`${s}${c ? "+c" : ""}`, scenario(s, c)])));
