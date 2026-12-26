// odsod: the tab bar's odsod behavior, kept out of the shipped files so the
// hunks in herdr/app/patches/sheet-tabs.patch stay small. herdr/patch-mods
// copies this file into odsod-sheet-tabs/ after the patch applies.

import { checking, exec, focused, home, panes, setShared, spaces, window } from "herdr";

const EVERY = 5000;

// Lines added and removed in the working copy, against its parent. In a jj repo
// git's HEAD is the parent of @, so this is the diff of @. It asks git, not jj:
// jj would take a snapshot, and race with the agent that works there. Files that
// neither has seen yet count as added.
const LINES = `cd "$(git rev-parse --show-toplevel)" || exit 1
git --no-optional-locks -c core.fsmonitor=false diff HEAD --numstat --histogram --no-renames --no-ext-diff | awk '{ a += $1; d += $2 } END { print a + 0, d + 0 }'
git --no-optional-locks -c core.fsmonitor=false ls-files -z --others --exclude-standard | xargs -0 -r grep -Ich '' -- | awk '{ n += $1 } END { print n + 0 }'`;

// The folder and machine of the focused pane, as the Changes panel finds them.
function place() {
  const space = spaces().find((s) => s.active);
  const f = focused();
  const pane = f?.pane ? panes().find((p) => p.pane === f.pane) : null;
  const inBlock = f?.pane === null;
  const on = inBlock
    ? f.terminal?.includes("/")
      ? f.terminal.split("/")[0]
      : null
    : (space?.machine ?? null);
  return { cwd: pane?.cwd || f?.cwd || space?.folder, on };
}

const short = (n) => (n < 1000 ? `${n}` : `${(n / 1000).toFixed(n < 10000 ? 1 : 0)}k`);

// Counts lines for the Changes button. `label` is null with nothing to show.
export class Lines {
  constructor(cx) {
    this.key = null;
    this.count = null;
    this.busy = false;
    if (checking()) return;
    cx.timer.every(EVERY, (cx) => {
      if (window()?.visible) this.refresh(cx);
    });
  }

  // Call on render: a new folder counts at once.
  follow(cx) {
    if (!checking() && JSON.stringify(place()) !== this.key) this.refresh(cx);
  }

  refresh(cx) {
    const at = place();
    const key = JSON.stringify(at);
    if (key !== this.key) {
      this.key = key;
      this.count = null;
      this.busy = false;
    }
    if (this.busy || !at.cwd) return;
    this.busy = true;
    cx.spawn(async (cx) => {
      let count = null;
      try {
        const r = await exec("sh", ["-c", LINES], { cwd: at.cwd, on: at.on, timeout: 20000 });
        const [added, removed, fresh] = r.stdout.trim().split(/\s+/).map(Number);
        if (r.code === 0) count = { added: added + fresh, removed };
      } catch {} // no such folder, or the machine is away: no count
      if (this.key !== key) return;
      this.busy = false;
      if (JSON.stringify(count) === JSON.stringify(this.count)) return;
      this.count = count;
      cx.notify();
    });
  }

  get label() {
    const { added = 0, removed = 0 } = this.count ?? {};
    return added || removed ? `+${short(added)} −${short(removed)}` : null;
  }
}

// Lists for the counters here and the panels: pull requests (mods/prs) and
// Linear (mods/linear). In memory only: shared() would write their text to
// disk. A bump of `<name>.at` redraws the panels.
const POLL_EVERY = 2 * 60 * 1000;
function source(name, command) {
  const store = (globalThis[Symbol.for(name)] ??= { data: null, error: null, at: 0, busy: false });
  store.refresh = () => {
    if (store.busy || checking()) return;
    store.busy = true;
    exec(`${home()}/.local/bin/${command}`, [], { timeout: 60000 })
      .then((r) => {
        if (r.code !== 0) throw new Error(r.stderr.trim() || `exit ${r.code}`);
        store.data = JSON.parse(r.stdout);
        store.error = null;
      })
      .catch((e) => {
        store.error = String(e.message ?? e); // the last list stays, marked as old
      })
      .then(() => {
        store.busy = false;
        store.at = Date.now();
        setShared(`${name}.at`, store.at);
      });
  };
  return store;
}
const store = source("odsod.prs", "herdr-app-prs");
const linear = source("odsod.linear", "herdr-app-linear");

export function pollLists(cx) {
  if (checking()) return;
  const refresh = () => [store, linear].forEach((s) => s.refresh());
  refresh();
  cx.timer.every(POLL_EVERY, () => {
    if (window()?.visible) refresh();
  });
}

const count = (list, state) => list.filter((pr) => pr.state === state).length;

// The buttons before Changes: [{id, icon, tooltip, parts: [{text, color}]}].
// Gray, but for what needs the owner. Zeros are left out.
export function listButtons(t) {
  const failed = store.error ? ` (old: ${store.error})` : "";
  const button = (id, name, say) => ({
    id,
    icon: `mods/prs/${id}.svg`,
    tooltip: store.data ? `${say}${failed}` : `${name}${failed}`,
    parts: [],
  });
  const { mine = [], reviews = [] } = store.data ?? {};

  const n = Object.fromEntries(
    ["blocked", "building", "green", "draft"].map((s) => [s, count(mine, s)]),
  );
  const ready = mine.filter((pr) => pr.ready).length;
  const own = button(
    "mine",
    "My pull requests",
    `My pull requests: ${n.blocked} need you, ${n.building} building, ${n.green} green` +
      ` (${ready} ready to merge), ${n.draft} drafts`,
  );
  if (mine.length) {
    own.parts.push({ text: `${mine.length}` });
    if (n.blocked) own.parts.push({ text: `✗${n.blocked}`, color: t.blocked });
    if (n.building) own.parts.push({ text: `◌${n.building}` });
    if (n.green) own.parts.push({ text: `✓${n.green}`, color: ready ? t.idle : undefined });
  }

  const waiting = count(reviews, "waiting");
  const others = button(
    "reviews",
    "Reviews",
    `Reviews: ${waiting} wait for you, ${reviews.length} open in total`,
  );
  if (reviews.length) {
    others.parts.push({ text: `${waiting}`, color: waiting ? t.working : undefined });
    others.parts.push({ text: `/ ${reviews.length}` });
  }
  return [own, others, linearButton()];
}

function linearButton() {
  const { initiatives = [], projects = [], issues = [] } = linear.data ?? {};
  const say = linear.data
    ? `Linear: ${initiatives.length} active initiatives, ${projects.length} projects, ${issues.length} issues`
    : "Linear";
  return {
    id: "linear",
    icon: "mods/linear/linear.svg",
    tooltip: linear.error ? `${say} (${linear.data ? "old: " : ""}${linear.error})` : say,
    parts: issues.length ? [{ text: `${issues.length}` }] : [],
  };
}

// The PR and Linear panels share a width: they need more room than Changes.
const kind = (id) => (id === "changes" ? id : "lists");
const widths = () => {
  try {
    return JSON.parse(localStorage.getItem("panel.widths") ?? "{}") ?? {};
  } catch {
    return {};
  }
};

export function keepWidth(id, px) {
  if (id && px && !checking())
    localStorage.setItem("panel.widths", JSON.stringify({ ...widths(), [kind(id)]: px }));
}

export const panelWidth = (id, row) =>
  widths()[kind(id)] ??
  (kind(id) === "lists" ? Math.round(Math.max(560, Math.min(1100, row / 2))) : 368);
