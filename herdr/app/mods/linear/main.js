// The Linear panel: active initiatives, then the owner's projects and issues,
// one accordion row each. The tab bar (patches/sheet-tabs/odsod.js) reads them
// with `herdr-app-linear`.
import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex, TextView } from "gpui-base";
import { exec, home, shared, theme } from "herdr";

const MARK = {
  started: ["●", "working"],
  unstarted: ["○", "muted"],
  planned: ["○", "muted"],
  paused: ["‖", "muted"],
  triage: ["?", "muted"],
  backlog: ["·", "dim"],
};
const HEALTH = { onTrack: "on track", atRisk: "at risk", offTrack: "off track" };

const store = () => globalThis[Symbol.for("odsod.linear")];
const browse = (url) => exec(`${home()}/.local/bin/xdg-open`, [url]).catch(() => {});

// Linear writes links as [text](<url>), which the Markdown view does not read.
const readable = (text) => text.replace(/\]\(<([^>\n]*)>\)/g, "]($1)").trim();

// Late from the day after the due date (YYYY-MM-DD, as local time).
const late = (item) => Boolean(item.due) && Date.now() >= Date.parse(`${item.due}T24:00:00`);

export default class Linear extends View {
  init() {
    this.open = new Set(); // a project can be open inside an open initiative
  }

  toggle(key, cx) {
    if (!this.open.delete(key)) this.open.add(key);
    cx.notify();
  }

  // One row. `facts` are short texts under the name, and `more` adds rows
  // below its description when it is open.
  row(t, key, item, facts, more = []) {
    const open = this.open.has(key);
    const [mark, tone] = MARK[item.type] ?? ["◆", "muted"];
    const quiet = item.type === "backlog";
    const text = open ? readable(item.text) : "";
    return v_flex()
      .flex_none()
      .border_b(1)
      .border_color(t.border)
      .child(
        h_flex()
          .id(`row-${key}`)
          .px(14)
          .py(8)
          .gap(10)
          .cursor_pointer()
          .when(open, (el) => el.bg(t.surface))
          .hover((s) => s.bg(t.hover))
          .on_click((_e, cx) => this.toggle(key, cx))
          .child(div().w(12).flex_none().text_color(t[tone]).child(mark))
          .child(
            v_flex()
              .flex_1()
              .min_w(0)
              .gap(2)
              .child(
                div()
                  .truncate()
                  .text_color(quiet ? t.muted : t.foreground)
                  .child(item.name),
              )
              .child(
                h_flex()
                  .gap(8)
                  .text_size(11)
                  .text_color(t.dim)
                  .children(
                    facts.filter(Boolean).map((fact) => div().min_w(0).truncate().child(fact)),
                  )
                  .when(Boolean(HEALTH[item.health]), (el) =>
                    el.child(
                      div()
                        .flex_none()
                        .when(item.health !== "onTrack", (el) =>
                          el.text_color(item.health === "atRisk" ? t.working : t.blocked),
                        )
                        .child(HEALTH[item.health]),
                    ),
                  )
                  .when(Boolean(item.due), (el) =>
                    el.child(
                      div()
                        .flex_none()
                        .when(late(item), (el) => el.text_color(t.blocked))
                        .child(`${late(item) ? "was due" : "due"} ${item.due}`),
                    ),
                  ),
              ),
          )
          .child(
            svg(`mods/workspace-chrome/chevron-${open ? "down" : "right"}.svg`)
              .size(13)
              .flex_none()
              .text_color(t.dim),
          ),
      )
      .when(open, (el) =>
        el.child(
          v_flex()
            .px(14)
            .pt(4)
            .pb(14)
            .gap(12)
            .bg(t.surface)
            .child(
              text
                ? div()
                    .text_color(t.muted)
                    .child(TextView.markdown(`text-${key}`, text).raw_html(false).selectable(true))
                : div().text_color(t.dim).child("No description"),
            )
            .when(more.length > 0, (el) =>
              el.child(v_flex().border_t(1).border_color(t.border).children(more)),
            )
            .child(
              h_flex().child(
                div()
                  .id(`open-${key}`)
                  .text_size(11.5)
                  .text_color(t.muted)
                  .cursor_pointer()
                  .hover((s) => s.text_color(t.foreground))
                  .on_click(() => browse(item.url))
                  .child("Open in Linear"),
              ),
            ),
        ),
      );
  }

  initiative(t, item) {
    const n = item.projects.length;
    return this.row(
      t,
      item.id,
      item,
      [item.owner, `${n} ${n === 1 ? "project" : "projects"}`],
      item.projects.map((p) => this.project(t, p, `${item.id}-`)),
    );
  }

  project(t, item, within = "") {
    const done = item.progress ? `${Math.round(item.progress * 100)}%` : null;
    return this.row(t, `${within}${item.id}`, item, [item.status, done, item.lead]);
  }

  issue(t, item) {
    return this.row(t, item.id, item, [item.key, item.status, item.priority, item.project]);
  }

  section(t, name, rows) {
    return v_flex()
      .flex_none()
      .child(
        h_flex()
          .px(14)
          .pt(14)
          .pb(6)
          .gap(6)
          .border_b(1)
          .border_color(t.border)
          .text_size(10.5)
          .font_semibold()
          .text_color(t.dim)
          .child(name.toUpperCase())
          .child(`${rows.length}`),
      )
      .children(rows);
  }

  render() {
    shared("odsod.linear.at"); // the tab bar bumps this after each read
    const t = theme();
    const { data = null, error = null, busy = false, refresh } = store() ?? {};
    return v_flex()
      .id("linear")
      .size_full()
      .min_h(0)
      .text_size(12.5)
      .text_color(t.foreground)
      .child(
        h_flex()
          .h(32)
          .flex_none()
          .px(14)
          .gap(8)
          .items_center()
          .child(div().font_medium().child("Linear"))
          .child(div().flex_1())
          .child(
            div()
              .id("linear-refresh")
              .text_size(11.5)
              .text_color(t.dim)
              .cursor_pointer()
              .hover((s) => s.text_color(t.foreground))
              .on_click(() => refresh?.())
              .child("Refresh"),
          ),
      )
      .when(Boolean(error), (el) =>
        el.child(div().px(14).pb(8).text_color(t.blocked).child(`Linear: ${error}`)),
      )
      .child(
        v_flex()
          .id("linear-list")
          .flex_1()
          .min_h(0)
          .border_t(1)
          .border_color(t.border)
          .overflow_y_scrollbar()
          .mode("hover")
          .when(Boolean(data), (el) =>
            el
              .child(
                this.section(
                  t,
                  "Active initiatives",
                  data.initiatives.map((i) => this.initiative(t, i)),
                ),
              )
              .child(
                this.section(
                  t,
                  "My projects",
                  data.projects.map((p) => this.project(t, p)),
                ),
              )
              .child(
                this.section(
                  t,
                  "My issues",
                  data.issues.map((i) => this.issue(t, i)),
                ),
              ),
          )
          .when(!data, (el) =>
            el.child(
              div()
                .p(14)
                .text_color(t.dim)
                .child(busy ? "Loading…" : "Not loaded"),
            ),
          ),
      );
  }
}
