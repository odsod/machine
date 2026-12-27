#!/usr/bin/env bash
set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"

remote_url="$(git -C "$REPO_DIR" config --get remote.origin.url || true)"
REPO="$(printf '%s' "$remote_url" | sed 's#.*github\.com[:/]##; s#\.git$##')"
if [[ ! "$REPO" =~ ^[^/:]+/[^/]+$ ]]; then
  echo "Aborting: cannot read a GitHub owner/repo from remote.origin.url." >&2
  exit 1
fi

if ! open_prs="$(gh pr list --state open "--repo=$REPO" 2>&1)"; then
  echo "Aborting: cannot list open PRs on $REPO:" >&2
  # shellcheck disable=SC2001
  echo "$open_prs" | sed 's/^/  /' >&2
  exit 1
fi
if [ -n "$open_prs" ]; then
  echo "Aborting: unmerged PRs on $REPO:" >&2
  # shellcheck disable=SC2001
  echo "$open_prs" | sed 's/^/  /' >&2
  echo 'Merge or close them first. Rebase onto the fresh trunk, then rerun:' >&2
  echo '  jj git fetch --remote origin && jj rebase -o main@origin' >&2
  exit 1
fi

dry_run=0
targets=()

while [ $# -gt 0 ]; do
  case "$1" in
  -n | --dry-run)
    dry_run=1
    shift
    ;;
  -h | --help)
    echo "Usage: mise run bump [OPTIONS] [TARGETS...]"
    echo
    echo "Upgrades [tools] and bumps every self-managed pin."
    echo "Run: mise run apply"
    echo
    echo "Options:"
    echo "  -n, --dry-run  Preview bumps without changing files"
    echo "  -h, --help     Show this help message"
    echo
    echo "Targets: neovim, yaak, slack, zoom, endpoint-verification"
    exit 0
    ;;
  -*)
    echo "Unknown option: $1" >&2
    exit 1
    ;;
  *)
    targets+=("$1")
    shift
    ;;
  esac
done

# No targets means a full bump: every pin, the Neovim plugin lock, and the mise-managed [tools]. An explicit target bumps
# only that pin.
tools=1
if [ ${#targets[@]} -gt 0 ]; then
  tools=0
else
  targets=(neovim yaak slack zoom endpoint-verification)
fi

# A bump that starts on an empty, undescribed jj change ends by describing it
# with every bumped version. Snapshot the lockfiles to diff against at the end.
describe=0
if [ "$dry_run" -eq 0 ] && [ -d "$REPO_DIR/.jj" ] &&
  [ "$(jj -R "$REPO_DIR" log -r @ --no-graph -T 'empty && description == ""')" = true ]; then
  describe=1
  snapshot="$(mktemp -d)"
  trap 'rm -rf "$snapshot"' EXIT
  cp "$REPO_DIR/mise.lock" "$REPO_DIR/neovim/nvim-pack-lock.json" "$snapshot/"
fi
pin_changes=()

# 1. mise-managed tools. `--bump` moves the runtime major prefixes too, which is
# the point of a full bump.
tools_changed=0
if [ "$tools" -eq 1 ]; then
  if [ "$dry_run" -eq 1 ]; then
    echo "[bump] Tools that would be upgraded:"
    mise upgrade --bump --dry-run
  else
    before="$(git -C "$REPO_DIR" hash-object mise.lock mise.toml)"
    echo "[bump] Upgrading mise tools..."
    (cd "$REPO_DIR" && mise upgrade --bump)
    after="$(git -C "$REPO_DIR" hash-object mise.lock mise.toml)"
    [ "$before" = "$after" ] || tools_changed=1
  fi
fi

# Self-managed pins live in topic fragments under mise/conf.d/. Return the file
# that defines the named pin.
pin_file() {
  case "$1" in
  slack | zoom | yaak | endpoint-verification)
    echo "$REPO_DIR/mise/conf.d/$1.toml"
    ;;
  *)
    echo "Unknown pin: $1" >&2
    return 1
    ;;
  esac
}

gh_tag() {
  gh api "repos/$1/releases/latest" --jq '.tag_name' 2>/dev/null |
    grep -oP '^v?\K[0-9][0-9.]*$'
}

redirect_location() {
  curl -sI --max-time 20 "$1" 2>/dev/null | tr -d '\r' | grep -i '^location:' | tail -1
}

check_url() {
  local url="$1"
  curl -sI -f -L --max-time 15 "$url" >/dev/null 2>&1
}

# Move each locked plugin to the newest default-branch commit that passes the
# mise cooldown (ADR-0015), and print one "name old -> new" line per move. The
# age comes from GitHub's push log, because a commit's own date can be forged.
# Never move a plugin back: a pin can be newer than the cutoff. With "dry",
# leave the lockfile alone.
neovim_pack_bump() {
  python3 - "$REPO_DIR/neovim/nvim-pack-lock.json" "$(mise settings get minimum_release_age)" "$1" <<'PY'
import datetime, json, re, subprocess, sys

path, age, mode = sys.argv[1:]
days = re.fullmatch(r"(\d+)d", age)
if not days:
    sys.exit(f"  minimum_release_age must be in days, got {age}")
now = datetime.datetime.now(datetime.timezone.utc)
cutoff = (now - datetime.timedelta(days=int(days[1]))).strftime("%Y-%m-%dT%H:%M:%SZ")


def api(endpoint):
    out = subprocess.run(["gh", "api", endpoint], check=True, stdout=subprocess.PIPE)
    return json.loads(out.stdout)


with open(path) as f:
    lock = json.load(f)
for name, spec in sorted(lock["plugins"].items()):
    repo = f"repos/{spec['src'].removeprefix('https://github.com/')}"
    branch = api(repo)["default_branch"]
    pushes = api(f"{repo}/activity?ref=refs/heads/{branch}&per_page=100")
    target = next((p["after"] for p in pushes if p["timestamp"] <= cutoff), None)
    if target is None:
        sys.exit(f"  {name}: no push older than {age} in the last 100")
    if target == spec["rev"]:
        continue
    status = api(f"{repo}/compare/{spec['rev']}...{target}")["status"]
    if status == "ahead":
        print(f"  {name}: {spec['rev'][:12]} -> {target[:12]}")
        spec["rev"] = target
    elif status != "behind":
        sys.exit(f"  {name}: the locked commit left {branch}; check the plugin by hand")
if mode != "dry":
    with open(path, "w") as f:
        f.write(json.dumps(lock, indent=2, sort_keys=True) + "\n")
PY
}

bump_neovim() {
  local moved
  moved="$(neovim_pack_bump "$([ "$dry_run" -eq 1 ] && echo dry || echo write)")"
  if [ -z "$moved" ]; then
    echo "[bump] neovim: plugins up to date"
    return 0
  fi
  echo "[bump] neovim: plugin pins:"
  printf '%s\n' "$moved"
  changed_count=$((changed_count + 1))
}

changed_count=0

bump_target() {
  local name="$1"
  if [ "$name" = neovim ]; then
    bump_neovim
    return 0
  fi
  local pinned=""
  local latest=""
  local check_target_url=""

  case "$name" in
  yaak)
    pinned="$(sed -n 's/^yaak_version = "\(.*\)"$/\1/p' "$(pin_file yaak)")"
    latest="$(gh_tag mountain-loop/yaak)"
    check_target_url="https://github.com/mountain-loop/yaak/releases/download/v${latest}/yaak-${latest}-1.x86_64.rpm"
    ;;
  slack)
    pinned="$(sed -n 's/^slack_version = "\(.*\)"$/\1/p' "$(pin_file slack)")"
    latest="$(curl -s --max-time 20 https://slack.com/release-notes/linux/rss 2>/dev/null |
      grep -oP '<title>Slack \K[0-9][0-9.]*' | head -1)"
    check_target_url="https://downloads.slack-edge.com/desktop-releases/linux/x64/${latest}/slack-${latest}-0.1.el8.x86_64.rpm"
    ;;
  zoom)
    pinned="$(sed -n 's/^zoom_version = "\(.*\)"$/\1/p' "$(pin_file zoom)")"
    latest="$(redirect_location https://zoom.us/client/latest/zoom_x86_64.rpm |
      grep -oP '/prod/\K[0-9][0-9.]*')"
    check_target_url="https://zoom.us/client/${latest}/zoom_x86_64.rpm"
    ;;
  endpoint-verification)
    pinned="$(sed -n 's/^endpoint_verification_version = "\(.*\)"$/\1/p' "$(pin_file endpoint-verification)")"
    local ev_info
    ev_info="$(mise run --output interleave --quiet endpoint-verification:discover)"
    latest="$(echo "$ev_info" | sed -n 's/^endpoint_verification_version = "\(.*\)"$/\1/p')"
    local ev_deb
    ev_deb="$(echo "$ev_info" | sed -n 's/^endpoint_verification_deb = "\(.*\)"$/\1/p')"
    local ev_sha256
    ev_sha256="$(echo "$ev_info" | sed -n 's/^endpoint_verification_sha256 = "\(.*\)"$/\1/p')"
    if [ -n "$ev_deb" ]; then
      check_target_url="https://packages.cloud.google.com/apt/${ev_deb}"
    fi
    ;;
  *)
    echo "Unknown target: $name" >&2
    return 1
    ;;
  esac

  if [ -z "$latest" ] || [ "$latest" = "UNKNOWN" ]; then
    echo "[bump] $name: could not discover latest version" >&2
    return 1
  fi

  if [ "$pinned" = "$latest" ]; then
    echo "[bump] $name: $pinned is up to date"
    return 0
  fi

  if [ -n "$check_target_url" ]; then
    if ! check_url "$check_target_url"; then
      echo "[bump] $name: pre-flight check failed for $check_target_url" >&2
      return 1
    fi
  fi

  echo "[bump] $name: $pinned -> $latest"
  pin_changes+=("$name: $pinned -> $latest")
  if [ "$dry_run" -eq 1 ]; then
    changed_count=$((changed_count + 1))
    return 0
  fi

  case "$name" in
  yaak)
    sed -i "s/^yaak_version = \".*\"/yaak_version = \"$latest\"/" "$(pin_file yaak)"
    ;;
  slack)
    sed -i "s/^slack_version = \".*\"/slack_version = \"$latest\"/" "$(pin_file slack)"
    ;;
  zoom)
    sed -i "s/^zoom_version = \".*\"/zoom_version = \"$latest\"/" "$(pin_file zoom)"
    ;;
  endpoint-verification)
    sed -i "s|^endpoint_verification_version = \".*\"|endpoint_verification_version = \"$latest\"|" "$(pin_file endpoint-verification)"
    sed -i "s|^endpoint_verification_deb = \".*\"|endpoint_verification_deb = \"$ev_deb\"|" "$(pin_file endpoint-verification)"
    sed -i "s|^endpoint_verification_sha256 = \".*\"|endpoint_verification_sha256 = \"$ev_sha256\"|" "$(pin_file endpoint-verification)"
    ;;
  esac

  changed_count=$((changed_count + 1))
}

for target in "${targets[@]}"; do
  bump_target "$target"
done

if [ "$dry_run" -eq 1 ]; then
  echo "[bump] Dry run complete. $changed_count targets would be bumped."
  exit 0
fi

# Known vulnerabilities in the selected tools: the cooldown can hold back their
# fixes (ADR-0015). mise audit exits 1 on any finding.
if [ "$tools" -eq 1 ]; then
  echo "[bump] Auditing tools..."
  (cd "$REPO_DIR" && mise audit) || echo "[bump] The audit has findings or failed; see above." >&2
fi

if [ "$changed_count" -eq 0 ] && [ "$tools_changed" -eq 0 ]; then
  echo "[bump] Everything up to date."
  exit 0
fi

# Print one "name: old -> new" line per mise tool and Neovim plugin that changed
# between the snapshot and the working copy.
lock_changes() {
  python3 - "$snapshot" "$REPO_DIR" <<'PY'
import json, sys, tomllib

old_dir, repo = sys.argv[1], sys.argv[2]

def tools(path):
    with open(path, "rb") as f:
        lock = tomllib.load(f).get("tools", {})
    return {name: ", ".join(sorted(e["version"] for e in entries)) for name, entries in lock.items()}

def plugins(path):
    with open(path) as f:
        return {name: spec["rev"][:12] for name, spec in json.load(f)["plugins"].items()}

for old, new in [
    (tools(f"{old_dir}/mise.lock"), tools(f"{repo}/mise.lock")),
    (plugins(f"{old_dir}/nvim-pack-lock.json"), plugins(f"{repo}/neovim/nvim-pack-lock.json")),
]:
    for name in sorted(old.keys() | new.keys()):
        if old.get(name) != new.get(name):
            print(f"{name}: {old.get(name, 'none')} -> {new.get(name, 'none')}")
PY
}

if [ "$describe" -eq 1 ]; then
  message="feat: bump deps"$'\n'
  while IFS= read -r line; do
    [ -n "$line" ] && message+=$'\n'"- $line"
  done < <(
    lock_changes
    printf '%s\n' "${pin_changes[@]}"
  )
  jj -R "$REPO_DIR" describe -r @ -m "$message"
  echo "[bump] Described @:"
  # shellcheck disable=SC2001
  echo "$message" | sed 's/^/  /'
fi

echo "[bump] Versions bumped. Run: mise run apply"
