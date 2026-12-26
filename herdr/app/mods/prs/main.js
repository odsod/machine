// The PR panels: the owner's open pull requests (`props().list` is "mine") or
// the reviews asked of them ("reviews"), one accordion row each. The tab bar
// (patches/sheet-tabs/odsod.js) reads them with herdr/app/panels/prs.
import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex, TextView } from "gpui-base";
import { exec, home, props, shared, theme } from "herdr";
import { landing } from "./diff.js";
import { Review } from "./review.js";

const TITLE = { mine: "My pull requests", reviews: "Reviews" };
const MARK = {
  blocked: ["✗", "blocked"],
  building: ["◌", "working"],
  queued: ["◌", "working"],
  green: ["✓", "muted"],
  draft: ["·", "dim"],
  waiting: ["●", "working"],
  reviewed: ["✓", "dim"],
};

const store = () => globalThis[Symbol.for("odsod.prs")];
const browse = (url) => exec(`${home()}/.local/bin/xdg-open`, [url]).catch(() => {});

// GitHub bodies hold comments and HTML that the Markdown view shows as text.
const readable = (text) =>
  text
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\/?[a-z][^>\n]*>/gi, "")
    .trim();

const age = (iso) => {
  const h = (Date.now() - Date.parse(iso)) / 3600000;
  return h < 1 ? "<1h" : h < 48 ? `${Math.floor(h)}h` : `${Math.floor(h / 24)}d`;
};

export default class Prs extends View {
  init() {
    this.list = props()?.list ?? "mine";
    this.open = null;
    this.review = null; // of the open row
    this.land = {}; // of the open row, in My pull requests: {sure, busy, note, error}
  }

  toggle(pr, cx) {
    this.review?.close();
    this.review = null;
    this.land = {};
    this.open = this.open === pr.id ? null : pr.id;
    if (this.open)
      this.review = new Review(pr, cx, this.list === "mine", (cx) => {
        this.toggle(pr, cx);
        store().refresh();
      });
    cx.notify();
  }

  link(t, id, text, url) {
    return div()
      .id(id)
      .flex_none()
      .text_size(11.5)
      .text_color(t.muted)
      .cursor_pointer()
      .hover((s) => s.text_color(t.foreground))
      .on_click(() => browse(url))
      .child(text);
  }

  heading(t, text) {
    return div().text_size(10.5).font_semibold().text_color(t.dim).child(text.toUpperCase());
  }

  comment(t, id, c, note) {
    return v_flex()
      .gap(2)
      .child(
        h_flex()
          .gap(6)
          .text_size(11.5)
          .child(div().text_color(t.foreground).font_medium().child(c.author))
          .when(Boolean(note), (el) => el.child(div().text_color(t.dim).child(note)))
          .child(div().flex_1())
          .child(this.link(t, `${id}-open`, "Open", c.url)),
      )
      .child(
        div()
          .text_color(t.muted)
          .child(TextView.markdown(id, readable(c.body)).raw_html(false).selectable(true)),
      );
  }

  merge(pr, step, cx) {
    if (this.land.busy) return;
    if (step.sure && !this.land.sure) {
      this.land = { sure: true };
      cx.notify();
      return;
    }
    const land = (this.land = { busy: true });
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const r = await exec(...step.command, { timeout: 120000 });
        if (r.code !== 0) throw new Error(r.stderr.trim().split("\n")[0] || `exit ${r.code}`);
        land.note = "Done. GitHub can take a minute to show it.";
        store().refresh();
      } catch (e) {
        land.error = `Not done: ${e.message ?? e}`;
      }
      land.busy = false;
      cx.notify();
    });
  }

  landing(t, pr) {
    const step = landing(pr);
    const { sure, busy, note, error } = this.land;
    const { merge } = pr;
    const state = merge.queued
      ? "In the merge queue"
      : merge.auto
        ? "Auto-merge is on"
        : merge.below.length
          ? `In a stack: first merge ${merge.below.map((n) => `#${n}`).join(", ")}`
          : pr.state === "green" && pr.decision === "APPROVED" && !pr.ready
            ? "Approved and green, but the repo's rules still block the merge"
            : null;
    return v_flex()
      .gap(6)
      .when(Boolean(state), (el) => el.child(div().text_color(t.muted).child(state)))
      .when(Boolean(step) && !note, (el) =>
        el.child(
          h_flex().child(
            div()
              .id(`merge-${pr.id}`)
              .px(12)
              .py(4)
              .rounded(6)
              .border_1()
              .border_color(sure ? t.idle : t.border)
              .text_color(sure || step.sure ? t.idle : t.foreground)
              .when(!busy, (el) => el.cursor_pointer())
              .hover((s) => s.bg(t.hover))
              .on_click((_e, cx) => this.merge(pr, step, cx))
              .child(busy ? "Working…" : sure ? `${step.text}: click again to confirm` : step.text),
          ),
        ),
      )
      .when(Boolean(note), (el) => el.child(div().text_color(t.idle).child(note)))
      .when(Boolean(error), (el) => el.child(div().text_color(t.blocked).child(error)));
  }

  // What needs the owner, then what the PR and others say, then the code.
  mine(t, pr) {
    const parts = [];
    if (pr.conflict)
      parts.push(div().text_color(t.blocked).child("Conflicts with the base branch"));
    if (pr.decision === "CHANGES_REQUESTED")
      parts.push(div().text_color(t.blocked).child("Changes requested"));
    if (pr.ready) parts.push(div().text_color(t.idle).child("Ready to merge"));
    if (pr.failed.length)
      parts.push(
        v_flex()
          .gap(4)
          .child(this.heading(t, "Failed checks"))
          .children(
            pr.failed.map((c, i) =>
              h_flex()
                .gap(6)
                .child(div().text_color(t.blocked).child("✗"))
                .child(div().flex_1().min_w(0).truncate().child(c.name))
                .when(Boolean(c.url), (el) =>
                  el.child(this.link(t, `check-${pr.id}-${i}`, "Log", c.url)),
                ),
            ),
          ),
      );
    parts.push(this.landing(t, pr), this.description(t, pr));
    if (pr.threads.length)
      parts.push(
        v_flex()
          .gap(8)
          .child(this.heading(t, "Open threads"))
          .children(
            pr.threads.map((th, i) =>
              v_flex()
                .gap(6)
                .pl(8)
                .border_l(2)
                .border_color(t.border)
                .child(
                  div()
                    .text_size(11.5)
                    .text_color(t.dim)
                    .truncate()
                    .child(
                      `${th.path}${th.line ? `:${th.line}` : ""}${th.outdated ? " (outdated)" : ""}`,
                    ),
                )
                .children(
                  th.comments.map((c, j) => this.comment(t, `thread-${pr.id}-${i}-${j}`, c)),
                ),
            ),
          ),
      );
    if (pr.reviews.length)
      parts.push(
        v_flex()
          .gap(8)
          .child(this.heading(t, "Reviews"))
          .children(
            pr.reviews.map((r, i) =>
              this.comment(
                t,
                `review-${pr.id}-${i}`,
                r,
                r.state.toLowerCase().replaceAll("_", " "),
              ),
            ),
          ),
      );
    if (pr.comments.length)
      parts.push(
        v_flex()
          .gap(8)
          .child(this.heading(t, "Conversation"))
          .children(pr.comments.map((c, i) => this.comment(t, `comment-${pr.id}-${i}`, c))),
      );
    parts.push(this.heading(t, "Files"), ...this.review.render(t));
    return parts;
  }

  description(t, pr) {
    const body = readable(pr.body);
    return body
      ? div()
          .text_color(t.muted)
          .child(TextView.markdown(`body-${pr.id}`, body).raw_html(false).selectable(true))
      : div().text_color(t.dim).child("No description");
  }

  reviews(t, pr) {
    return [this.description(t, pr), ...this.review.render(t)];
  }

  row(t, pr) {
    const open = this.open === pr.id;
    const [mark, tone] = MARK[pr.state];
    const who = this.list === "reviews" ? `${pr.author} · ` : "";
    return v_flex()
      .flex_none()
      .border_b(1)
      .border_color(t.border)
      .child(
        h_flex()
          .id(`pr-${pr.id}`)
          .px(14)
          .py(8)
          .gap(10)
          .cursor_pointer()
          .when(open, (el) => el.bg(t.surface))
          .hover((s) => s.bg(t.hover))
          .on_click((_e, cx) => this.toggle(pr, cx))
          .child(
            div()
              .w(12)
              .flex_none()
              .text_color(pr.ready ? t.idle : t[tone])
              .child(mark),
          )
          .child(
            v_flex()
              .flex_1()
              .min_w(0)
              .gap(2)
              .child(
                div()
                  .truncate()
                  .text_color(
                    pr.state === "draft" || pr.state === "reviewed" ? t.muted : t.foreground,
                  )
                  .child(pr.title),
              )
              .child(
                h_flex()
                  .gap(8)
                  .text_size(11)
                  .text_color(t.dim)
                  .child(
                    div()
                      .min_w(0)
                      .truncate()
                      .child(`${who}${pr.repo.split("/")[1]} #${pr.number}`),
                  )
                  .child(div().flex_none().child(`+${pr.added} −${pr.removed}`))
                  .child(div().flex_none().child(age(pr.updated)))
                  .when(Boolean(pr.verdict), (el) =>
                    el.child(
                      div()
                        .flex_none()
                        .text_color(t.muted)
                        .child(`${pr.verdict} ${age(pr.reviewed)} ago`),
                    ),
                  )
                  .when(pr.state === "queued", (el) =>
                    el.child(div().flex_none().text_color(t.working).child("in the merge queue")),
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
            .children(this[this.list](t, pr))
            .child(h_flex().child(this.link(t, `open-${pr.id}`, "Open on GitHub", pr.url))),
        ),
      );
  }

  render() {
    shared("odsod.prs.at"); // the tab bar bumps this after each read
    const t = theme();
    const { data = null, error = null, busy = false, refresh } = store() ?? {};
    const list = data?.[this.list] ?? [];
    return v_flex()
      .id(`prs-${this.list}`)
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
          .child(div().font_medium().child(TITLE[this.list]))
          .child(div().flex_1())
          .child(
            div()
              .id("prs-refresh")
              .text_size(11.5)
              .text_color(t.dim)
              .cursor_pointer()
              .hover((s) => s.text_color(t.foreground))
              .on_click(() => refresh?.())
              .child("Refresh"),
          ),
      )
      .when(Boolean(error), (el) =>
        el.child(div().px(14).pb(8).text_color(t.working).child(`GitHub: ${error}`)),
      )
      .child(
        v_flex()
          .id("prs-list")
          .flex_1()
          .min_h(0)
          .border_t(1)
          .border_color(t.border)
          .overflow_y_scrollbar()
          .mode("hover")
          .children(list.map((pr) => this.row(t, pr)))
          .when(!list.length, (el) =>
            el.child(
              div()
                .p(14)
                .text_color(t.dim)
                .child(data ? "None open" : busy ? "Loading…" : "Not loaded"),
            ),
          ),
      );
  }
}
