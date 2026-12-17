# 03: Port Herdr 0.1.21 tab bar fixes into my-tabs

Spec: [docs/specs/sync-forks-0.1.21.md](../../specs/sync-forks-0.1.21.md). Decision log: `docs/decisions/sync-forks-0.1.21.md` (read it if it exists). Read `~/.config/herdr-app/AGENTS.md` first; `herdr.d.ts` and `gpui-kit.d.ts` define `panes()`, `ScrollHandle` and the scroll wheel event.

**What to build:** The tab bar gets Herdr's fixes since 0.1.13 and keeps its own look. A tab Herdr named follows its agent's live session title and goes back to the shell's name when the agent exits; a tab the person renamed keeps its name. One wheel notch or short trackpad swipe moves one tab; a long swipe keeps going one tab at a time at a pace you can follow. The active tab scrolls into view when it changes or a tab before it grows. A damaged saved panel state no longer hides the tab bar.

Context for a cold start:
- `my-tabs` is a fork of Herdr's `tabs` mod at 0.1.13. Its own changes (flat text tabs underlined in the accent colour, side panel toggles, right-click opening `my-menu` with `frame: "none"`, the Markdown icon and file name for `md-viewer` tabs) are listed in `docs/upstream-forks.md` and must stay.
- The upstream change: `git diff --no-index docs/upstream/0.1.13/mods/tabs/main.js ~/.config/herdr-app/mods/tabs/main.js`. It adds `clean()` and `label()`, a `wheel()` gesture accumulator, a `ScrollHandle` with `scroll_to_item` on the active tab and on size changes, and a guarded `localStorage` read.
- The house pattern for pure logic: small modules with no Herdr imports and `node:test` tests in the mod's `tests/` folder (see `my-files`' `names` module and its test). Run with `node --test tests/` in the mod folder.

**Blocked by:** None (can start immediately)

**Model:** sonnet - new tab label and wheel-step rules with tests

**Status:** done (manual try-out pending)

- [x] A pure *tab label* module returns a tab's label from the tab and its lead pane. Tests cover: an unnamed tab, a tab named after its program, a tab the person named, an agent's live title, a title that is a path, a title equal to the program or terminal name, a title with a status glyph, a title starting with a bracket, an agent that exited.
- [x] A pure *wheel step* module turns wheel events into tab steps with upstream's thresholds. Tests cover: line deltas, one short swipe, a long swipe, a change of direction, a pause between gestures, the 100 ms rate limit.
- [x] The tab bar uses both modules; Markdown viewer tabs still show their icon and file name.
- [x] The active tab scrolls into view on switch, on rename and when a status dot appears on an earlier tab.
- [x] A corrupt or non-object saved `panels` value is ignored and the tab bar shows.
- [x] `node --test tests/` passes in `my-tabs`; `herdr-app check mods/my-tabs` passes; `herdr-app status` shows `"errors": []`.
- [ ] Tried in the app on this Mac: a Claude Code tab shows its session title; one trackpad swipe moves one tab; with many tabs the active one stays visible.
- [x] `docs/upstream-forks.md`'s `my-tabs` row is still accurate.
