## 2026-12-17 - better-changes reads status through the shared scan

- **Decided by:** implementer (ticket 02), per spec
- **Decision:** `better-changes` status read differs from the shared scan in one argument only. Its Git wrapper adds `-c diff.autoRefreshIndex=false` to every call; the shared scan (Herdr 0.1.21 `repoStatus()`) runs `git --no-optional-locks -c core.fsmonitor=false status --porcelain=v1 -z --no-renames --untracked-files=all`. That setting only changes how `git diff` treats the index, so it has no effect on `git status` output. The `status` read now goes through the shared scan (`mods/better-changes/git/scan.js`, a copy of upstream `repoStatus()` with the same cache key and arguments), so it shares scans with Files and with Herdr's panels. The two `diff --numstat` reads and every other Git read still use the panel's own wrapper, with `diff.autoRefreshIndex=false`. The panel also pauses while the window is not focused, catches up on refocus, backs off after a slow scan, and loads a new repository at once.
- **Reason:** the spec says to reuse the shared scan when the status read matches its arguments. The only mismatch is a setting that does not apply to `status`, so taking the shared arguments changes nothing the panel shows.
- **Changes:** spec "`better-changes` and `git-graph`" paragraph (resolves its "where a read does not match" case; no other behaviour changed). The `better-changes.refresh.status` setting still sets the poll pace; the poll now starts after the shared scan's back-off.

## 2026-12-17 - my-tabs takes every upstream tab bar fix; logic lives in two pure modules

- **Decided by:** implementer (ticket 03), per spec
- **Decision:** All upstream 0.1.13 to 0.1.21 changes to `tabs/main.js` are taken: `clean()`/`label()` (now `tabLabel()` in `tab-label.js`), the `wheel()` accumulator (now `createWheel()` in `wheel-step.js`, with the clock passed in as an argument so tests need no timers), the `ScrollHandle` with `scroll_to_item` on the active tab and on size changes, and the guarded `panels` read. None is left out. The fork's flat tab look, panel toggles, right-click `my-menu` and Markdown viewer tab are unchanged. `mod.json` keeps `cloned_from` at 0.1.13, as the other forks do.
- **Reason:** the spec's port rule and the tab bar paragraph. The pure modules follow the spec's "pure modules for the ported logic".
- **Changes:** none to the spec. `docs/upstream-forks.md` line references to the `my-menu` call in `my-tabs/main.js` moved from 84 to 104.

## 2026-12-17 - my-files leaves out two upstream changes (bare mode, WSL listing)

- **Decided by:** implementer (ticket 04), per spec
- **Decision:** Checked `my-files` against every upstream `mods/files/main.js` change from 0.1.13 to 0.1.21 before the baseline moved. Taken: the shared `repoStatus()` scheduler, refocus catch-up and cancellable watch (ticket 02), the `under(root, path)` helper (now also used for the File menu path, the folder listing, the viewer-tab target and the preview read), and the preview editor font following the Settings font family and size (`Editor.new(...).font_family(...).text_size(...)`). Not taken: (1) `props().bare`, which drops the panel's rounded frame, border and Files title row for the 0.1.19 layout; (2) `&& !settings()?.wsl` on the Windows directory listing, which lets a Windows host with WSL use the `sh` listing.
- **Reason:** (1) only the new 0.1.19 `main` layout passes `bare`, and that layout is out of scope in the spec; `better-main` never sets it. (2) it only matters on Windows with WSL; both machines in this spec run macOS or Linux, so the branch never runs there.
- **Changes:** none to the spec.

## 2026-12-17 - menu, picker, palette and status bar take every upstream change; layout baseline moves without a port

- **Decided by:** implementer (ticket 04), per spec
- **Decision:** `my-menu`, `my-picker`, `my-palette` and `my-status` take every upstream change from 0.1.13 to 0.1.21, so no change is left out in them. Two places differ from upstream on purpose, both already fork changes: `my-status` still runs `mod.open` for `my-palette` on click and reads the `mod.open:my-palette` binding (upstream runs `app.palette` and reads that binding); `my-palette` keeps its "Go to space or tab…" entry for `my-picker` and loads its search and command icons from its own folder, and drops the fork's fixed four-theme list in favour of upstream's light or dark theme list. `my-menu` keeps its `file` kind: its `my-files.*` commands choose their own icons and have no shortcut hints. The 0.1.19 look in `layouts/main.json` is not ported, as the spec says; its baseline copy is stored at 0.1.21 and `layouts/better-main.json` `cloned_from` says 0.1.21.
- **Reason:** the spec's port rule; the layout is out of scope in the spec, but a baseline of 0.1.13 would keep a folder the person asked to remove.
- **Changes:** none to the spec. Side effect: the next `git diff --no-index docs/upstream/0.1.21/layouts/main.json ~/.config/herdr-app/layouts/main.json` shows only changes after 0.1.21, so the 0.1.13 to 0.1.21 layout changes are no longer visible from the baseline. They are in Herdr's changelog.

## 2026-12-17 - keep the Mac's traffic-lights inset in better-sidebar

- **Decided by:** user (reported the overflow on the Mac), applied by the main session
- **Decision:** `better-sidebar` carries `views/traffic-lights.js` (`headerInset`) and its use in `views/lists.js` and `views/spaces.js`, restored from the Mac's live copy that the first sync overwrote.
- **Reason:** on macOS the traffic lights sit at the window's top-left; without the inset the sidebar header overlaps them. Other platforms get the plain padding.
- **Changes:** ticket 01 assumed the repo was ahead of the live folder for every mod; for `better-sidebar` the live Mac copy was ahead.

## 2026-12-17 - keep "Reveal in Finder" on macOS

- **Decided by:** user (said it is a macOS-specific setup)
- **Decision:** The File menu shows "Reveal in Finder" on macOS only (`revealCommand`, `open -R`); other platforms show no item. Restored from the Mac's live copy.
- **Reason:** the person uses it on the Mac; the first sync had overwritten it.
- **Changes:** commit 2a36d63 and `docs/specs/file-menu.md` dropped Reveal in File Manager on every platform; this restores it for macOS only.

## 2026-12-17 - every cloned_from names 0.1.21, my-tabs included

- **Decided by:** user (asked to do all tickets), applied in ticket 04
- **Decision:** `mods/my-tabs/mod.json` `cloned_from` is 0.1.21, like every other fork.
- **Reason:** the baseline moved to `docs/upstream/0.1.21`, and the spec's Baseline line names 0.1.21 for every fork.
- **Changes:** the ticket 03 entry's last sentence ("keeps `cloned_from` at 0.1.13").
