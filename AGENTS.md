# Agent Instructions

## Structure

- Public repo: keep employer names, private repo names, and account identifiers
  out of `agents/AGENTS.md` and all configs.
- Keep `[tools]` in `mise.toml` (not `mise/conf.d/`) so `mise.lock` stays at
  the repo root.
- Put topic config (`[vars]`, `[dotfiles]`, `[bootstrap.*]`,
  `[tasks."<topic>:*"]`) in `mise/conf.d/<topic>.toml` (loaded alphabetically
  before `mise.toml`) and topic files in `<topic>/`. Never add
  `<topic>/mise.toml`.
- Keep dependencies one-way (`mise/conf.d/<topic>.toml` -> `<topic>/`): pass
  `[vars]` via task `env = { ... }`, and read only env vars in `<topic>/`
  scripts. Only `tasks/bump.sh` reads or writes `mise/conf.d/*.toml`.
- `~/.config/mise/conf.d` symlinks to `mise/conf.d/`. `mise` resolves relative
  paths against `config_path.parent()` without canonicalizing symlinks, so
  `../../<topic>/` works only inside `mise/conf.d/*.toml`.
- `env.sh` is sourced by `mise`, KDE (`~/.config/plasma-workspace/env/`), and
  login shells (`~/.profile`): keep it POSIX `sh`.
- Write executable scripts in `bash` (ADR-0014); `mise run check` fails on `fish`.
- Store runtime builds, source trees, archives, and model weights in
  `~/.local/share/odsod/machine/data/`, never in the repo.
- `[bootstrap.services]` manages system units and, with `scope = "user"`, user
  units that a package installs. It runs before `[dotfiles]`, so set up user
  units linked from this repo with `systemctl --user` in setup tasks.
- Set `replace = true` on `[bootstrap.files]` entries that replace symlinks or
  package-owned files.
- System files: declare them in `[bootstrap.files]`, and put a command that must
  follow a change in `on_change`. For a file on one host only, use
  `template = true`, `remove_empty = true`, and an `if` on
  `bootstrap.host.hostname`. Never write compare-and-`tee` scripts.

## Provisioning

- Full convergence: `mise run apply` runs `mise bootstrap --yes`,
  `mise reshim`, and `mise run clean` (`mise prune` removes unselected tool
  versions). Use `./bootstrap.sh` on a fresh machine.
- `apply` must apply the whole repo and stay idempotent: add every setup task
  to `[tasks.bootstrap]` `depends`, and keep reruns side-effect free (no
  restarts without a change). `tasks/check-apply.sh` (in `mise run check`)
  fails on a task that apply does not run; list only maintenance tasks there.
- Tool versions come from `mise.lock` through the
  `~/.config/mise/mise.lock` link; without it a host keeps whatever it has.
- Check edits with `mise run check` (`mise run fmt` formats). Inspect state:
  `mise bootstrap status --missing`, `mise bootstrap plan`, or
  `mise bootstrap --dry-run`.
- Host packages: `[bootstrap.packages]` installs missing packages only
  (`"latest"` accepts any installed version, so `apply` never upgrades them).
  Upgrade via KDE Discover, `sudo dnf upgrade`, or
  `mise bootstrap packages upgrade`.
- App-owned config: use `merge = "missing"` in `[dotfiles]`, not a symlink.
  The repo seeds missing keys at any depth; the app owns them after. To push a
  changed default, delete the live key and run `mise dot apply`. Copy wanted
  app edits into the repo by hand (never workspace paths or auth state).
- Tool links: `tools:link` (`tasks/link-tools.sh`) links binaries and
  extensions to selected versions on every apply. Never link from a
  `postinstall` hook (it follows the last install, which may be an older pin
  from another workspace).
- Overwritten dotfile symlinks: copy wanted changes into the repo before
  running `mise bootstrap --force-dotfiles` (it moves replaced files to
  `dotfiles-backups/` in the mise state dir).

## Version Bumping

- `mise run bump [<name>] [--dry-run]`: runs `mise upgrade --bump`
  (aborts on open PRs on `origin`), updates pins in `mise/conf.d/*.toml`,
  `mise.lock`, and `neovim/nvim-pack-lock.json`, then runs `mise audit`. Does
  not apply changes.
- Cooldown (ADR-0015): `minimum_release_age` holds releases back;
  `minimum_release_age_excludes` lists the day-one tools. Take one urgent
  release with `mise upgrade --bump --minimum-release-age 0s <tool>`.
- Neovim plugins: `bump` applies the same cooldown to
  `nvim-pack-lock.json`; `neovim:setup` (run by `apply`) checks out the pins.
- Upstream global skills: declare them in `[skills]` in `mise.toml` (pinned in
  `mise.lock`; a full `bump` upgrades them). `agents:sync-skills` (run by
  `apply`) links them into `agents/skills/`; mise keeps those links out of git
  via `.git/info/exclude`. Never vendor upstream skills or run `npx skills`.
- After bumping: run `mise run apply`; verify `mise bootstrap --dry-run` has
  no pending work and GPU `/health` answers on `127.0.0.1:8178` and
  `127.0.0.1:8179`. Check the upstream watch lists beside bumped tools in
  `mise.toml`.
- `mise` upgrade: read release notes
  (`defuddle parse https://github.com/jdx/mise/releases/tag/v<version> --md`),
  adopt simplifying features, run `mise upgrade aqua:jdx/mise`, then
  `mise lock --global --upgrade` and `mise install` (`--global` required: this
  repo is the global config; `[skills]` needs lockfile format 6).
- `gh-stack`: pinned in `mise.lock` and symlinked by `tools:link` to
  `~/.local/share/gh/extensions/gh-stack`. Never run
  `gh extension install github/gh-stack` (the two writers fight).
- Upstream skills that fight mise (own installs or self-updates): patch them
  with `patches` in `[skills]` (files in `agents/patches/`, `git diff` paths
  relative to the skill). A bump fails when a patch stops applying: refresh it.
- Desktop apps: pin RPM-only apps in `[vars]` in `mise/conf.d/<app>.toml`; use
  `http:` tools in `mise.toml` for direct downloads.
- odsod-daemon: the `odsod/daemon` repo owns the daemon, its global
  shortcuts and their KWin script. `daemon:setup [ref]` (`daemon/setup.sh`,
  run by `apply`) installs it at `main` and runs `odsodctl install`.
- GPU inference servers (whisper-server, llama-server): the `odsod/daemon`
  repo owns them (ADR-0023, `odsodctl inference setup`). This repo only
  installs their ROCm build packages on the desktop (`rocm:setup`).

## Herdr

- Herdr core (`http:herdr-core`): `herdr:setup-core` links `hc` and
  `herdr-core` in `~/.local/bin` to the pinned build and warns on a stale core.
  Restart by hand at a safe point with `hc server restart` (terminals survive;
  streams reattach).
- Herdr app (`http:herdr-app`): `mise` owns updates. `env.sh` sets
  `HERDR_APP_NO_UPDATE=1`, so the app never stages an update beside the mise
  install. Bump with `mise upgrade http:herdr-app`, then restart the app.
- Herdr mods: shipped mods and layouts overwrite on app start. Patch only
  mods that `layouts/main.json` uses, via `herdr/app/patches/<mod>.patch`
  (unified diff, `a/` and `b/` prefixes, any files in the mod) and
  `herdr/app/patches/layout.jq`. Keep hunks small: put odsod logic in sidecar
  files in `herdr/app/patches/<mod>/`, copied into the build after the patch.
  `herdr:patch-mods` (run by `herdr-patch-mods.path` on app updates; run it by
  hand after editing patches) rebuilds `odsod-<mod>` and
  `layouts/odsod-main.json`, and removes `odsod-*` builds with no patch. A
  failed patch, a patch for a mod the layout no longer uses, or a `layout.jq`
  that changes nothing keeps the last good build and sends a desktop
  notification.

- Top bar panels (ADR-0016): `herdr/app/panels/panels.json` lists them in the
  order of the bar. To add one, add an entry there, a reader
  `herdr/app/panels/<id>` and an icon `<id>.svg`, then run
  `mise run herdr:patch-mods`. An entry can name a shared `reader` or its own
  `mod`. Give each topic one panel that answers one question, and keep it gray
  when nothing is wrong.
- Panel settings: put a value in `env` in `panels.json` only when the owner tunes
  it or readers share it. Readers find project and billing account IDs: keep
  those out of this repo. Each host needs its own `linear auth login`,
  `gcloud auth login` and `hog auth login` (PostHog; run it outside a repo,
  because it writes `posthog.json`).
- Panel readers: run one by hand with `herdr-app-panel <reader>`. It prints
  `{bar, say, sections}` and fails with a message on stderr when it cannot tell;
  shared code is in `herdr/app/panels/lib/`. Tones are theme colors, see the color policy.
  - `bar`: `[{text, tone}]`, the numbers. `say`: the tooltip.
  - `sections`: `[{name, rows, plain}]`; `plain` hides the number of rows.
  - Row: `{id, mark: [sign, tone], name, quiet, facts, body, rows, url, site}`,
    and at the right `runs` (booleans), `chart` (numbers) or `cells`
    (`[[amount, change]]`). A fact is a text or `{text, tone, bold}`.
  - `body`: parts with `line` (facts), `small`, `link: {text, url}`, `cells`,
    `text`, `tone`, `md` (Markdown) or `chart` with `strong` (first bar that
    stands out).
- Color policy, for rows and the bar: a color tells the state of a thing, never its
  age (show the age as text).
  - Red (`blocked`): broken, or stuck until someone acts.
  - Yellow (`working`): not finished. It waits for someone, or it is in progress.
  - Green (`idle`): ready for the owner's last click.
  - Gray (`muted`, `dim`): nothing to do. Use it for all other text, not white
    (`foreground`): only a hover turns white.
  - In the bar, red and yellow only mark what needs the owner to act or decide. So
    a pull request in the merge queue is yellow in its row and gray in the bar.
  - The usage bar at the bottom stays gray and white, with white for what needs
    attention: local work is less urgent than production.
- Pull requests: the `prs` mod draws its own panels, because it reviews and
  merges. Keep panel text out of `shared()` (it goes to disk).
- Usage status bar: `herdr/app-usage` reads each agent's plan limits (add new
  agents there), and the `usage` mod draws them. After an edit to a mod in
  `herdr/app/mods/`, run `touch -h ~/.config/herdr-app/mods/<mod>/main.js`: the
  app does not see changes behind the symlink. The `prs` mod is copied, because
  Herdr refuses its imports through links: run
  `mise dot apply --yes ~/.config/herdr-app/mods/prs`.

## Machine Agent

- Each machine runs a `machine` agent (terminal, tab, and space `machine` in
  this original checkout). Address it via `hc send`/`hc get` as `machine`
  locally or `<host>/machine` remotely. Start or repair it any time with
  `herdr-machine-agent`. No leader exists: the Herdr cores and this repo hold
  all state.
- Vault agents (`brain`, `house`, `company`) follow the same scheme in their
  original checkouts: `herdr-machine-agent --agent <name>` starts or repairs
  one (clones a missing vault). The prefix toggles them (`m`, `b`, `o`, `c`),
  and the sidebar lists them under each machine's row.
- Work in this original checkout: edit here, ship PRs from a change on `main`,
  and run `mise run apply` from here (other agents may use workspaces for
  parallel work).
- Manage this machine. Reach remote machines (`hc exec --on <host>`,
  `hc file ... --on <host>`) when asked, or to sync them to `main@origin` after
  your merge (`apply` is idempotent; offline machines catch up later).
- Treat this repo as the only memory; commit lasting rules here. Read live
  state (`herdr-app ls`, `hc ls`, `hc machine ls`, `jj workspace list`) instead
  of assuming it.
- Delegate long reads, builds, and edits to child agents (`hc --skill`) and ask
  for short reports.

## Docs

- `docs/adr/`: architecture principles (the why).
- `docs/prd/`: user features (what the owner observes).
- `AGENTS.md` holds the how; ADRs hold the why. Never repeat a rule across both.
- Read `docs/AGENTS.md` for the format and lifecycle before you write or edit a
  doc.
