# Sync forks to Herdr 0.1.21

Status: approved

Decisions after approval: docs/decisions/sync-forks-0.1.21.md

## Problem Statement

The person uses this config on two machines: a work Mac and a home Linux PC. Herdr is at 0.1.21 on both, but the forks in this repo (`my-tabs`, `my-files`, `my-menu`, `my-picker`, `my-palette`, `my-status`) were copied from Herdr 0.1.13. Herdr updates its own mods on every start and never touches the forks, so eight releases of fixes are missing from them:

- The Files and Changes panels still run their own git scans on every watch event, even while the window is in the background. Herdr 0.1.18 made its own panels share one scan, back off when scans are slow, and stop while the window is not focused. On a big repository the forks cost far more CPU than Herdr's own panels.
- The tab bar does not follow an agent's session title, a trackpad swipe can jump several tabs and land on the wrong agent, the active tab can scroll out of view, and a damaged saved value can make the tab bar disappear.
- The terminal menu has no Rename item and offers Split, Zoom and Close on terminals that are not in a tab, where they fail.
- The "Go to…" picker cannot reach its "earlier" row from the keyboard, cuts emoji in space names, and its Esc hint cannot be clicked.
- The command palette ignores the palette entries mods declare in their `mod.json`, and offers themes that do not fit the window's light or dark mode.

The two machines also fight over the repo. The repo has one `keys.json` with Linux keys; the Mac uses `cmd-*` keys. The live folder `~/.config/herdr-app` is not a git checkout, so files are copied by hand. Copying the repo to the Mac overwrites its keys; committing from the Mac overwrites the Linux keys. Today the Mac's live mods are already behind the repo (the Files menu still shows an item the repo removed).

## Solution

1. **One repo, two machines.** The repo keeps one key file per operating system. A sync script copies the tracked files from the repo into the live Herdr folder and installs the key file for the machine it runs on. Settings that differ per machine (zoom) stay out of the shared settings file. The README says the config is used on macOS and Linux.
2. **Lighter Files and Changes panels.** The Files and Changes panels share one git status scan per repository, back off when a scan is slow, and pause while the window is not focused, as Herdr's own panels do since 0.1.18. They catch up when the window comes back.
3. **Tab bar fixes from upstream.** Tabs that Herdr named follow the agent's live session title; one wheel notch or short swipe moves one tab; the active tab stays in view; a damaged saved value no longer hides the tab bar. The fork's own look (flat text tabs, accent underline, panel toggles, Markdown viewer tabs) stays.
4. **Small fixes from upstream** in the terminal menu, the picker, the palette and the status bar, keeping each fork's own changes.
5. **New baseline.** `docs/upstream/0.1.21/` holds the Herdr sources the forks now follow, and `docs/upstream-forks.md` and each fork's `cloned_from` say 0.1.21.

## Flows

### What does the sync script do on each machine?

```mermaid
flowchart LR
    run["Run sync script"]:::new --> os{"uname -s"}:::new
    os -->|"Darwin"| mac["keys.macos.json"]:::new
    os -->|"Linux"| lin["keys.linux.json"]:::new
    os -->|"other"| stop["Error, nothing changed"]:::new
    mac --> backup["Back up live files it will replace"]:::new
    lin --> backup
    backup --> copy["Copy tracked mods, layout, theme, programs; install keys.json"]:::new
    copy --> merge["Merge shared settings, keep per-machine keys"]:::new
    merge --> report["Print changed files; list live files the repo no longer has"]:::new
    classDef new fill:#1f6feb,color:#fff
```

### When do the Files and Changes panels run git status?

```mermaid
flowchart LR
    event["Watch event, poll timer, or space switch"] --> focus{"Window focused?"}:::new
    focus -->|"no"| mark["Mark dirty, run nothing"]:::new
    focus -->|"yes"| cache{"Fresh shared scan for this repo?"}:::new
    cache -->|"yes"| reuse["Use cached status"]:::new
    cache -->|"no, or space switch"| scan["One git status, shared by both panels"]:::new
    scan --> delay["Next scan delayed by how long this one took"]:::new
    mark --> back["Window focused again"]:::new
    back --> scan
    classDef new fill:#1f6feb,color:#fff
```

## User Stories

1. As the person, I want to run one command after `git pull` on either machine, so that the live Herdr folder matches the repo.
2. As the person on the Mac, I want the sync to install my Mac keys, so that `cmd-*` shortcuts keep working.
3. As the person on Linux, I want the sync to install my Linux keys, so that `ctrl-*` and `alt-*` shortcuts keep working.
4. As the person, I want to edit either key file in the repo and commit it from any machine, so that one machine never overwrites the other's keys.
5. As the person, I want each machine to keep its own zoom, so that the Mac screen and the Linux screen each look right.
6. As the person, I want the sync to copy only the files the repo tracks, so that Herdr's own files and runtime state (`view.json`, `data/`, shipped mods) are never touched.
7. As the person, I want the sync to tell me which files it changed, so that I can see what an update did.
8. As the person, I want the sync to keep a backup of every live file it replaces, so that I can undo a bad sync.
9. As the person, I want the sync to refuse to run on an unknown operating system, so that it never installs the wrong keys.
10. As the person, I want the sync to work from any current folder, so that I do not have to `cd` first.
11. As the person, I want a way to bring live edits back into the repo (keys changed in Herdr's Settings, a mod tweaked live), so that work done in the app is not lost on the next sync.
12. As the person, I want the README to say the config runs on macOS and Linux and how to sync, so that the next reader knows how it is set up.
13. As the person working in a big repository, I want the Files panel to stop running git while Herdr is in the background, so that it does not burn CPU when I am in another app.
14. As the person working in a big repository, I want the Files panel and the Changes panel to share one git status scan, so that one change on disk does not start two scans.
15. As the person, I want the panels to scan less often when a scan is slow, so that a huge repository does not keep git running all the time.
16. As the person, I want the Files panel to show the right git status as soon as I come back to the window, so that pausing does not leave stale colours.
17. As the person, I want a space on another machine to keep working in the Files and Changes panels, so that the change does not break remote spaces.
18. As the person, I want switching spaces to show the new repository's status at once, not after a back-off delay.
19. As the person, I want the Git Graph panel not to refresh while the window is in the background, so that it costs nothing when hidden.
20. As the person, I want a tab Herdr named to show my Claude Code session's title, so that I can tell agents apart in the tab bar.
21. As the person, I want a tab I renamed to keep my name, so that my own labels are never replaced.
22. As the person, I want a tab to go back to the shell's name when the agent exits.
23. As the person, I want one trackpad swipe to move one tab, so that I do not end up typing to the wrong agent.
24. As the person, I want a long swipe to keep moving tabs one at a time, at a pace I can follow.
25. As the person, I want the active tab to scroll into view when I switch to it or it gets renamed, so that I always see where I am.
26. As the person, I want the tab bar to survive a damaged saved panel state, so that it never disappears.
27. As the person, I want the Markdown viewer tab to keep its icon and file name, so that the fork's own features survive the port.
28. As the person, I want a Rename item at the top of the terminal menu, so that I can name panes.
29. As the person, I want the terminal menu to hide Split, Zoom and Close where there is no pane, so that I never pick an item that fails.
30. As the person, I want Split down to show its own icon, so that the two split items are easy to tell apart.
31. As the person, I want the menu's shortcut hints to read the same as in Herdr's own menus.
32. As the person, I want the File menu (the fork's `file` kind) to keep working, so that the port does not break it.
33. As the person, I want to reach the picker's "earlier" row with the arrow keys and open it with Enter.
34. As the person, I want the picker to select the first matching space or tab as I type, so that Enter goes where I expect.
35. As the person, I want a space whose name starts with an emoji to show the whole emoji in the picker.
36. As the person, I want to click the picker's Esc hint to close it.
37. As the person, I want the palette to list the entries that mods declare in their `mod.json`, so that mod commands are one search away.
38. As the person, I want the palette to offer only themes that fit the window's light or dark mode.
39. As the person, I want the palette's shortcut labels to match Herdr's, and its search icon to fit the platform.
40. As the person, I want the palette to keep its square look and to open `my-picker` for "Go to space or tab…".
41. As the person, I want the status bar to say "1 agent" and "1 needs you" in the singular.
42. As the person, I want the status bar's palette hint to show the key the same way Herdr formats shortcuts.
43. As the person, I want the next Herdr update to start from a 0.1.21 baseline, so that the upstream diff shows only the new changes.

## Implementation Decisions

- **Key files per operating system.** The repo tracks `keys.macos.json` and `keys.linux.json` instead of one `keys.json`. The Mac file starts from the current live Mac `keys.json`; the Linux file is today's repo `keys.json`. Herdr has no per-platform section in `keys.json` (its docs list only `global`, `layout:<name>`, `terminal`, `mod:<name>`), and one merged file does not work: the Linux bindings take `ctrl-w` and `ctrl-[` from the shell on a Mac, and `alt-1..9` mean different things on each machine.
- **Settings split.** `settings.json` in the repo holds only what both machines share (fonts, theme, sounds, telemetry, terminal metrics). Per-machine keys (`zoom`, and any key the machine adds itself, such as `updates`) are not overwritten by the sync: the sync merges the shared keys into the live file and keeps the live file's other keys.
- **Sync script.** One shell script at the repo root, POSIX `sh`, no dependencies beyond what macOS and Fedora ship (`uname`, `cp`, `mkdir`, `cmp`; merging JSON may use `python3`, which both machines have, or Herdr's own tooling if the ticket finds a simpler way).
  - It copies the tracked mod folders, `layouts/better-main.json`, `themes/github-dark.json` and `programs.json` into the live folder (default `~/.config/herdr-app`, overridable by an environment variable so tests can point it at a temporary folder).
  - It picks the key file from `uname -s` (`Darwin` or `Linux`) and installs it as `keys.json`. Any other value stops the script with an error and changes nothing.
  - It backs up each live file it replaces into one timestamped folder under the live folder before writing.
  - It prints one line per changed file and nothing for unchanged ones.
  - A reverse mode copies the live `keys.json` back into this machine's key file and the live tracked mods back into the repo, so live edits can be committed. It prints the same change lines.
  - It does not delete live files that the repo no longer has; it lists them so the person can remove them.
- **Shared git status scan.** `my-files` takes Herdr 0.1.21's `repoStatus()` scheduler from `mods/files/main.js` as it is: the same `globalThis[Symbol.for("herdr.repoStatus.v2")]` cache, the same git arguments, the same poll and watch timing, the window-focus pause and catch-up. Using the same symbol and arguments means the fork also shares scans with Herdr's own panels if they are ever open. The fork's own features (Material icons, Markdown viewer tabs, File menu, drag paths) stay.
- **`better-changes` and `git-graph`.** `better-changes` reads status with its own arguments, so it cannot always reuse the shared cache entry. It reuses the shared scan only when its status read matches the shared scan's arguments; in every case it gets the same window-focus pause and slow-scan back-off. `git-graph` gets the window-focus pause only. Where a read does not match, the ticket records that in the decision log rather than changing what the panel shows.
- **Pure modules for the ported logic.** Logic that does not need Herdr (the tab label rule, the wheel-to-tab step rule, the shortcut formatter, the palette manifest check, the space avatar rule) moves into small pure modules inside each fork, as the forks already do (`file-kind`, `names`, `menu-items`). Each fork keeps its own copy; no fork imports another's files.
- **Shortcut formatter.** Upstream copies `formatShortcut()` into `menu`, `workspace-status` and `palette`. The forks do the same (one copy per fork), so each fork still matches its upstream file line for line where it can.
- **Port rule.** For each fork: apply the upstream diff from the 0.1.13 copy (0.1.16 for `my-confirm`, which has no upstream change) to 0.1.21, keep every change the fork table in `docs/upstream-forks.md` lists, and note any upstream change not taken in the decision log with the reason.
- **Baseline.** After the ports, `docs/upstream/0.1.21/` replaces `docs/upstream/0.1.13/` and `docs/upstream/0.1.16/`; `docs/upstream-forks.md` and every `cloned_from` name 0.1.21.

## Testing Decisions

- A good test checks behaviour through a module's public function or the script's command-line result, never private helpers or call order.
- **Seam 1: the sync script, run end to end.** Tests run the script against a temporary live folder and a fake `uname` (via the environment variable or a stub on `PATH`) and check the resulting files: the right key file installed, shared settings merged with per-machine keys kept, a backup made, unknown OS refused with no change, reverse mode copying back. A plain `sh` test script in the repo, run by hand; no test framework is added.
- **Seam 2: pure modules in each fork, with `node --test`.** Tab label rule (named tab, unnamed tab, agent title, path title, title equal to the program, exited agent); wheel step rule (line deltas, short swipe, long swipe, direction change, pause, rate limit); shortcut formatter (mac and non-mac, `cmd`, `secondary`, a trailing `-`, multi-stroke); palette manifest check (valid entry, unknown command, bad shape); space avatar (plain name, emoji, flag, skin tone, ZWJ sequence). Prior art: `my-files/tests/*.test.js`, `my-menu/tests/menu-items.test.js`, `better-changes/tests/*.test.js`.
- **Seam 3: the app.** The git scan scheduler depends on `exec`, `watchFolder` and timers and is taken from upstream unchanged, so it is checked in the app, not unit-tested: `herdr-app check` per fork, `herdr-app status` with `"errors": []`, and a manual check on the Mac in a big repository (git does not run while Herdr is in the background; Files and Changes refresh when it comes back).
- Every existing test in every touched fork keeps passing.

## Out of Scope

- **The new 0.1.19 `main` layout** (sheet tabs, pane headers with folder and branch, veil, split Spaces and Agents lists, Settings › Look options). Left out by the person, who judged the new look ugly; `better-main` keeps its current structure.
- Turning `~/.config/herdr-app` into a git checkout or symlinking it to the repo. Herdr writes many files there, and the repo is an allow-list; a copy script is smaller and keeps Herdr's files out of git.
- Tracking `settings.json` per machine. Only the shared keys are tracked.
- Mods without a recorded upstream source (`better-sidebar`, `better-changes`, `git-graph`) get only the git-scan work in this spec, not a general sync.
- New Herdr settings and keys from 0.1.16-0.1.21 (`font_weight`, `copy_on_select`, `pane.resize`, `agent.select`, `AGENTS.local.md`). The person can add them later; they are one-line edits.

## Further Notes

- Every change so far was tested only on Linux (Fedora 45). This work is done on the Mac, so each ticket's app check runs on macOS; the Linux check happens when the person syncs at home.
- Source of the upstream changes: `~/.config/herdr-app/update-notes-cache.md` (Herdr changelog 0.1.14-0.1.21) and `git diff --no-index docs/upstream/0.1.13/<file> ~/.config/herdr-app/<file>` for each fork source.
