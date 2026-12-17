#!/bin/sh
# Sync this repo with the live Herdr folder (default ~/.config/herdr-app).
#
#   ./sync.sh             repo -> live: tracked files, this OS's keys, merged settings
#   ./sync.sh --reverse   live -> repo: keys.json and the tracked mod folders
#
# HERDR_APP_DIR overrides the live folder. Needs sh, uname, cp, cmp, find and python3.
set -eu

mode=forward
case "${1:-}" in
  "") ;;
  --reverse) mode=reverse ;;
  *)
    echo "usage: sync.sh [--reverse]" >&2
    exit 2
    ;;
esac

case "$(uname -s)" in
  Darwin) os=macos ;;
  Linux) os=linux ;;
  *)
    echo "sync.sh: unsupported OS '$(uname -s)' (need Darwin or Linux); nothing changed" >&2
    exit 1
    ;;
esac

repo=$(cd "$(dirname "$0")" && pwd)
live=${HERDR_APP_DIR:-$HOME/.config/herdr-app}
keys_src="keys.$os.json"
backup=""
tmp=$(mktemp -d "${TMPDIR:-/tmp}/herdr-sync.XXXXXX")
trap 'rm -rf "$tmp"' EXIT

[ -d "$live" ] || { echo "sync.sh: live folder $live not found" >&2; exit 1; }

# Copy $1 to $2 when they differ; report as $3. Forward mode backs up the
# live file ($2) before replacing it.
copy_file() {
  src=$1 dst=$2 rel=$3
  if [ -f "$dst" ]; then
    cmp -s "$src" "$dst" && return 0
    verb=updated
    back_up "$dst" "$rel"
  else
    verb=added
  fi
  mkdir -p "$(dirname "$dst")"
  cp "$src" "$dst"
  echo "$verb  $rel"
}

back_up() {
  [ "$mode" = forward ] || return 0
  if [ -z "$backup" ]; then
    backup="$live/backups/sync-$(date +%Y%m%d-%H%M%S)-$$"
    mkdir -p "$backup"
  fi
  mkdir -p "$(dirname "$backup/$2")"
  cp -p "$1" "$backup/$2"
}

# Files under tracked mod folders: one relative path per line. Paths the repo's
# .gitignore ignores (Herdr's generated gpui-kit.d.ts, jsconfig.json) are skipped.
list_files() {
  (cd "$1" && for d in $mod_names; do
    [ -d "mods/$d" ] && find "mods/$d" -type f ! -name .DS_Store
  done | sort) > "$tmp/all-files"
  if git -C "$repo" rev-parse --git-dir > /dev/null 2>&1; then
    git -C "$repo" check-ignore --stdin < "$tmp/all-files" > "$tmp/ignored-files" || true
    grep -vxF -f "$tmp/ignored-files" "$tmp/all-files" || true
  else
    cat "$tmp/all-files"
  fi
}

mod_names=$(cd "$repo/mods" && for d in */; do printf '%s\n' "${d%/}"; done)

if [ "$mode" = reverse ]; then
  [ -f "$live/keys.json" ] || { echo "sync.sh: $live/keys.json not found" >&2; exit 1; }
  copy_file "$live/keys.json" "$repo/$keys_src" "$keys_src"
  list_files "$live" > "$tmp/live-files"
  while IFS= read -r rel; do
    copy_file "$live/$rel" "$repo/$rel" "$rel"
  done < "$tmp/live-files"
  exit 0
fi

[ -f "$repo/$keys_src" ] || { echo "sync.sh: $keys_src missing in repo" >&2; exit 1; }

# Settings first, so an invalid live file stops the run before anything is written.
# Exit 10 means the merge changed something; any other failure is an error.
settings_status=0
python3 -I - "$repo/settings.json" "$live/settings.json" "$tmp/settings.json" <<'PY' || settings_status=$?
import json, os, sys

repo_path, live_path, out_path = sys.argv[1:4]

def merge(base, shared):
    for key, value in shared.items():
        if isinstance(value, dict) and isinstance(base.get(key), dict):
            merge(base[key], value)
        else:
            base[key] = value
    return base

with open(repo_path) as f:
    shared = json.load(f)
live = {}
if os.path.exists(live_path):
    try:
        with open(live_path) as f:
            live = json.load(f)
    except ValueError as err:
        sys.exit("sync.sh: live settings.json is not valid JSON: %s" % err)
merged = merge(json.loads(json.dumps(live)), shared)
with open(out_path, "w") as f:
    json.dump(merged, f, indent=2, ensure_ascii=False)
    f.write("\n")
sys.exit(0 if merged == live else 10)
PY
case "$settings_status" in
  0 | 10) ;;
  *) exit 1 ;;
esac

copy_file "$repo/$keys_src" "$live/keys.json" "keys.json"
for rel in programs.json themes/github-dark.json layouts/better-main.json; do
  copy_file "$repo/$rel" "$live/$rel" "$rel"
done
list_files "$repo" > "$tmp/repo-files"
while IFS= read -r rel; do
  copy_file "$repo/$rel" "$live/$rel" "$rel"
done < "$tmp/repo-files"
[ "$settings_status" = 10 ] && copy_file "$tmp/settings.json" "$live/settings.json" "settings.json"

# Live files the repo no longer has: listed, never deleted.
list_files "$live" > "$tmp/live-files"
first=1
while IFS= read -r rel; do
  grep -qxF "$rel" "$tmp/repo-files" && continue
  [ "$first" = 1 ] && echo "live files the repo no longer has (not deleted):"
  first=0
  echo "  $rel"
done < "$tmp/live-files"

[ -z "$backup" ] || echo "backup: $backup"
exit 0
