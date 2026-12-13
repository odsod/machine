---
name: agent-browser
description: "Drive the shared AgentBrowser Chrome with agent-browser for interactive or logged-in sites: sessions, user handoffs (BankID, CAPTCHA, choices), switching to the browser on another host, and recovering hung sessions. Use before any agent-browser command, or when the user asks to use the browser on another machine."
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
- The session daemon runs one command at a time. Wrap each call in
  `timeout 20`, and never run two calls on one session at once. Never use a
  long `wait`: it stalls every later call.
- When done, run `tab close`, then `close`.
- Attach fails: run `agent-browser-chrome start`, then retry.

## Hand off to the user

BankID, CAPTCHA, or a choice:

1. Run `agent-browser-chrome attention --session "$s" --message "<what to do>"`
   and say it in chat too.
2. Poll in one loop until the URL changes:
   `timeout 15 agent-browser --session "$s" get url`, then `sleep 5`.

## Other host

- A session starts on your host's browser.
- User says "use my laptop browser": run
  `agent-browser-chrome use <host> --session "$s"` (`<host>` from
  `hc machine ls`; `hostname` to come back). It moves the current URL to a new
  tab there, and `attention` notifies on that host.
- After `close`, the next session starts on your host again. Run `use` again.

## Hung session

Symptoms: no reply, or `os error 11`.

1. `kill -9` the pid in `$XDG_RUNTIME_DIR/agent-browser/$s.pid`, then `rm`
   that dir's `$s.*` files to free the pinned tab.
2. Make a new session id and attach with `--cdp <port>`: 9223 for your host,
   or the `-L` port in `systemctl --user cat agent-browser-forward-<host>`.
3. Run `tab <tN>` to go back to the page.

## Gotchas

- `find ... --name` matches substrings ("Male" hits "Female"): pass `--exact`.
- ARIA comboboxes are not `<select>`: click the combobox, then
  `find role option click --name <x> --exact`.
