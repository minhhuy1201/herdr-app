# Upstream forks

Some files here are copies of files that Herdr ships. Herdr updates its own files on every start. It does not update these copies. After an update, use this note to find what Herdr changed and copy the changes you want into your copies.

## Forks

Every fork follows Herdr **0.1.21**: each was ported up to it from the version it was copied at (0.1.13, or 0.1.16 for `my-confirm`), and each `cloned_from` says 0.1.21. An exact copy of each source file at 0.1.21 is in `docs/upstream/0.1.21/`. Upstream changes a port left out are in `docs/decisions/sync-forks-0.1.21.md`.

| Fork | Herdr source | What the fork changes |
| --- | --- | --- |
| `layouts/better-main.json` | `layouts/main.json` | Flat look: no borders, gaps or rounded pane frames. Uses the `my-*` and `better-*` mods. Sets `"terminal_menu": "my-menu"`. |
| `mods/my-tabs/` | `mods/tabs/` | Flat text tabs underlined in the accent color, and side panel toggles. Right-clicking a tab opens `my-menu` with `frame: "none"` (`main.js:104`). Markdown icon and file name for `md-viewer` tabs. |
| `mods/my-files/` | `mods/files/` | Material file icons. Markdown files open in an `md-viewer` tab. Right-clicking a row, the empty tree space or the title opens `my-menu` with the `file` kind and `frame: "none"` (`main.js` `openMenu`). Rows are drag sources: dropping one on a terminal types its quoted absolute path (`main.js` `rows`, `drag_paths`). Carries the 0.1.21 git scan: the shared `repoStatus()` scheduler, refocus catch-up and cancellable watch (`main.js` `repoStatus`, `refreshIfDue`, `watch`, `refresh`). |
| `mods/my-palette/` | `frame/palette/` | Command palette. Square corners, no Herdr frame, opens as a centered dialog (`mod.json`). "Go to space or tab…" opens `my-picker`. Own `shortcut.js` and `palette-entries.js` (the mod `palette` entry check) as pure modules with tests. |
| `mods/my-picker/` | `mods/picker/` | "Go to…" picker. Square corners, no Herdr frame, opens as a centered dialog. No title row; the search row has a bottom border and holds the clickable Esc hint. `space-avatar.js` is the pure avatar rule. |
| `mods/my-menu/` | `mods/menu/` | Right-click menu. Square corners, no Herdr frame (`mod.json` `overlay.frame`), 1px border. Long labels wrap instead of being cut: rows use `min_h(31)` instead of `h(31)`, and the shortcut is `flex_none`. Own `shortcut.js` copy of upstream `formatShortcut()`. New `file` kind: its items come from `menu-items.js` and run `my-files.<action>` mod commands; items carry a group in `it[3]` and a separator shows where the group changes. |
| `mods/my-confirm/` | `mods/confirm/` | Confirm dialog. Square corners, 1px border, no Herdr frame (`mod.json` `overlay.frame`). Optional `confirm` prop labels the confirm button (default "Confirm"). Herdr changed nothing in it between 0.1.16 and 0.1.21. `my-files` opens it for Move to Trash with `command: { name: "my-files.trash-confirmed" }` (`main.js` `askTrash`). |
| `mods/my-status/` | `mods/workspace-status/` | Status bar. A click opens `my-palette`, and the key hint reads the `mod.open:my-palette` binding and is formatted by its own `shortcut.js` (`main.js` `hint`, `render`). |

`mods/better-sidebar/`, `mods/better-changes/` and `mods/git-graph/` have no `cloned_from` field. Their Herdr sources and versions are not recorded, so they are not tracked here.

`mods/better-changes/git/scan.js` is a copy of the 0.1.21 `repoStatus()` scheduler from `mods/files/main.js`, with the same cache key and Git arguments, so Changes shares scans with Files. `mods/git-graph/` pauses its refreshes while the window is not focused.

## Bindings and callers that depend on the forks

If Herdr renames a command or changes how an overlay opens, check these:

- `keys.linux.json` and `keys.macos.json` (installed as `keys.json` by `sync.sh`): the palette key (`ctrl-shift-p` on Linux, `cmd-shift-p` on macOS) is `mod.open:my-palette` (Herdr's default is `app.palette`), and the picker key (`ctrl-shift-k` on Linux, `cmd-p` on macOS) is `mod.open:my-picker` (Herdr's default is `mod.open:picker`).
- `mods/better-sidebar/views/spaces.js` `menu()`: right-clicking a space opens `my-menu` with `frame: "none"`.
- `mods/my-tabs/main.js:104`: right-clicking a tab opens `my-menu` with `frame: "none"`.
- `mods/my-files/main.js` `askTrash()`: opens `my-confirm` for Move to Trash.
- `mods/my-files/main.js` `openMenu()`: right-clicking a Files row, the empty tree space or the title opens `my-menu` with `tab: "file"` and `frame: "none"`.

These Herdr screens still use Herdr's own look. Nothing here replaces them:

- `app.palette`, run from any place other than the key or the status bar, opens Herdr's palette.
- Herdr opens `prompt` and `confirm` by itself.
- `frame/settings`, `frame/welcome`, `frame/whatsnew` and `frame/feedback` are rewritten on every start.

## After a Herdr update

1. Find the new version:

   ```sh
   herdr-app --version
   ```

2. See what Herdr changed in each source since the fork. Run this from the repo root; Herdr's live files are in `~/.config/herdr-app`:

   ```sh
   LIVE=~/.config/herdr-app
   OLD=docs/upstream/0.1.21
   (cd "$OLD" && find . -type f | sort) | while read -r f; do
     git diff --no-index --stat "$OLD/$f" "$LIVE/$f"
   done
   ```

   The loop prints a line only for files that changed. Remove `--stat` to see the full diff of one file.

3. Copy each change you want into its fork from the table above. Keep the fork's own changes.

4. Deploy with `./sync.sh`, then check every fork you changed (run `herdr-app check` and `herdr-app status` from `~/.config/herdr-app`):

   ```sh
   herdr-app check mods/<fork>
   (cd mods/<fork> && node --test tests/)   # only when the mod has tests
   ls *.error 2>/dev/null || true           # no output means no errors
   herdr-app status                          # "errors": []
   ```

5. Store the new sources as the next baseline, and update the version in this note and in each fork's `cloned_from`:

   ```sh
   NEW=$(herdr-app --version | awk '{print $2}')
   (cd docs/upstream/0.1.21 && find . -type f) | while read -r f; do
     mkdir -p "docs/upstream/$NEW/$(dirname "$f")"
     cp "$LIVE/$f" "docs/upstream/$NEW/$f"
   done
   git rm -r -q docs/upstream/0.1.21
   ```

## Undo a fork

To go back to Herdr's version, point the caller back to Herdr's source, then delete the fork folder:

- `my-palette`: in `keys.linux.json` and `keys.macos.json`, set the palette key to `app.palette`.
- `my-picker`: in `keys.linux.json` and `keys.macos.json`, set the picker key to `mod.open:picker`. In `my-palette/main.js`, set the "Go to space or tab…" entry to `{ name: "picker" }`.
- `my-menu`: remove `"terminal_menu"` from `layouts/better-main.json`. Set `mod: "menu"` in `my-tabs/main.js:104` and in `better-sidebar/views/spaces.js` `menu()`.
- `my-confirm`: in `my-files/main.js` `askTrash()`, set `mod` to `confirm` and drop `frame`.
- `my-status`: in `layouts/better-main.json`, set the status bar block's `mod` to `workspace-status`.

`ctrl-alt-shift-escape` always resets the window to Herdr's `main` layout when something breaks.
