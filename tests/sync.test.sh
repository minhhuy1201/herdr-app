#!/bin/sh
# Run: sh tests/sync.test.sh
# Runs sync.sh from a throwaway copy of a tiny repo against a throwaway live
# folder, with `uname` stubbed through PATH.
set -u

src=$(cd "$(dirname "$0")/.." && pwd)
work=$(mktemp -d "${TMPDIR:-/tmp}/sync-test.XXXXXX")
trap 'rm -rf "$work"' EXIT
fails=0

check() { # check <name> <condition exit code>
  if [ "$2" -eq 0 ]; then echo "ok   $1"; else echo "FAIL $1"; fails=$((fails + 1)); fi
}
same() { cmp -s "$1" "$2"; }

mkdir -p "$work/bin"
printf '#!/bin/sh\necho "$FAKE_UNAME"\n' > "$work/bin/uname"
chmod +x "$work/bin/uname"
PATH="$work/bin:$PATH"
export PATH

new_fixture() { # builds $work/repo and $work/live fresh
  rm -rf "$work/repo" "$work/live"
  mkdir -p "$work/repo/mods/my-tabs" "$work/repo/themes" "$work/repo/layouts"
  mkdir -p "$work/live/mods/my-tabs" "$work/live/mods/files" "$work/live/data"
  cp "$src/sync.sh" "$work/repo/sync.sh"
  echo '{"global":{"mac":"1"}}' > "$work/repo/keys.macos.json"
  echo '{"global":{"linux":"1"}}' > "$work/repo/keys.linux.json"
  echo '{"theme":"github-dark","sounds":{"enabled":false}}' > "$work/repo/settings.json"
  echo '{"p":1}' > "$work/repo/programs.json"
  echo '{"t":1}' > "$work/repo/themes/github-dark.json"
  echo '{"l":1}' > "$work/repo/layouts/better-main.json"
  echo 'repo main' > "$work/repo/mods/my-tabs/main.js"
  echo 'live main' > "$work/live/mods/my-tabs/main.js"
  echo 'stale' > "$work/live/mods/my-tabs/old.js"
  echo 'herdr own' > "$work/live/mods/files/main.js"
  echo 'state' > "$work/live/view.json"
  echo '{"zoom":0.9,"updates":"off","theme":"old","sounds":{"enabled":true,"volume":3}}' > "$work/live/settings.json"
  echo '{"global":{"old":"1"}}' > "$work/live/keys.json"
}
run() { # run <uname> [args]; output to $work/out
  os=$1
  shift
  FAKE_UNAME=$os HERDR_APP_DIR="$work/live" sh "$work/repo/sync.sh" "$@" > "$work/out" 2>&1
}

# Mac
new_fixture
run Darwin; rc=$?
check "mac: exit 0" $rc
same "$work/repo/keys.macos.json" "$work/live/keys.json"; check "mac: macOS keys installed" $?
same "$work/repo/mods/my-tabs/main.js" "$work/live/mods/my-tabs/main.js"; check "mac: tracked mod copied" $?
same "$work/repo/layouts/better-main.json" "$work/live/layouts/better-main.json"; check "mac: layout added" $?
same "$work/repo/themes/github-dark.json" "$work/live/themes/github-dark.json"; check "mac: theme added" $?
same "$work/repo/programs.json" "$work/live/programs.json"; check "mac: programs added" $?
python3 -I - "$work/live/settings.json" <<'PY'
import json, sys
s = json.load(open(sys.argv[1]))
ok = (s["zoom"] == 0.9 and s["updates"] == "off" and s["theme"] == "github-dark"
      and s["sounds"] == {"enabled": False, "volume": 3})
sys.exit(0 if ok else 1)
PY
check "mac: settings merged, zoom and updates kept, nested merged" $?
b=$(ls -d "$work"/live/backups/sync-* 2>/dev/null | head -n 1)
[ -n "$b" ] && [ "$(ls -d "$work"/live/backups/sync-* | wc -l)" -eq 1 ]; check "mac: one backup folder" $?
[ "$(cat "$b/keys.json")" = '{"global":{"old":"1"}}' ]; check "mac: backup holds old keys" $?
[ "$(cat "$b/mods/my-tabs/main.js")" = "live main" ]; check "mac: backup holds old mod file" $?
[ -f "$b/settings.json" ]; check "mac: backup holds old settings" $?
[ ! -e "$b/programs.json" ]; check "mac: added file not in backup" $?
grep -q '^updated  keys.json$' "$work/out"; check "mac: prints change line" $?
grep -q 'mods/my-tabs/old.js' "$work/out" && [ -f "$work/live/mods/my-tabs/old.js" ]; check "mac: lists stale file, keeps it" $?
[ "$(cat "$work/live/view.json")" = state ] && [ "$(cat "$work/live/mods/files/main.js")" = "herdr own" ]; check "mac: Herdr own files untouched" $?

# Second run: nothing changes
run Darwin; rc=$?
check "rerun: exit 0" $rc
! grep -qE '^(updated|added)' "$work/out" && [ "$(ls -d "$work"/live/backups/sync-* | wc -l)" -eq 1 ]; check "rerun: no change lines, no new backup" $?

# Linux
new_fixture
run Linux
same "$work/repo/keys.linux.json" "$work/live/keys.json"; check "linux: Linux keys installed" $?

# Unknown OS
new_fixture
before=$(cd "$work/live" && find . -type f -exec cksum {} + | sort)
run FreeBSD; rc=$?
after=$(cd "$work/live" && find . -type f -exec cksum {} + | sort)
[ "$rc" -ne 0 ] && [ "$before" = "$after" ] && [ ! -d "$work/live/backups" ]; check "unknown OS: refused, nothing changed" $?
grep -q unsupported "$work/out"; check "unknown OS: error message" $?

# Invalid live settings: stop before writing anything
new_fixture
echo '{bad' > "$work/live/settings.json"
run Linux; rc=$?
[ "$rc" -ne 0 ] && [ "$(cat "$work/live/keys.json")" = '{"global":{"old":"1"}}' ]; check "invalid live settings: stops, nothing written" $?

# Git-ignored files in mod folders are neither deployed nor listed as stale
new_fixture
(cd "$work/repo" && git init -q && echo 'mods/my-tabs/gen.d.ts' > .gitignore)
echo 'repo generated' > "$work/repo/mods/my-tabs/gen.d.ts"
echo 'live generated' > "$work/live/mods/my-tabs/gen.d.ts"
run Linux; rc=$?
[ "$rc" -eq 0 ] && [ "$(cat "$work/live/mods/my-tabs/gen.d.ts")" = "live generated" ]; check "ignored file: not overwritten" $?
! grep -q 'gen.d.ts' "$work/out"; check "ignored file: not reported" $?

# Reverse mode
new_fixture
echo '{"global":{"edited":"1"}}' > "$work/live/keys.json"
echo 'live edit' > "$work/live/mods/my-tabs/main.js"
echo 'new live file' > "$work/live/mods/my-tabs/extra.js"
run Darwin --reverse; rc=$?
check "reverse: exit 0" $rc
same "$work/live/keys.json" "$work/repo/keys.macos.json"; check "reverse: live keys into macOS key file" $?
[ "$(cat "$work/repo/keys.linux.json")" = '{"global":{"linux":"1"}}' ]; check "reverse: other OS key file untouched" $?
[ "$(cat "$work/repo/mods/my-tabs/main.js")" = "live edit" ] && [ -f "$work/repo/mods/my-tabs/extra.js" ]; check "reverse: live mod files copied back" $?
[ ! -e "$work/repo/mods/files" ] && [ ! -e "$work/repo/view.json" ] && [ ! -e "$work/repo/data" ]; check "reverse: Herdr own files not copied" $?
grep -q '^updated  keys.macos.json$' "$work/out" && grep -q '^added  mods/my-tabs/extra.js$' "$work/out"; check "reverse: prints change lines" $?

[ "$fails" -eq 0 ] && echo "all passed" && exit 0
echo "$fails failed"
exit 1
