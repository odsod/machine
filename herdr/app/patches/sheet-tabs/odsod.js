// odsod: the tab bar's odsod behavior, kept out of the shipped files so the
// hunks in herdr/app/patches/sheet-tabs.patch stay small. herdr/patch-mods
// copies this file into odsod-sheet-tabs/ after the patch applies.

import config from "./panels.js";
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

// The panels of herdr/app/panels/panels.json, which herdr/patch-mods copies here.
// Each reader (`herdr-app-panel <reader>`) decides what to show and how loud it is.
// In memory only: shared() would write the text to disk. A bump of
// `odsod.<reader>.at` redraws the panels.
const MINUTE = 60 * 1000;
export const panelIds = ["changes", ...config.panels.map((p) => p.id)];
const readerOf = (panel) => panel.reader ?? panel.id;
const sources = new Map();
for (const panel of config.panels) {
  const reader = readerOf(panel);
  if (sources.has(reader)) continue;
  const name = `odsod.${reader}`;
  const store = (globalThis[Symbol.for(name)] ??= { data: null, error: null, at: 0, busy: false });
  store.busy = false; // a reload drops the read that ran, and its answer
  store.refresh = () => {
    if (store.busy || checking()) return;
    store.busy = true;
    exec(`${home()}/.local/bin/herdr-app-panel`, [reader], { timeout: 60000 })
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
  sources.set(reader, { store, every: panel.minutes * MINUTE });
}

export function pollLists(cx) {
  if (checking()) return;
  for (const { store } of sources.values()) store.refresh();
  // After an error, such as an expired login, it tries again soon.
  cx.timer.every(MINUTE, () => {
    if (!window()?.visible) return;
    for (const { store, every } of sources.values())
      if (Date.now() - store.at >= (store.error ? 2 * MINUTE : every) - MINUTE / 2) store.refresh();
  });
}

// The buttons before Changes: [{id, icon, tooltip, tone, parts: [{text, color}]}].
// A "?" marks numbers that are missing or old, so that they do not look calm. Most
// often a login expired, which waits for the owner.
export function listButtons(t) {
  return config.panels.map((panel) => {
    const { data, error } = sources.get(readerOf(panel)).store;
    const { bar: numbers = [], say } = data?.bars?.[panel.id] ?? data ?? {};
    const bar = error ? [...numbers, { text: "?", tone: "working" }] : numbers;
    const text = say ? `${panel.title}: ${say}` : panel.title;
    // The icon takes the worst tone of its numbers, so it also tells without them.
    const worst = ["blocked", "working"].find((tone) => bar.some((part) => part.tone === tone));
    return {
      id: panel.id,
      icon: `mods/odsod-sheet-tabs/panels/${panel.id}.svg`,
      tooltip: error ? `${text} (${data ? "old: " : ""}${error})` : text,
      tone: t[worst],
      parts: bar.map((part) => ({ text: part.text, color: t[part.tone] })),
    };
  });
}

// About how wide the buttons are with their numbers.
export const buttonsWidth = (t, changes) =>
  [...listButtons(t).map((b) => b.parts.map((part) => part.text)), [changes ?? ""]]
    .map((texts) => texts.reduce((sum, text) => sum + 6 + 7.5 * text.length, 32))
    .reduce((sum, width) => sum + width, 0);

// The lists share a width: they need more room than Changes.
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
