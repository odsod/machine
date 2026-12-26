// Panels that list what the owner follows, one accordion row each. `props().list`
// picks the panel: "linear", "needs" (Linear issues that wait for a person),
// "delivery" (GitHub Actions on the default branch), "alerts" or "cost" (Google
// Cloud), "errors" (Google Cloud) or "posthog" (support and errors). The tab bar
// (patches/sheet-tabs/odsod.js) reads each source with a `herdr-app-<source>`.
import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex, TextView } from "gpui-base";
import { exec, home, props, shared, theme } from "herdr";

const MARK = {
  started: ["●", "working"],
  unstarted: ["○", "muted"],
  planned: ["○", "muted"],
  paused: ["‖", "muted"],
  triage: ["?", "muted"],
  backlog: ["·", "dim"],
};
// The store in the tab bar that holds each panel's data.
const PANEL = {
  linear: { title: "Linear", source: "odsod.linear", site: "Linear" },
  needs: { title: "Needs human", source: "odsod.linear", site: "Linear" },
  delivery: { title: "Delivery", source: "odsod.delivery", site: "GitHub" },
  alerts: { title: "Alerts", source: "odsod.alerts", site: "Google Cloud" },
  errors: { title: "Errors", source: "odsod.errors", site: "Google Cloud" },
  posthog: { title: "PostHog", source: "odsod.posthog", site: "PostHog" },
  cost: { title: "Cost", source: "odsod.cost", site: "Google Cloud" },
};
// Messages that the customer never saw.
const NOTE = { internal_note: "internal note", ai_draft: "AI draft, not sent" };
const HEALTH = { onTrack: "on track", atRisk: "at risk", offTrack: "off track" };

const browse = (url) => exec(`${home()}/.local/bin/xdg-open`, [url]).catch(() => {});

// Linear writes links as [text](<url>), which the Markdown view does not read.
const readable = (text) => text.replace(/\]\(<([^>\n]*)>\)/g, "]($1)").trim();

// Late from the day after the due date (YYYY-MM-DD, as local time).
const late = (item) => Boolean(item.due) && Date.now() >= Date.parse(`${item.due}T24:00:00`);

const age = (iso) => {
  const h = (Date.now() - Date.parse(iso)) / 3600000;
  return h < 1 ? "<1h" : h < 48 ? `${Math.floor(h)}h` : `${Math.floor(h / 24)}d`;
};
const money = (n, currency) =>
  `${currency === "EUR" ? "€" : `${currency} `}${Math.round(n)}`.replace(/\B(?=(\d{3})+$)/g, ",");
const change = (now, before) => {
  if (before < 1) return now < 1 ? "0%" : "new";
  const n = Math.round((now / before - 1) * 100);
  return `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n)}%`;
};
const WEEK = 7 * 24 * 3600000;
const isNew = (issue) => Date.now() - Date.parse(issue.created) < WEEK;

export default class Lists extends View {
  init() {
    this.list = props()?.list ?? "linear";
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

  // One row. `facts` are short texts under the name, `side` is drawn at its
  // right, and `body` replaces the description when it is open.
  row(t, key, item, facts, { more = [], side = null, body = null } = {}) {
    const open = this.open.has(key);
    const [mark, tone] = item.mark ?? MARK[item.type] ?? ["◆", "muted"];
    const quiet = item.type === "backlog";
    const text = open && !body ? readable(item.text) : "";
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
              .when(facts.length > 0, (el) =>
                el.child(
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
            .children(body ?? [])
            .when(!body, (el) =>
              el.child(
                text
                  ? div()
                      .text_color(t.muted)
                      .child(
                        TextView.markdown(`text-${key}`, text).raw_html(false).selectable(true),
                      )
                  : div().text_color(t.dim).child("No description"),
              ),
            )
            .when(more.length > 0, (el) =>
              el.child(v_flex().border_t(1).border_color(t.border).children(more)),
            )
            .when(Boolean(item.url), (el) =>
              el.child(
                h_flex().child(
                  this.link(
                    t,
                    `open-${key}`,
                    `Open in ${item.site ?? PANEL[this.list].site}`,
                    item.url,
                  ),
                ),
              ),
            ),
        ),
      );
  }

  initiative(t, item) {
    const n = item.projects.length;
    return this.row(t, item.id, item, [item.owner, `${n} ${n === 1 ? "project" : "projects"}`], {
      more: item.projects.map((p) => this.project(t, p, `${item.id}-`)),
    });
  }

  project(t, item, within = "") {
    const done = item.progress ? `${Math.round(item.progress * 100)}%` : null;
    return this.row(t, `${within}${item.id}`, item, [item.status, done, item.lead]);
  }

  issue(t, item) {
    return this.row(t, item.id, item, [item.key, item.status, item.priority, item.project]);
  }

  handoff(t, item) {
    return this.row(t, item.id, item, [
      item.key,
      item.status,
      item.priority,
      item.labels.join(", "),
      item.who,
      age(item.created),
    ]);
  }

  // `history` is oldest first: a bar for each run, red when it failed.
  workflow(t, item, several) {
    const mark = item.broken ? ["✗", "blocked"] : item.running ? ["◌", "working"] : ["✓", "muted"];
    const total = item.history.length;
    const facts = [
      several && item.repo.split("/")[1],
      item.broken && `failed ${item.streak}× in a row`,
      item.failures > 0 && `${item.failures} of ${total} failed`,
      age(item.at),
    ];
    const bars = h_flex()
      .flex_none()
      .gap(2)
      .children(
        item.history.map((ok) =>
          div()
            .w(3)
            .h(12)
            .rounded(1)
            .bg(ok ? t.border : t.blocked),
        ),
      );
    const body = [
      ...item.failed.map((job, i) =>
        h_flex()
          .gap(6)
          .child(div().text_color(t.blocked).child("✗"))
          .child(
            div()
              .flex_1()
              .min_w(0)
              .truncate()
              .child(job.step ? `${job.name}: ${job.step}` : job.name),
          )
          .child(this.link(t, `job-${item.id}-${i}`, "Log", job.url)),
      ),
      div().text_color(t.muted).child(`Last run: ${item.title}`),
      item.broken
        ? div()
            .text_color(t.muted)
            .child(item.passed ? `Last passed ${age(item.passed)} ago` : `No pass in ${total} runs`)
        : null,
    ].filter(Boolean);
    return this.row(t, item.id, { ...item, mark }, facts, { side: bars, body });
  }

  alert(t, item) {
    const bad = item.severity === "CRITICAL" || item.severity === "ERROR";
    const mark = item.open ? ["●", item.quiet ? "dim" : bad ? "blocked" : "working"] : ["✓", "dim"];
    const facts = [
      (item.severity ?? "no severity").toLowerCase(),
      item.project,
      item.open ? `open ${age(item.at)}` : `${age(item.at)} ago`,
      item.count > 1 && `${item.count}× in 7 days`,
      ...Object.values(item.labels).filter((v) => !/^[\d.]+$/.test(v)), // no bare numbers
    ];
    const labels = Object.entries(item.labels).map(([k, v]) =>
      h_flex()
        .gap(8)
        .child(div().flex_none().text_color(t.dim).child(k))
        .child(div().min_w(0).truncate().text_color(t.muted).child(v)),
    );
    const text = item.text
      ? [
          div()
            .text_color(t.muted)
            .child(
              TextView.markdown(`text-${item.id}`, item.text).raw_html(false).selectable(true),
            ),
        ]
      : [];
    return this.row(t, item.id, { ...item, mark }, facts, { body: [...text, ...labels] });
  }

  // Bars for `days`, oldest first. `strong` tells which ones stand out.
  chart(t, days, { width, height, strong = () => true }) {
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
            .bg(n && strong(i) ? t.muted : t.border),
        ),
      );
  }

  // One error without a ticket, or one ticket with all of its errors.
  error(t, item, tone) {
    const { ticket } = item;
    const facts = [
      ticket?.key,
      ticket?.status,
      ticket?.human && "Needs human",
      ticket?.who,
      `${item.count}×`,
      item.places.join(", "),
      `last ${age(item.last)}`,
      `first ${age(item.first)}`,
    ];
    const parts = item.parts.map((part, i) =>
      v_flex()
        .gap(2)
        .child(
          h_flex()
            .gap(8)
            .text_size(11.5)
            .text_color(t.dim)
            .child(div().flex_none().child(`${part.count}×`))
            .child(div().min_w(0).truncate().child(part.where))
            .child(
              div()
                .flex_none()
                .child(`last ${age(part.last)}`),
            )
            .child(div().flex_1())
            .child(this.link(t, `part-${item.id}-${i}`, `Open in ${part.site}`, part.url)),
        )
        .child(div().text_color(t.muted).child(part.name)),
    );
    const mark = item.quiet ? ["●", "dim"] : tone;
    return this.row(t, item.id, { ...item, mark, url: ticket?.url }, facts, {
      side: item.days.length ? this.chart(t, item.days, { width: 4, height: 14 }) : null,
      body: parts,
    });
  }

  errorSections(t, data) {
    const rows = (items, tone) => items.map((e) => this.error(t, e, tone));
    return [
      ["Errors without a ticket", rows(data.new, ["●", "working"])],
      ["Errors back after their ticket closed", rows(data.returned, ["●", "working"])],
      ["Tracked errors", rows(data.tracked, ["●", "dim"])],
    ];
  }

  support(t, item) {
    const mark = item.waiting ? ["●", "working"] : ["✓", "dim"];
    const n = item.messages.length;
    const facts = [
      `#${item.number}`,
      item.who,
      item.channel,
      item.status,
      `${n} ${n === 1 ? "message" : "messages"}`,
      item.waiting ? `waits ${age(item.at)}` : `answered ${age(item.at)} ago`,
    ];
    const body = item.messages.map((m, i) =>
      v_flex()
        .gap(2)
        .child(
          h_flex()
            .gap(6)
            .text_size(11.5)
            .child(
              div()
                .font_medium()
                .text_color(m.kind === "customer_message" ? t.foreground : t.muted)
                .child(m.who ?? (m.kind === "customer_message" ? "Customer" : "Way")),
            )
            .when(Boolean(NOTE[m.kind]), (el) =>
              el.child(div().text_color(t.working).child(NOTE[m.kind])),
            )
            .child(div().text_color(t.dim).child(age(m.at))),
        )
        .child(
          div()
            .text_color(t.muted)
            .child(
              TextView.markdown(`message-${item.id}-${i}`, m.text ?? "")
                .raw_html(false)
                .selectable(true),
            ),
        ),
    );
    return this.row(t, item.id, { ...item, mark }, facts, { body });
  }

  // One line of cost: the last day and the last 7 days, each with its change.
  sums(t, item, currency) {
    const cell = (now, before, unit) =>
      h_flex()
        .w(128)
        .flex_none()
        .justify_end()
        .gap(6)
        .child(div().text_color(t.foreground).child(money(now, currency)))
        .child(
          div()
            .w(66)
            .text_color(t.dim)
            .child(`${change(now, before)} ${unit}`),
        );
    return h_flex()
      .flex_none()
      .text_size(11.5)
      .child(cell(item.day, item.day_before, "d"))
      .child(cell(item.week, item.week_before, "w"));
  }

  cost(t, group, item, currency) {
    const bars = this.chart(t, item.days, { width: 16, height: 48, strong: (i) => i >= 7 });
    const parts = (item.parts ?? []).map((part) =>
      h_flex()
        .gap(8)
        .child(div().flex_1().min_w(0).truncate().text_color(t.muted).child(part.name))
        .child(this.sums(t, part, currency)),
    );
    return this.row(t, `${group}-${item.name}`, { ...item, mark: ["", "dim"] }, [], {
      side: this.sums(t, item, currency),
      body: [bars, ...parts],
    });
  }

  sections(t, data) {
    if (this.list === "alerts")
      return [
        ["Open", data.open.map((a) => this.alert(t, a))],
        ["Closed in the last 7 days", data.recent.map((a) => this.alert(t, a))],
      ];
    if (this.list === "errors") return this.errorSections(t, data);
    if (this.list === "posthog") {
      const rows = (waiting) =>
        data.support.filter((s) => s.waiting === waiting).map((s) => this.support(t, s));
      return [
        ["Support: waiting for a reply", rows(true)],
        ["Support: answered, still open", rows(false)],
        ...this.errorSections(t, data),
      ];
    }
    if (this.list === "cost") {
      const rows = (group, items) => items.map((i) => this.cost(t, group, i, data.currency));
      return [
        [`Total to ${data.day}`, rows("total", [{ name: "All projects", ...data.total }])],
        ["By service", rows("service", data.services)],
        ["By project", rows("project", data.projects)],
      ];
    }
    if (this.list === "needs")
      return [
        ["New this week", data.needs.filter(isNew).map((i) => this.handoff(t, i))],
        ["Older", data.needs.filter((i) => !isNew(i)).map((i) => this.handoff(t, i))],
      ];
    if (this.list === "delivery") {
      const several = new Set(data.map((w) => w.repo)).size > 1;
      const rows = (broken) =>
        data.filter((w) => w.broken === broken).map((w) => this.workflow(t, w, several));
      return [
        ["Broken", rows(true)],
        ["Passing", rows(false)],
      ];
    }
    return [
      ["Active initiatives", data.initiatives.map((i) => this.initiative(t, i))],
      ["My projects", data.projects.map((p) => this.project(t, p))],
      ["My issues", data.issues.map((i) => this.issue(t, i))],
    ];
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
          .when(this.list !== "cost", (el) => el.child(`${rows.length}`)),
      )
      .children(rows);
  }

  render() {
    const { title, source, site } = PANEL[this.list];
    shared(`${source}.at`); // the tab bar bumps this after each read
    const t = theme();
    const {
      data = null,
      error = null,
      busy = false,
      refresh,
    } = globalThis[Symbol.for(source)] ?? {};
    return v_flex()
      .id(this.list)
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
        el.child(div().px(14).pb(8).text_color(t.blocked).child(`${site}: ${error}`)),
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
          .children(
            data ? this.sections(t, data).map(([name, rows]) => this.section(t, name, rows)) : [],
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
