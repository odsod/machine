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

// Lists for the counters here and the panels: pull requests (mods/prs), Linear
// and delivery (mods/lists). In memory only: shared() would write their text to
// disk. A bump of `<name>.at` redraws the panels.
const MINUTE = 60 * 1000;
const sources = [];
function source(name, command, every) {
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
  sources.push({ store, every });
  return store;
}
const store = source("odsod.prs", "herdr-app-prs", 2 * MINUTE);
const linear = source("odsod.linear", "herdr-app-linear", 2 * MINUTE);
// One GitHub request for each workflow, so less often.
const delivery = source("odsod.delivery", "herdr-app-delivery", 5 * MINUTE);
const alerts = source("odsod.alerts", "herdr-app-alerts", 2 * MINUTE);
const errors = source("odsod.errors", "herdr-app-errors", 5 * MINUTE);
const posthog = source("odsod.posthog", "herdr-app-posthog", 5 * MINUTE);
// The billing export changes a few times a day.
const cost = source("odsod.cost", "herdr-app-cost", 60 * MINUTE);

export function pollLists(cx) {
  if (checking()) return;
  for (const { store } of sources) store.refresh();
  // After an error, such as an expired login, it tries again soon.
  cx.timer.every(MINUTE, () => {
    if (!window()?.visible) return;
    for (const { store, every } of sources)
      if (Date.now() - store.at >= (store.error ? 2 * MINUTE : every) - MINUTE / 2) store.refresh();
  });
}

const count = (list, state) => list.filter((pr) => pr.state === state).length;

// The buttons before Changes: [{id, icon, tooltip, tone, parts: [{text, color}]}].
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
  const buttons = [
    own,
    others,
    deliveryButton(t),
    alertsButton(t),
    errorsButton(t),
    posthogButton(t),
    costButton(t),
    linearButton(),
    needsButton(),
  ];
  // The icon takes the worst color of its numbers, so it also tells without them.
  const worst = (parts) => [t.blocked, t.working].find((c) => parts.some((p) => p.color === c));
  return buttons.map((b) => ({ ...b, tone: worst(b.parts) }));
}

// A button of mods/lists. `say` tells the numbers, once there is data. A "?"
// marks numbers that are missing or old, so that they do not look calm.
const listButton = (id, name, from, say, parts) => {
  const text = from.data ? `${name}: ${say}` : name;
  return {
    id,
    icon: `mods/lists/${id}.svg`,
    tooltip: from.error ? `${text} (${from.data ? "old: " : ""}${from.error})` : text,
    parts: from.error ? [...parts, { text: "?" }] : parts,
  };
};

function deliveryButton(t) {
  const all = delivery.data ?? [];
  const broken = all.filter((w) => w.broken);
  const say = broken.length
    ? `failing: ${broken.map((w) => w.name).join(", ")}`
    : `all ${all.length} workflows pass`;
  const parts = broken.length ? [{ text: `✗${broken.length}`, color: t.blocked }] : [];
  return listButton("delivery", "Delivery", delivery, say, parts);
}

// Alerts in dev and test are in the panel, but never here.
function alertsButton(t) {
  const { open = [] } = alerts.data ?? {};
  const loud = open.filter((a) => !a.quiet);
  const bad = loud.some((a) => a.severity === "CRITICAL" || a.severity === "ERROR");
  const say = loud.length
    ? `${loud.length} open: ${loud.map((a) => a.name).join(", ")}`
    : "none open";
  const parts = loud.length ? [{ text: `${loud.length}`, color: bad ? t.blocked : t.working }] : [];
  return listButton("alerts", "Alerts", alerts, say, parts);
}

// Errors that nobody follows: without a ticket, or back after it closed.
const errorCounts = ({ new: fresh = [], returned = [], tracked = [] }) => ({
  loud: [...fresh, ...returned].filter((e) => !e.quiet).length,
  total: fresh.length + returned.length + tracked.length,
  say: `${fresh.length} errors without a ticket, ${returned.length} came back, ${tracked.length} tracked`,
});
const ofTotal = (t, loud, total) =>
  total ? [{ text: `${loud}`, color: loud ? t.working : undefined }, { text: `/ ${total}` }] : [];

function errorsButton(t) {
  const { loud, total, say } = errorCounts(errors.data ?? {});
  return listButton("errors", "Errors", errors, say, ofTotal(t, loud, total));
}

function posthogButton(t) {
  const { support = [] } = posthog.data ?? {};
  const { loud, total, say } = errorCounts(posthog.data ?? {});
  const waiting = support.filter((s) => s.waiting).length;
  const parts = ofTotal(t, waiting + loud, support.length + total);
  const all = `${waiting} of ${support.length} open support tickets wait for a reply, ${say}`;
  return listButton("posthog", "PostHog", posthog, all, parts);
}

// Yellow for a jump: a day that costs half more than the same weekday a week
// before, or a week that costs a fifth more than the one before.
function costButton(t) {
  if (!cost.data) return listButton("cost", "Cost", cost, "", []);
  const { day, total } = cost.data;
  const part = (now, before, unit, jump) => {
    const n = before ? Math.round((now / before - 1) * 100) : 0;
    const sign = n > 0 ? "+" : n < 0 ? "−" : "";
    return { text: `${sign}${Math.abs(n)}% ${unit}`, color: n >= jump ? t.working : undefined };
  };
  const parts = [
    part(total.day, total.day_before, "d", 50),
    part(total.week, total.week_before, "w", 20),
  ];
  const say = `${day} against the same weekday a week before, and 7 days against the 7 before`;
  return listButton("cost", "Cost", cost, say, parts);
}

function linearButton() {
  const { initiatives = [], projects = [], issues = [] } = linear.data ?? {};
  const say = `${initiatives.length} active initiatives, ${projects.length} projects, ${issues.length} issues`;
  return listButton(
    "linear",
    "Linear",
    linear,
    say,
    issues.length ? [{ text: `${issues.length}` }] : [],
  );
}

// New ones first: the total only grows, so on its own it says little.
function needsButton() {
  const { needs = [] } = linear.data ?? {};
  const fresh = needs.filter((i) => Date.now() - Date.parse(i.created) < 7 * 24 * 60 * MINUTE);
  const say = `${fresh.length} new this week, ${needs.length} open in total`;
  const parts = needs.length ? [{ text: `${fresh.length}` }, { text: `/ ${needs.length}` }] : [];
  return listButton("needs", "Needs human", linear, say, parts);
}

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
