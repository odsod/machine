// odsod: the sidebar's odsod behavior, kept out of the shipped files so the
// hunks in herdr/app/patches/sheet-side.patch stay small. herdr/patch-mods
// copies this file into odsod-sheet-side/ after the patch applies.
// Each layout block (spaces, agents, foot) runs its own copy of this module:
// only localStorage and shared() cross blocks.

import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import {
  checking,
  exec,
  home,
  openOverlay,
  run,
  setShared,
  shared,
  spaces,
  terminals,
  updates,
} from "herdr";
import { toggleSidebar } from "./sidebar.js";

// Upstream keeps these private in spaces.js.
export const RAIL_CELL = 32;
export const railCell = (el) => h_flex().flex_none().justify_center().child(el);
const tone = (t, status) => t[status] ?? t.unknown;

// ~/Code/<host>/<org>/<repo> is a repo's original checkout and
// ~/Workspaces/<host>/<org>/<repo>/<name> its workspaces. Both group under the
// repo, keyed by the folder the space was made in, so no git look is needed.
// A space made elsewhere (at ~) goes by where its first terminal is now
// (`cwd`), anywhere in a checkout.
const ROOT = /^(.*)\/(Code|Workspaces)\/([^/]+\/[^/]+\/[^/]+)(?:\/(.+))?$/;
export function root(s, cwd) {
  const machine = s.machine ?? null;
  const at = (path, loose) => {
    const m = ROOT.exec((path ?? "").replace(/\/+$/, ""));
    if (!m || (m[2] === "Workspaces" && !m[4]) || (m[2] === "Code" && m[4] && !loose)) return null;
    return {
      key: JSON.stringify([machine, m[3]]),
      machine,
      code: `${m[1]}/Code/${m[3]}`,
      label: m[3].split("/").slice(1).join("/"),
      rest: m[2] === "Code" ? null : m[4],
    };
  };
  return at(s.folder, false) ?? at(cwd, true);
}

// This computer's name, looked up once per block.
let hostname = null;
export function useHostname(cx, set) {
  if (checking()) return;
  hostname ??= exec("uname", ["-n"])
    .then((r) => (r.code === 0 ? r.stdout.trim() : null))
    .catch(() => null);
  cx.spawn(async (cx) => {
    const name = await hostname;
    if (name) {
      set(name);
      cx.notify();
    }
  });
}

// Each machine's row stands for its machine agent: the terminal named
// `machine` in space `machine` (see "Machine Agent" in odsod/machine's
// AGENTS.md). A row per vault under it stands for that vault's agent, named
// and placed the same way. `herdr-machine-agent --agent <name>` starts or
// repairs one on that machine.
const ENSURE = `${home()}/.local/bin/herdr-machine-agent`; // homes match across machines
const qualify = (m, id) => (m ? `${m}/${id}` : id);
export const VAULTS = [
  ["brain", "brain"],
  ["house", "house"],
  ["company", "building-2"],
]; // [agent, icon in mods/machine/]
const AGENTS = ["machine", ...VAULTS.map(([name]) => name)];
const agentName = (w) => AGENTS.find((name) => w.id === qualify(w.machine ?? null, name)) ?? null;
const isAgent = (w) => agentName(w) !== null;
export const agentSpace = (m, name = "machine") =>
  spaces().find((s) => s.id === qualify(m, name)) ?? null;
// Its live terminal: the one named after it, else one reporting a status in
// its tab (an agent started by hand there has no name).
export const agentIn = (m, name = "machine") => {
  const live = terminals().filter(
    (t) => t.state === "live" && (t.address.includes("/") ? t.address.split("/")[0] : null) === m,
  );
  return (
    live.find((t) => t.name === name) ??
    live.find(
      (t) => t.status && t.labels?.["herdr.space"] === name && t.labels?.["herdr.tab"] === name,
    ) ??
    null
  );
};
// Agents being started, by space id: {id: ms}. Shared with the machine mod
// (the prefix), so a row spins at once, whoever asked. Stale after 2 minutes.
const STARTING = "agents.starting";
const setStarting = (id, on) => {
  const s = { ...(shared(STARTING) ?? {}) };
  if (on) s[id] = Date.now();
  else delete s[id];
  setShared(STARTING, s);
};
export const starting = (m, name = "machine") =>
  Date.now() - ((shared(STARTING) ?? {})[qualify(m, name)] ?? 0) < 120000;
// Show it, after starting or repairing it there when it isn't running.
export function goAgent(m, name = "machine") {
  const show = () => run("space.select", { id: qualify(m, name) });
  if (agentIn(m, name)) return show();
  if (starting(m, name)) return;
  setStarting(qualify(m, name), true);
  exec(ENSURE, ["--agent", name], { on: m, timeout: 90000 })
    .then((r) => {
      setStarting(qualify(m, name), false);
      if (r.code === 0) show();
    })
    .catch(() => setStarting(qualify(m, name), false));
}

// Machine sections in this order, this computer by its name; others after,
// this computer first.
const HOSTS = ["odsod-desktop", "odsod-x1-carbon"];
export const byHost = (host) => {
  const rank = (m) => {
    const i = HOSTS.indexOf(m ?? host);
    return i < 0 ? HOSTS.length + (m === null ? 0 : 1) : i;
  };
  return (a, b) => rank(a) - rank(b) || (a ?? "").localeCompare(b ?? "");
};

export const spinner = (t) =>
  svg("mods/workspace-chrome/spinner.svg").size(13).flex_none().text_color(t.working).spin(900);
// An agent status at a row's end: a spinner while working, else a dot in the
// status's color (`fallback` colors the dot when there is no status).
export const statusMark = (t, status, fallback = null) =>
  h_flex()
    .w(13)
    .flex_none()
    .justify_center()
    .child(
      status === "working"
        ? svg("mods/workspace-chrome/spinner.svg").size(11).text_color(t.working).spin(900)
        : div()
            .size(6)
            .rounded(3)
            .bg(status ? tone(t, status) : (fallback ?? t.dim + "00")),
    );

// An agent's tab is called after it everywhere (agents panel, mobile). A
// rename lands through the core: ask again after a while.
export function nameAgentTabs(sp, naming) {
  for (const w of sp.filter(isAgent)) {
    const name = agentName(w);
    const tab = (w.tabs ?? []).find((t) => t.id === qualify(w.machine ?? null, name));
    if (!tab || tab.name === name || Date.now() - (naming[tab.id] ?? 0) < 5000) continue;
    naming[tab.id] = Date.now();
    run("tab.rename", { id: tab.id, name });
  }
}

// The spaces list's order. `list`: upstream's rows ({ w, i, g }) plus `root`.
// `all`: what the list draws: each repo's original checkout (or a header
// standing in for it), then its workspaces; the agents' spaces are left out,
// as their machine's rows stand for them. `out`: the order to keep the spaces
// in: the agents' spaces first on their machine (machine, then vaults), so
// every client, mobile too, lists them at the top there.
export function orderSpaces(list, sp) {
  const own = list.filter((r) => !isAgent(r.w));
  const all = [];
  const placed = new Set();
  for (const r of own) {
    if (!r.root) {
      all.push({ ...r, tree: false });
      continue;
    }
    if (placed.has(r.root.key)) continue;
    placed.add(r.root.key);
    const group = own.filter((k) => k.root?.key === r.root.key);
    const main = group.find((k) => !k.root.rest);
    all.push(
      main
        ? { ...main, tree: false }
        : { head: r.root, w: { id: `root:${r.root.key}`, machine: r.root.machine } },
    );
    for (const k of group) if (k !== main) all.push({ ...k, tree: true });
  }
  const rest = all.filter((r) => !r.head);
  const out = [...new Set(sp.map((w) => w.machine ?? null))].flatMap((m) => [
    ...list
      .filter((r) => isAgent(r.w) && (r.w.machine ?? null) === m)
      .sort((a, b) => AGENTS.indexOf(agentName(a.w)) - AGENTS.indexOf(agentName(b.w))),
    ...rest.filter((r) => (r.w.machine ?? null) === m),
  ]);
  return { all, out };
}

// Stands in for a repo's original checkout while no space shows it. A click
// opens it, named as the space mod names it.
export function repoHead(head, t, collapsed) {
  if (collapsed) return div().id(`root-${head.key}`).h(6).flex_none();
  return h_flex()
    .id(`root-${head.key}`)
    .px(8)
    .h(30)
    .flex_none()
    .items_center()
    .rounded(7)
    .cursor_pointer()
    .hover((s) => s.bg(t.hover))
    .tooltip(`Open ${head.code}`)
    .on_click(() =>
      run("space.new", { name: head.label, folder: head.code, machine: head.machine ?? "" }),
    )
    .child(div().min_w(0).truncate().text_color(t.muted).child(head.label));
}

// A vault agent's row. A click shows it, after starting or repairing it there
// when it isn't running; its dot is the agent's status.
export function vaultRow(m, name, glyph, t, collapsed) {
  const on = Boolean(agentSpace(m, name)?.active);
  const busy = starting(m, name);
  const icon = busy ? spinner(t) : svg(`mods/machine/${glyph}.svg`).size(13).flex_none();
  const el = h_flex()
    .id(`vault-${m ?? "local"}-${name}`)
    .flex_none()
    .items_center()
    .cursor_pointer()
    .text_color(on ? t.foreground : t.muted)
    .when(on, (el) => el.bg(t.selected))
    .when(!on, (el) => el.hover((s) => s.bg(t.hover)))
    .on_click(() => goAgent(m, name));
  if (collapsed)
    return railCell(el.w(RAIL_CELL).h(26).rounded(6).justify_center().tooltip(name).child(icon));
  return el
    .h(30)
    .px(8)
    .gap(9)
    .rounded(7)
    .child(icon)
    .child(div().flex_1().min_w(0).truncate().child(name))
    .when(busy, (el) => el.child(div().flex_none().text_color(t.dim).child("starting…")))
    .child(statusMark(t, agentIn(m, name)?.status, t.dim));
}

// The sidebar's only button row (layout.jq drops its top row). On the rail it
// keeps settings; the agents list's » unfolds the sidebar.
// `button`: upstream's SheetSide.button(t, id, glyph, label, action).
export function odsodFooter(t, narrow, button) {
  const settings = button(t, "sheet-settings", "settings", "Settings", () => run("app.settings"))
    .relative()
    .when(Boolean(updates().app.ready), (el) =>
      el.child(div().absolute().top(3).right(3).size(5).rounded_full().bg(t.accent)),
    );
  if (narrow) return h_flex().size_full().items_center().justify_center().child(settings);
  const machines = () =>
    openOverlay({
      mod: "sheet-side",
      kind: "popup",
      width: 220,
      height: 320,
      props: { menu: "machines" },
    });
  return h_flex()
    .size_full()
    .px(8)
    .gap(2)
    .items_center()
    .border_t(1)
    .border_color(t.border)
    .child(button(t, "sheet-new-space", "plus", "New space", () => run("space.new")))
    .child(button(t, "sheet-search", "search", "Search or run", () => run("app.palette")))
    .child(div().flex_1())
    .child(button(t, "sheet-machines", "server", "Machines", machines))
    .child(settings)
    .child(button(t, "sheet-sidebar-toggle", "sidebar", "Hide sidebar", toggleSidebar));
}

// The agents list: each priority section's agents next to their repo's (or
// space's), the repo whose agent changed last first. Items are upstream's
// { agent, state }.
export const AGENT_ROW = { section: 28, sectionPad: 4, sectionGap: 24, place: 16, placeGap: 12 };
export function sortByPlace(items, placeOf) {
  const sub = ({ agent, state }) =>
    `${agent.pinned ? "pin" : (state ?? "idle")}\u0000${placeOf(agent)}`;
  const first = new Map();
  items.forEach((item, n) => first.has(sub(item)) || first.set(sub(item), n));
  return items
    .map((item, n) => [item, n])
    .sort(([x, i], [y, j]) => first.get(sub(x)) - first.get(sub(y)) || i - j)
    .map(([item]) => item);
}
// A section's items, split in runs by repo (or space), each with its header.
export function groupByPlace(items, roots, host) {
  return items.reduce((out, item) => {
    const a = item.agent;
    const r = roots.get(a.space);
    const k = r?.key ?? a.space;
    if (out.at(-1)?.k === k) out.at(-1).items.push(item);
    else
      out.push({
        k,
        label: r?.label ?? (a.space_name || ""),
        machine: a.address.includes("/") ? a.address.split("/")[0] : host,
        items: [item],
      });
    return out;
  }, []);
}
export const placeHeader = (groupId, p, n, t) =>
  h_flex()
    .id(`${groupId}:${p.k}`)
    .px(8)
    .h(AGENT_ROW.place)
    .when(n > 0, (el) => el.mt(AGENT_ROW.placeGap))
    .flex_none()
    .items_center()
    .gap(6)
    .text_size(11)
    .text_color(t.dim)
    .child(div().flex_1().min_w(0).truncate().child(p.label))
    .when(Boolean(p.machine), (el) => el.child(div().flex_none().child(p.machine)));
