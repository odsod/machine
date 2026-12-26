// The status bar under the panes: one battery per plan limit of each coding
// agent (`herdr-app-usage`). The fill is the quota left and the tick is the
// time left in the window, so a fill short of the tick is used too fast. At the
// window's average rate so far, a quota that runs out before it resets turns
// bright. Hover for numbers and times, click to refresh.
import { View, div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { checking, exec, home, theme, window } from "herdr";

const USAGE = `${home()}/.local/bin/herdr-app-usage`;
const EVERY = 5 * 60 * 1000;
const WIDTH = 36; // the battery's inside, in px
const LABEL = 18; // fits the widest label, so all batteries line up evenly
const LOW = 10; // % left that lights up the battery
const SETTLED = 0.05; // no estimate in the first 5% of a window: too little to go on

const day = { weekday: "short", day: "numeric", month: "short" };
const time = { hour: "2-digit", minute: "2-digit" };
const at = (seconds) => new Date(seconds * 1000).toLocaleString("en-GB", { ...day, ...time });

const span = (seconds) => {
  const m = Math.max(1, Math.round(seconds / 60));
  if (m < 60) return `${m}m`;
  if (m < 48 * 60) return `${Math.floor(m / 60)}h${m < 600 && m % 60 ? ` ${m % 60}m` : ""}`;
  return `${Math.round(m / 1440)}d`;
};

// left: % of quota; timeLeft: share of the window (null: unknown); empty: when it
// runs out at the average rate so far, if that is before the reset.
export function pace(w, now) {
  const reset = w.resets && now >= w.resets;
  const left = reset ? 100 : Math.min(100, Math.max(0, 100 - w.used));
  if (reset || !w.starts || !w.resets) return { left, timeLeft: null, empty: null };
  const elapsed = Math.max(0, now - w.starts);
  const share = elapsed / (w.resets - w.starts);
  const empty = w.used > 0 && share >= SETTLED ? now + (left * elapsed) / w.used : null;
  return { left, timeLeft: 1 - share, empty: empty !== null && empty < w.resets ? empty : null };
}

const tooltip = (name, w, p, now) =>
  `${name} ${w.label}: ${Math.round(100 - p.left)}% used` +
  (w.resets > now ? `, resets in ${span(w.resets - now)} (${at(w.resets)})` : "") +
  (p.empty > now ? `, runs out in ${span(p.empty - now)}` : "");

export default class Usage extends View {
  init(_props, cx) {
    this.agents = [];
    this.error = null;
    this.loading = false;
    if (checking()) return;
    this.refresh(cx);
    cx.timer.every(EVERY, (cx) => {
      if (window()?.visible) this.refresh(cx);
    });
  }

  refresh(cx) {
    if (this.loading) return;
    this.loading = true;
    exec(USAGE, [], { timeout: 60000 })
      .then((r) => {
        if (r.code !== 0) throw new Error(r.stderr.trim() || `exit ${r.code}`);
        this.agents = JSON.parse(r.stdout);
        this.error = null;
      })
      .catch((e) => {
        this.agents = [];
        this.error = `Usage failed: ${e.message ?? e}`;
      })
      .then(() => {
        this.loading = false;
        cx.notify();
      });
  }

  battery(t, name, w, now) {
    const p = pace(w, now);
    const { left, timeLeft, empty } = p;
    // One tone. A warning is brighter, not another hue.
    const color = left <= LOW || empty ? t.foreground : t.dim;
    const tick = left >= 100 * timeLeft ? t.chrome : color; // a notch when it is on the fill
    return h_flex()
      .id(`usage-${name}-${w.label}`)
      .tooltip(tooltip(name, w, p, now))
      .gap(5)
      .flex_none()
      .items_center()
      .child(h_flex().w(LABEL).justify_end().text_color(color).child(w.label))
      .child(
        h_flex()
          .items_center()
          .child(
            div()
              .w(WIDTH + 4)
              .h(12)
              .p(1)
              .border(1)
              .border_color(color)
              .rounded(3)
              .child(
                div()
                  .relative()
                  .size_full()
                  .child(
                    div()
                      .absolute()
                      .left(0)
                      .top(0)
                      .h_full()
                      .w(Math.max(1, (WIDTH * left) / 100))
                      .rounded(1)
                      .bg(color),
                  )
                  .when(timeLeft !== null, (el) =>
                    el.child(
                      div()
                        .absolute()
                        .top(0)
                        .h_full()
                        .w(2)
                        .left(Math.min(WIDTH - 2, WIDTH * timeLeft))
                        .bg(tick),
                    ),
                  ),
              ),
          )
          .child(div().w(2).h(5).bg(color)),
      );
  }

  agent(t, agent, now) {
    return h_flex()
      .id(`usage-${agent.name}`)
      .gap(8)
      .flex_none()
      .items_center()
      .when(Boolean(agent.error), (el) => el.tooltip(`${agent.name}: ${agent.error}`))
      .child(div().text_color(t.dim).child(agent.name))
      .children(
        agent.error
          ? [div().text_color(t.dim).child("n/a")]
          : agent.windows.map((w) => this.battery(t, agent.name, w, now)),
      );
  }

  render() {
    const t = theme();
    const now = Date.now() / 1000;
    return h_flex()
      .id("usage")
      .size_full()
      .px(16)
      .justify_end()
      .gap(28)
      .items_center()
      .overflow_hidden()
      .border_t(1)
      .border_color(t.border)
      .text_size(11.5)
      .cursor_pointer()
      .on_click((_e, cx) => this.refresh(cx))
      .when(Boolean(this.error), (el) => el.child(div().text_color(t.foreground).child(this.error)))
      .children(this.agents.map((a) => this.agent(t, a, now)));
  }
}
