# 04: Port menu, picker, palette and status bar fixes, then move the baseline to 0.1.21

Spec: [docs/specs/sync-forks-0.1.21.md](../../specs/sync-forks-0.1.21.md). Decision log: `docs/decisions/sync-forks-0.1.21.md` (read it if it exists). Read `~/.config/herdr-app/AGENTS.md` first, including the palette section on mods' `palette` entries. Read `docs/upstream-forks.md`: it lists each fork's own changes and the "After a Herdr update" steps this ticket follows.

**What to build:** The terminal menu, the "Go to…" picker, the command palette and the status bar get Herdr's fixes since 0.1.13 and keep their own look. Then the repo's upstream baseline moves to 0.1.21, so the next Herdr update diffs only new changes.

- Terminal menu (`my-menu`): Rename at the top of the pane items; Split, Zoom and Close only for a terminal in a tab; Split down has its own icon; shortcut hints use Herdr's formatter. The fork's `file` kind (the File menu) still works.
- Picker (`my-picker`): the "earlier" row is reachable with the arrow keys and Enter toggles it; typing selects the first matching tab or space; a space name starting with an emoji shows the whole emoji; the Esc hint is clickable.
- Palette (`my-palette`): lists the entries mods declare under `palette` in their `mod.json`; offers only themes that fit the window's light or dark mode; shortcut labels match Herdr's; the search icon fits the platform. "Go to space or tab…" still opens `my-picker`, and the square look stays.
- Status bar (`my-status`): "1 agent", "1 needs you"; the palette hint uses Herdr's formatter and still reads the `mod.open:my-palette` binding.

Context for a cold start:
- Upstream diffs: `git diff --no-index docs/upstream/0.1.13/<source> ~/.config/herdr-app/<source>` for `mods/menu/main.js`, `mods/picker/main.js`, `frame/palette/main.js`, `mods/workspace-status/main.js`. `mods/confirm` has no change since 0.1.16. Skip upstream lines that only serve the new 0.1.19 layout (out of scope in the spec).
- Upstream copies `formatShortcut()` into menu, palette and status bar. Each fork keeps its own copy, as a pure module with tests; no fork imports another's files.
- Pure-module pattern and tests: `my-menu`'s `menu-items` module and its test.

**Blocked by:** 02 (Shared git scan), 03 (Tab bar port) - the baseline moves only after every fork is ported

**Model:** sonnet - many files and new rules (shortcut formatter, palette manifest check, space avatar)

**Status:** todo

- [ ] A pure *shortcut* module in each of `my-menu`, `my-palette`, `my-status` formats a binding like upstream. Tests cover mac and non-mac, `cmd`, `secondary`, a trailing `-`, an uppercase letter, and a two-stroke binding.
- [ ] A pure *palette entries* check in `my-palette` accepts valid mod entries and skips bad ones. Tests cover a valid entry, an unknown command, a wrong shape and an unreadable manifest.
- [ ] A pure *space avatar* rule in `my-picker` returns the whole leading emoji or the first letter uppercased. Tests cover a plain name, an emoji, a flag, a skin tone, a ZWJ sequence and an empty name.
- [ ] The menu, picker, palette and status bar behave as listed above; each fork change in `docs/upstream-forks.md` still works, including the File menu.
- [ ] Each upstream change not taken is noted in the decision log with the reason.
- [ ] `docs/upstream/0.1.21/` holds exact copies of every fork source (the same file list as today's 0.1.13 and 0.1.16 folders); the 0.1.13 and 0.1.16 folders are removed.
- [ ] Every fork's `cloned_from` and `docs/upstream-forks.md` name 0.1.21; the note's commands use the new folder.
- [ ] `node --test tests/` passes in every fork with tests; `herdr-app check` passes for every fork touched; `herdr-app status` shows `"errors": []`.
- [ ] Tried in the app on this Mac: Rename in the terminal menu, the File menu, the picker's earlier row by keyboard, a mod palette entry, the status bar text.
