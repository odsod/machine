---
name: agent-browser
description: "Drive the shared AgentBrowser Chrome with agent-browser for interactive or logged-in sites: sessions, user handoffs (BankID, CAPTCHA, choices), switching to the browser on another host. Use before any agent-browser command, or when the user asks to use the browser on another machine."
---

# Agent Browser

Each host runs one AgentBrowser Chrome (port 9223) with its own logins. You
drive it with plain `agent-browser`. Each session pins one tab. The
`launched browser` line still means it attached.

## Session

- Get an id once:
  `s="$(agent-browser session id --scope worktree --prefix <role>)"`. Pass
  `--session "$s"` on every call.
- After the first `open`, run `tab keep live`: clicks in a background tab can
  miss.
- When done, run `tab close`, then `close`.
- Attach fails: run `agent-browser-chrome start`, then retry.

## Hand off to the user

BankID, CAPTCHA, or a choice:

1. Run `agent-browser-chrome attention --session "$s" --message "<what to do>"`
   and say it in chat too.
2. Run `agent-browser --session "$s" wait --url '<glob>' --timeout 300000`.

## Other host

- A session starts on your host's browser.
- User says "use my laptop browser": run
  `agent-browser-chrome use <host> --session "$s"` (`<host>` from
  `hc machine ls`; `hostname` to come back). It moves the current URL to a new
  tab there, and `attention` notifies on that host.
- After `close`, the next session starts on your host again. Run `use` again.
