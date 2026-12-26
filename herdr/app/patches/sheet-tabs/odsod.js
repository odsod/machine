// odsod: the tab bar's odsod behavior, kept out of the shipped files so the
// hunks in herdr/app/patches/sheet-tabs.patch stay small. herdr/patch-mods
// copies this file into odsod-sheet-tabs/ after the patch applies.

import { checking, exec, focused, panes, spaces, window } from "herdr";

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
