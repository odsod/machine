// An open row's review: the diff, comments on its lines, and the review
// that sends them. Nothing reaches GitHub before Submit; drafts stay in memory.
import { div, svg } from "gpui-kit";
import { h_flex, v_flex, Textarea, TextareaState } from "gpui-base";
import { exec, settings } from "herdr";
import { missing, newDraft, payload, rows, sameLine, setComment } from "./diff.js";

const FILES = 100; // one page of GitHub's file list
const ROWS = 1500; // per file

const VERDICTS = [
  ["COMMENT", "Comment"],
  ["APPROVE", "Approve"],
  ["REQUEST_CHANGES", "Request changes"],
];

const READ = `set -e
sha=$(gh api "repos/$1/pulls/$2" --jq .head.sha)
gh api "repos/$1/pulls/$2/files?per_page=${FILES}" --jq "{sha: \\"$sha\\", files: [.[] | {path: .filename, from: .previous_filename, status, added: .additions, removed: .deletions, patch}]}"`;
const SEND = `printf %s "$3" | gh api -X POST "repos/$1/pulls/$2/reviews" --input - --jq .state`;

async function sh(script, ...args) {
  const r = await exec("sh", ["-c", script, "sh", ...args], { timeout: 60000 });
  if (r.code !== 0) throw new Error(r.stderr.trim().split("\n")[0] || `exit ${r.code}`);
  return r.stdout;
}

const drafts = (globalThis[Symbol.for("odsod.prs.drafts")] ??= new Map());

export class Review {
  constructor(pr, cx, own, sent) {
    this.own = own; // GitHub takes only comments on one's own PR
    this.pr = pr;
    this.sent = sent; // called after GitHub took the review
    this.files = null;
    this.error = null;
    this.busy = false;
    this.editing = null; // the line with an open comment box
    if (!drafts.has(pr.id)) drafts.set(pr.id, newDraft());
    this.draft = drafts.get(pr.id);
    if (own) this.draft.verdict = "COMMENT";
    this.body = TextareaState.new({
      placeholder: "Leave a review comment",
      value: this.draft.body,
      rows: 3,
    });
    this.body.on("change", (_e, cx) => {
      this.draft.body = this.body.value();
      cx.notify();
    });
    this.note = null; // the comment box's text state
    this.load(cx);
  }

  close() {
    this.closed = true;
    this.body.release();
    this.note?.release();
  }

  load(cx) {
    cx.spawn(async (cx) => {
      try {
        const { sha, files } = JSON.parse(await sh(READ, this.pr.repo, `${this.pr.number}`));
        this.sha = sha;
        this.files = files.map((f) => ({
          ...f,
          open: false,
          rows: f.patch ? rows(f.patch) : null,
        }));
      } catch (e) {
        this.error = `Cannot read the diff: ${e.message ?? e}`;
      }
      if (!this.closed) cx.notify();
    });
  }

  edit(at, cx) {
    this.note?.release();
    this.note = null;
    this.editing = at;
    if (at) {
      const old = this.draft.comments.find((c) => sameLine(c, at));
      this.note = TextareaState.new({
        placeholder: "Comment on this line",
        value: old?.body ?? "",
        rows: 3,
      });
      this.note.focus();
    }
    cx.notify();
  }

  submit(cx) {
    if (this.busy || !this.sha || missing(this.draft)) return;
    this.busy = true;
    this.error = null;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const body = JSON.stringify(payload(this.draft, this.sha));
        await sh(SEND, this.pr.repo, `${this.pr.number}`, body);
        drafts.delete(this.pr.id);
        this.sent(cx);
      } catch (e) {
        this.error = `Not sent: ${e.message ?? e}`; // the draft stays
      }
      this.busy = false;
      if (!this.closed) cx.notify();
    });
  }

  button(t, id, text, on, action) {
    return div()
      .id(id)
      .px(10)
      .py(4)
      .rounded(6)
      .border_1()
      .border_color(on ? t.muted : t.border)
      .text_color(on ? t.foreground : t.muted)
      .cursor_pointer()
      .hover((s) => s.bg(t.hover))
      .on_click(action)
      .child(text);
  }

  box(t, state) {
    return div()
      .w_full()
      .p(8)
      .rounded(6)
      .border_1()
      .border_color(t.border)
      .bg(t.background)
      .cursor_text()
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
      .child(Textarea.new(state).w_full());
  }

  editor(t) {
    const at = this.editing;
    return v_flex()
      .p(8)
      .gap(6)
      .bg(t.surface)
      .child(this.box(t, this.note))
      .child(
        h_flex()
          .gap(6)
          .child(
            this.button(t, "note-save", "Add to review", true, (_e, cx) => {
              setComment(this.draft, at, this.note.value());
              this.edit(null, cx);
            }),
          )
          .child(this.button(t, "note-cancel", "Cancel", false, (_e, cx) => this.edit(null, cx))),
      );
  }

  line(t, file, row, i, size) {
    const at = { path: file.path, line: row.line, side: row.side };
    if (row.kind === "@")
      return div().px(8).bg(t.raised).text_color(t.dim).truncate().child(row.text);
    const comment = this.draft.comments.find((c) => sameLine(c, at));
    const tint = row.kind === "+" ? t.ansi2 : row.kind === "-" ? t.ansi1 : null;
    const code = h_flex()
      .id(`line-${file.path}-${i}`)
      .items_start()
      .gap(8)
      .when(Boolean(tint), (el) => el.bg(`${tint}18`))
      .hover((s) => s.bg(t.hover))
      .cursor_pointer()
      .on_click((_e, cx) => this.edit(at, cx))
      .child(
        div()
          .w(size * 3)
          .flex_none()
          .text_right()
          .text_color(t.dim)
          .child(`${row.line}`),
      )
      .child(
        div()
          .w(size * 0.6)
          .flex_none()
          .text_color(tint ?? t.dim)
          .child(row.kind),
      )
      .child(
        div()
          .flex_1()
          .min_w(0)
          .child(row.text || " "),
      );
    if (this.editing && sameLine(this.editing, at))
      return v_flex().child(code).child(this.editor(t));
    if (!comment) return code;
    return v_flex()
      .child(code)
      .child(
        div()
          .id(`note-${file.path}-${i}`)
          .px(12)
          .py(6)
          .bg(t.surface)
          .border_l(2)
          .border_color(t.accent)
          .cursor_pointer()
          .on_click((_e, cx) => this.edit(at, cx))
          .child(comment.body),
      );
  }

  file(t, file) {
    const size = 12;
    const notes = this.draft.comments.filter((c) => c.path === file.path).length;
    return v_flex()
      .rounded(6)
      .border_1()
      .border_color(t.border)
      .overflow_hidden()
      .child(
        h_flex()
          .id(`file-${file.path}`)
          .px(8)
          .py(5)
          .gap(8)
          .bg(t.background)
          .cursor_pointer()
          .hover((s) => s.bg(t.hover))
          .on_click((_e, cx) => {
            file.open = !file.open;
            cx.notify();
          })
          .child(
            svg(`mods/workspace-chrome/chevron-${file.open ? "down" : "right"}.svg`)
              .size(12)
              .flex_none()
              .text_color(t.dim),
          )
          .child(
            div()
              .flex_1()
              .min_w(0)
              .truncate()
              .child(file.from ? `${file.from} → ${file.path}` : file.path),
          )
          .when(notes > 0, (el) => el.child(div().text_color(t.accent).child(`${notes}`)))
          .child(div().flex_none().text_color(t.dim).child(`+${file.added} −${file.removed}`)),
      )
      .when(file.open, (el) =>
        el.child(
          v_flex()
            .bg(t.background)
            .font_family(settings().font_family ?? "monospace")
            .text_size(size)
            .children(
              file.rows
                ? file.rows.slice(0, ROWS).map((row, i) => this.line(t, file, row, i, size))
                : [div().p(8).text_color(t.dim).child("No text diff (binary, moved or too large)")],
            )
            .when((file.rows?.length ?? 0) > ROWS, (el) =>
              el.child(
                div().p(8).text_color(t.dim).child(`Only the first ${ROWS} lines are shown`),
              ),
            ),
        ),
      );
  }

  render(t) {
    const wait = missing(this.draft);
    const n = this.draft.comments.length;
    const parts = [];
    if (this.files) parts.push(...this.files.map((f) => this.file(t, f)));
    else if (!this.error) parts.push(div().text_color(t.dim).child("Loading the diff…"));
    if (this.files && this.pr.files > FILES)
      parts.push(
        div().text_color(t.working).child(`Only ${FILES} of ${this.pr.files} files are shown`),
      );
    if (this.files)
      parts.push(
        v_flex()
          .gap(8)
          .child(this.box(t, this.body))
          .child(
            h_flex()
              .gap(6)
              .flex_wrap()
              .children(
                (this.own ? [] : VERDICTS).map(([event, name]) =>
                  this.button(
                    t,
                    `verdict-${event}`,
                    name,
                    this.draft.verdict === event,
                    (_e, cx) => {
                      this.draft.verdict = this.draft.verdict === event ? null : event;
                      cx.notify();
                    },
                  ),
                ),
              )
              .child(div().flex_1())
              .child(
                div()
                  .id("review-submit")
                  .px(12)
                  .py(4)
                  .rounded(6)
                  .bg(wait || this.busy ? t.raised : t.solid)
                  .text_color(wait || this.busy ? t.dim : t.solid_foreground)
                  .when(!wait && !this.busy, (el) => el.cursor_pointer())
                  .when(Boolean(wait), (el) => el.tooltip(wait))
                  .on_click((_e, cx) => this.submit(cx))
                  .child(
                    this.busy
                      ? "Sending…"
                      : n
                        ? `Submit with ${n} line comment${n === 1 ? "" : "s"}`
                        : "Submit",
                  ),
              ),
          ),
      );
    if (this.error) parts.push(div().text_color(t.blocked).child(this.error));
    return parts;
  }
}
