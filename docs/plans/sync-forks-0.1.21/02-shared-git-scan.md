# 02: Share one git status scan and pause while the window is in the background

Spec: [docs/specs/sync-forks-0.1.21.md](../../specs/sync-forks-0.1.21.md). Decision log: `docs/decisions/sync-forks-0.1.21.md` (read it if it exists). Read `~/.config/herdr-app/AGENTS.md` first; `herdr.d.ts` and `gpui-kit.d.ts` in the app home define the API (`exec`, `watchFolder`, `window()`). Terms: `GLOSSARY.md` (Panel root, Working change).

**What to build:** In a big repository, the Files and Changes panels run git far less. They share one `git status` scan per repository, back off when a scan is slow, and run nothing while the Herdr window is not focused. When the window comes back they catch up at once, and a space switch shows the new repository's status without waiting for a back-off. The Git Graph panel also stops refreshing while the window is not focused. Spaces on another machine keep working.

Context for a cold start:
- Herdr 0.1.18 changelog: "Files and Changes use far less CPU on big repositories. They share one git scan, slow down when scans are expensive, and stop while the window isn't focused."
- The upstream code is in Herdr 0.1.21's own `files` mod (`~/.config/herdr-app/mods/files/main.js`): the `repoStatus()` scheduler with a cache at `globalThis[Symbol.for("herdr.repoStatus.v2")]`, the `pollAt`/`watchAt` timing, the `windowActive`/`catchUp` refocus logic, and the cancellable watch loop. Herdr's `changes` mod uses the same scheduler and key. See the full change with `git diff --no-index docs/upstream/0.1.13/mods/files/main.js ~/.config/herdr-app/mods/files/main.js`.
- `my-files` is a fork of Herdr's `files` at 0.1.13. Its own changes (Material icons, Markdown viewer tabs, the File menu, drag paths) are listed in `docs/upstream-forks.md` and must stay. Its current watch loop is a plain `watchFolder` then `refresh` loop.
- `better-changes` and `git-graph` have no recorded upstream source. `better-changes` reads status with its own arguments in its git read module and watches in its repository module; `git-graph` watches in its main module.
- Take the scheduler from upstream as it is (same key, same git arguments, same timing), so the forks share scans with each other and with Herdr's own panels.

**Blocked by:** None (can start immediately)

**Model:** sonnet - async scheduling changes across three mods, no measured performance target

**Status:** todo

- [x] `my-files` uses the upstream `repoStatus()` scheduler, refocus catch-up and cancellable watch; every fork change in `docs/upstream-forks.md` still works.
- [x] `better-changes` reuses the shared scan where its status read matches the shared scan's arguments. Where it does not, it still pauses while the window is not focused and backs off after a slow scan; the mismatch and the choice are written to the decision log.
- [x] `git-graph` does not refresh while the window is not focused, and refreshes once when it comes back if something changed.
- [x] A space switch, in any of the three panels, shows the new repository's status without waiting for a back-off.
- [x] A space on another machine (no `watchFolder`) still refreshes by poll in Files and Changes.
- [x] Existing tests pass: `node --test tests/` in `my-files`, `better-changes` and `git-graph`.
- [x] `herdr-app check` passes for the three mods; `herdr-app status` shows `"errors": []`.
- [ ] Tried in the app on this Mac in a big repository, with Activity Monitor or `ps`: with Files and Changes open, no `git status` runs while another app is focused; coming back refreshes both panels once; touching a file refreshes both with one scan.
- [x] `docs/upstream-forks.md` notes that `my-files` now carries the 0.1.21 git scan.
