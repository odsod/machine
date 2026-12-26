// A panel that draws what its reader in herdr/app/panels prints: sections of rows
// that open on a click. AGENTS.md has the format. The reader decides what is loud;
// this mod only draws. The tab bar (patches/sheet-tabs/odsod.js) runs the readers.
import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex, TextView } from "gpui-base";
import { exec, home, props, shared, theme } from "herdr";

const browse = (url) => exec(`${home()}/.local/bin/xdg-open`, [url]).catch(() => {});

// Linear writes links as [text](<url>), which the Markdown view does not read.
const readable = (text) => text.replace(/\]\(<([^>\n]*)>\)/g, "]($1)").trim();

export default class Lists extends View {
  init() {
    this.open = new Set(); // a project can be open inside an open initiative
  }

  toggle(key, cx) {
    if (!this.open.delete(key)) this.open.add(key);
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

  // A text, or {text, tone, bold}. A tone also keeps a fact whole when space ends.
  span(t, item, tone) {
    const { text, bold, tone: own } = typeof item === "string" ? { text: item } : item;
    return div()
      .min_w(0)
      .truncate()
      .text_color(t[own ?? tone])
      .when(Boolean(own), (el) => el.flex_shrink_0().max_w_full())
      .when(Boolean(bold), (el) => el.font_medium())
      .child(text);
  }

  // Bars for `days`, oldest first. The ones from `strong` on stand out.
  chart(t, days, { width, height, strong = 0 }) {
    const top = Math.max(...days, 1);
    return h_flex()
      .flex_none()
      .h(height)
      .gap(width > 8 ? 3 : 2)
      .items_end()
      .children(
        days.map((n, i) =>
          div()
            .w(width)
            .h(Math.max(1, Math.round((height * n) / top)))
            .rounded(1)
            .bg(n && i >= strong ? t.muted : t.border),
        ),
      );
  }

  // A bar for each run, oldest first, red when it failed.
  runs(t, runs) {
    return h_flex()
      .flex_none()
      .gap(2)
      .children(
        runs.map((ok) =>
          div()
            .w(3)
            .h(12)
            .rounded(1)
            .bg(ok ? t.border : t.blocked),
        ),
      );
  }

  // Columns of [amount, change].
  cells(t, cells) {
    return h_flex()
      .flex_none()
      .text_size(11.5)
      .children(
        cells.map(([amount, change]) =>
          h_flex()
            .w(128)
            .flex_none()
            .justify_end()
            .gap(6)
            .child(div().text_color(t.foreground).child(amount))
            .child(div().w(66).text_color(t.dim).child(change)),
        ),
      );
  }

  // What a row shows at its right.
  side(t, row) {
    if (row.runs) return this.runs(t, row.runs);
    if (row.cells) return this.cells(t, row.cells);
    return row.chart?.length ? this.chart(t, row.chart, { width: 4, height: 14 }) : null;
  }

  // One part of an open row: a chart, or a line with a text under it.
  block(t, key, item) {
    const { line, small, link, cells, text, md, tone } = item;
    if (item.chart)
      return this.chart(t, item.chart, { width: 16, height: 48, strong: item.strong });
    return v_flex()
      .gap(2)
      .when(Boolean(line), (el) =>
        el.child(
          h_flex()
            .gap(8)
            .when(Boolean(small), (el) => el.text_size(11.5))
            .children(line.filter(Boolean).map((s) => this.span(t, s, small ? "dim" : "muted")))
            .when(Boolean(link || cells), (el) => el.child(div().flex_1()))
            .when(Boolean(link), (el) => el.child(this.link(t, `link-${key}`, link.text, link.url)))
            .when(Boolean(cells), (el) => el.child(this.cells(t, cells))),
        ),
      )
      .when(Boolean(text), (el) =>
        el.child(
          div()
            .text_color(t[tone ?? "muted"])
            .child(text),
        ),
      )
      .when(Boolean(md), (el) =>
        el.child(
          div()
            .text_color(t.muted)
            .child(TextView.markdown(`text-${key}`, readable(md)).raw_html(false).selectable(true)),
        ),
      );
  }

  row(t, item) {
    const key = item.id;
    const open = this.open.has(key);
    const [mark, tone] = item.mark;
    const facts = item.facts.filter(Boolean);
    const side = this.side(t, item);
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
                  .text_color(item.quiet ? t.muted : t.foreground)
                  .child(item.name),
              )
              .when(facts.length > 0, (el) =>
                el.child(
                  h_flex()
                    .gap(8)
                    .text_size(11)
                    .children(facts.map((fact) => this.span(t, fact, "dim"))),
                ),
              ),
          )
          .when(Boolean(side), (el) => el.child(side))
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
            .children(item.body.map((part, i) => this.block(t, `${key}-${i}`, part)))
            .when(Boolean(item.rows?.length), (el) =>
              el.child(
                v_flex()
                  .border_t(1)
                  .border_color(t.border)
                  .children(item.rows.map((row) => this.row(t, row))),
              ),
            )
            .when(Boolean(item.url), (el) =>
              el.child(
                h_flex().child(
                  this.link(t, `open-${key}`, `Open in ${item.site ?? props().site}`, item.url),
                ),
              ),
            ),
        ),
      );
  }

  // `plain` leaves out the number of rows.
  section(t, { name, rows, plain }) {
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
          .when(!plain, (el) => el.child(`${rows.length}`)),
      )
      .children(rows.map((row) => this.row(t, row)));
  }

  render() {
    const { list = "lists", title = "", site, reader } = props() ?? {}; // no props in a check
    const source = `odsod.${reader}`;
    shared(`${source}.at`); // the tab bar bumps this after each read
    const t = theme();
    const {
      data = null,
      error = null,
      busy = false,
      refresh,
    } = globalThis[Symbol.for(source)] ?? {};
    return v_flex()
      .id(list)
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
          .child(div().font_medium().child(title))
          .child(div().flex_1())
          .child(
            div()
              .id("lists-refresh")
              .text_size(11.5)
              .text_color(t.dim)
              .cursor_pointer()
              .hover((s) => s.text_color(t.foreground))
              .on_click(() => refresh?.())
              .child("Refresh"),
          ),
      )
      .when(Boolean(error), (el) =>
        el.child(div().px(14).pb(8).text_color(t.working).child(`${site}: ${error}`)),
      )
      .child(
        v_flex()
          .id("lists-rows")
          .flex_1()
          .min_h(0)
          .border_t(1)
          .border_color(t.border)
          .overflow_y_scrollbar()
          .mode("hover")
          .children((data?.sections ?? []).map((section) => this.section(t, section)))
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
