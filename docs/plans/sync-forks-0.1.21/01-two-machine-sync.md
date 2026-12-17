# 01: Sync the repo to the live Herdr folder on macOS and Linux

Spec: [docs/specs/sync-forks-0.1.21.md](../../specs/sync-forks-0.1.21.md). Decision log: `docs/decisions/sync-forks-0.1.21.md` (read it if it exists; its entries override the spec). Read `~/.config/herdr-app/AGENTS.md` first, section "Keys: `keys.json`" and the part on `settings.json`.

**What to build:** After `git pull`, one command on either machine makes the live Herdr folder match the repo. It installs the key file for the machine's operating system, merges the shared settings without touching per-machine ones (zoom), backs up every live file it replaces, and prints what changed. A reverse mode copies live edits (keys, tracked mods) back into the repo so they can be committed. The README says the config runs on macOS and Linux and how to sync.

Context for a cold start:
- The repo is an allow-list (`.gitignore`). Tracked today: `keys.json`, `settings.json`, `programs.json`, `themes/github-dark.json`, `layouts/better-main.json`, and the mod folders listed there. Herdr's live folder is `~/.config/herdr-app`; it is not a git checkout and Herdr writes many other files there (`view.json`, `data/`, its shipped mods) that the sync must never touch.
- The repo's `keys.json` is the Linux keys. The Mac's keys are the live `~/.config/herdr-app/keys.json` on the work Mac (`cmd-*` bindings). Herdr has no per-platform section in `keys.json`, and one merged file does not work (the spec explains why).
- The live Mac `settings.json` has keys the repo lacks (`updates`, `terminal_rtl`) and a different `zoom`. Herdr rewrites `settings.json` itself when zoom changes, and keeps keys it does not know.
- Herdr reloads edited files at once; an invalid file leaves `<name>.error` beside it (`keys.error`, `settings.error`).
- Both machines have `sh`, `python3`, `uname`, `cmp`. Add no package or tool.

**Blocked by:** None (can start immediately)

**Model:** sonnet - new script with per-OS branching and a JSON merge

**Status:** done

- [x] The repo tracks `keys.macos.json` (from the live Mac `keys.json`) and `keys.linux.json` (today's repo `keys.json`); `keys.json` is no longer tracked. `.gitignore` is updated.
- [x] The repo's `settings.json` keeps only the keys both machines share; `zoom` is removed from it.
- [x] The sync script, run with no arguments, copies the tracked mods, layout, theme and `programs.json` into the live folder, installs this OS's key file as `keys.json`, and merges the repo's settings into the live `settings.json`, keeping live keys the repo does not have.
- [x] `uname -s` other than `Darwin` or `Linux` stops the script with an error and changes nothing.
- [x] Before writing, each live file that will change is copied into one timestamped backup folder; unchanged files are not copied or rewritten.
- [x] It prints one line per changed file, and lists live files under tracked mod folders that the repo no longer has, without deleting them.
- [x] The live folder defaults to `~/.config/herdr-app` and can be overridden by an environment variable; it runs from any current folder.
- [x] A reverse mode copies the live `keys.json` into this OS's key file and the live tracked mods back into the repo, and prints the same change lines. It never copies Herdr's own files.
- [x] A plain `sh` test runs the script against a temporary live folder with a stubbed `uname` and checks: Mac and Linux keys installed, settings merged with per-machine keys kept, backup made, unknown OS refused with no change, reverse mode. It passes.
- [x] README: the Platforms section says the config is used on macOS (work) and Linux (home), the table lists both key files and the script, and a Sync section shows the commands.
- [x] Run for real on this Mac: no `*.error` file in the live folder, `herdr-app status` shows `"errors": []`, and the Mac's `cmd-*` keys still work.
