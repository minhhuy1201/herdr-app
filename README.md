# herdr-app config

My personal configuration for the [Herdr](https://herdr.dev) desktop app: the files Herdr reads from `~/.config/herdr-app/`. It is for my own use, not a published layout or mod.

## Platforms

The config is used on **macOS** (work) and **Linux** (home). Herdr's own mods handle the platform differences (window buttons, keys, shells), and these mods keep those code paths. Windows is not used or tested.

Key bindings differ per machine, so the repo keeps one key file per OS and `sync.sh` installs the right one. Per-machine settings (zoom) stay out of the repo.

## What is here

Only the files I own are tracked (see `.gitignore`). Herdr writes and rewrites everything else.

| Path | What it is |
| --- | --- |
| `layouts/better-main.json` | The window: a clone of Herdr's `main` layout, flat (no borders, gaps or rounded pane frames). |
| `keys.macos.json` | Key bindings for the Mac (`cmd-*`); installed as `keys.json` on Darwin. |
| `keys.linux.json` | Key bindings for Linux, including `ctrl-alt-1/2/3` for the Files, Changes and Git Graph panels; installed as `keys.json` on Linux. |
| `settings.json` | Settings both machines share: fonts, `github-dark` theme, telemetry off. Merged into the live file; zoom stays per machine. |
| `sync.sh` | Copies the repo into `~/.config/herdr-app` (or `--reverse`). Tested by `tests/sync.test.sh`. |
| `themes/github-dark.json` | The terminal and panel theme. |
| `programs.json` | The Clawd icon for Claude Code. |
| `mods/better-sidebar/` | Spaces and agents in one sidebar: pixel sprites per space (wuxia themed, Alt-click to change), Claude Code subagents nested under their agent, git branch and PR status per space, an animated Clawd scene in the room under the list (13 scenes, a new one every 10 minutes or on click). |
| `mods/my-tabs/` | The tab bar: flat text tabs underlined in the accent color, and the side panel toggles. |
| `mods/my-files/` | The Files panel, with Material file icons. |
| `mods/better-changes/` | The Changes panel (read-only git status, diffs, commits), with Material file icons. |
| `mods/git-graph/` | The Git Graph panel, with Material file icons. |
| `mods/my-palette/` | The command palette (`ctrl-shift-p`): square, centered, no Herdr frame. |
| `mods/my-picker/` | The "Go to…" picker (`ctrl-shift-k`): square, centered, no Herdr frame. |
| `mods/my-menu/` | The right-click menu for terminals, tabs and spaces: square, no Herdr frame. |
| `mods/my-status/` | The status bar; its palette hint opens `my-palette`. |
| `docs/` | Specs and plans for larger changes, and `upstream-forks.md`: which files copy Herdr's and how to follow a Herdr update. |

## Network and programs

- `better-sidebar` runs `gh pr ...` with my GitHub login to show PR status per space, cached for 60 s. Set `pull_request_status: false` in its `mod.json` settings to turn it off.
- Links to commits and PRs open in the browser only when clicked.
- The mods run `git` (read-only), `sh` (listing folders, reading `~/.claude/` subagent metadata) and `hc` locally. Nothing else reaches the network.

## Sync

`~/.config/herdr-app` is not a git checkout, so after `git pull` run the script from any folder:

```sh
./sync.sh             # repo -> live
./sync.sh --reverse   # live -> repo: keys.json and the tracked mods, then commit
```

Forward mode installs this OS's key file as `keys.json`, copies the tracked mods, layout, theme and `programs.json`, and merges `settings.json` into the live one (live-only keys such as `zoom` stay). Each live file it replaces is first copied to `backups/sync-<timestamp>/` in the live folder. It prints one line per changed file, and lists live files in tracked mod folders that the repo no longer has (never deleted). On any OS other than Darwin or Linux it stops without changing anything. Set `HERDR_APP_DIR` to use another live folder.

## Checks

```sh
sh tests/sync.test.sh
```

```sh
herdr-app check mods/<name>
(cd mods/<name> && node --test tests/)
```

## Credits

- Pixel sprite idea from [pilmokim/herdr-pixel-spaces](https://github.com/pilmokim/herdr-pixel-spaces) (Apache-2.0); the sprites are new.
- The Clawd sprites are Anthropic's, from [claude.dev](https://claude.dev/), with no license stated, so git ignores them: copy `scenes/*.gif` and `icons/clawd.svg` by hand into `~/.config/herdr-app/mods/better-sidebar/` on each machine (`sync.sh` skips ignored files). Without them the scenes show only their dot backdrops, which are new, and Claude Code has no icon.
- Claude Code subagent lookup from [h0ru5/herdr-agents-tree](https://github.com/h0ru5/herdr-agents-tree) (Apache-2.0).
- File icons from [Material Icon Theme](https://github.com/material-extensions/vscode-material-icon-theme) (MIT); license in `icons/material/LICENSE.txt` of each mod that ships them.
- The mods are clones of Herdr's shipped mods (Apache-2.0).
