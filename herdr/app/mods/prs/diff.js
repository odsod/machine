// A pull request's diff, the review written on it, and how it merges. No
// drawing and no Herdr calls here, so node can test it.

// GitHub's patch of one file as rows: {kind, text, line, side}. `line` and
// `side` are what a review comment on that row needs; a hunk header has none.
export function rows(patch) {
  let old = 0;
  let next = 0;
  return patch.split("\n").map((text) => {
    const hunk = /^@@ -(\d+)(?:,\d+)? \+(\d+)/.exec(text);
    if (hunk) {
      old = Number(hunk[1]);
      next = Number(hunk[2]);
      return { kind: "@", text };
    }
    const kind = text[0];
    const code = text.slice(1).replaceAll("\t", "    ");
    if (kind === "-") return { kind, text: code, line: old++, side: "LEFT" };
    if (kind === "+") return { kind, text: code, line: next++, side: "RIGHT" };
    if (kind === "\\") return { kind: "@", text: text.slice(2) }; // no newline at end of file
    old++;
    return { kind: " ", text: code, line: next++, side: "RIGHT" };
  });
}

export const newDraft = () => ({ body: "", verdict: null, comments: [] });

export const sameLine = (a, b) => a.path === b.path && a.line === b.line && a.side === b.side;

// Sets the comment on a line; an empty one removes it.
export function setComment(draft, at, body) {
  draft.comments = draft.comments.filter((c) => !sameLine(c, at));
  if (body.trim())
    draft.comments.push({ path: at.path, line: at.line, side: at.side, body: body.trim() });
}

// Why the draft can't be sent yet, or null.
export function missing(draft) {
  if (!draft.verdict) return "Choose a verdict";
  if (draft.verdict !== "APPROVE" && !draft.body.trim() && !draft.comments.length)
    return "Write a comment first";
  return null;
}

export const payload = (draft, sha) => ({
  commit_id: sha,
  event: draft.verdict,
  body: draft.body.trim(),
  comments: draft.comments,
});

// What the owner can do to land their PR: {text, args, sure}. `args` go to
// `gh pr merge`, and `sure` asks for a second click. Never --admin: it would
// skip the repo's rules. The head commit must be the one the owner saw.
export function landing({ number, repo, ready, draft, merge }) {
  const target = [`${number}`, "-R", repo];
  if (merge.queued) return null;
  if (merge.auto)
    return merge.can_stop
      ? { text: "Turn off auto-merge", args: [...target, "--disable-auto"] }
      : null;
  if (draft) return null;
  const how = [...target, "--match-head-commit", merge.sha];
  if (!merge.queue) how.push(`--${merge.method}`);
  if (ready) return { text: merge.queue ? "Add to merge queue" : "Merge", args: how, sure: true };
  if (merge.can_auto) return { text: "Enable auto-merge", args: [...how, "--auto"] };
  return null;
}
