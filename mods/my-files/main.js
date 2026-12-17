// A lazy file browser for the focused pane's folder, with bounded read-only previews.
import { View, div, svg, image } from "gpui-kit";
import { v_flex, h_flex, Editor, EditorState, InputState, Input } from "gpui-base";
import { spaces, panes, focused, exec, run, readTextFile, watchFolder, theme, settings, window, shared, setShared, machines, openOverlay, notify, nextCommand } from "herdr";
import { fileKind, isMarkdown } from "./file-kind.js";
import { viewerTabs, decide, sync, normalisePath } from "./viewer-tabs.js";
import { relativePath, validateName, duplicateName, renameSelection, moveTreePath, parentOf, baseName } from "./names.js";
import { openDefaultCommand, revealCommand, newItemCommand, renameCommand, duplicateCommand, trashCommand, platformOf } from "./commands.js";

// The panels share data in one VM, but their host tasks belong to separate copies.
const scans = globalThis[Symbol.for("herdr.repoStatus.v2")] ??= new Map();

async function repoStatus(root, on, { after, visiting, urgent, allowInactive }, cx, current) {
  const repo = JSON.stringify([on, root]), now = Date.now();
  for (const [key, scan] of scans) {
    if (scan.pollAt <= now || (!scan.pollAt && scan.task.is_done())) scans.delete(key);
  }
  while (current()) {
    let scan = scans.get(repo);
    const pending = scan && !scan.pollAt && !scan.task.is_done();
    const reusable = scan?.status?.code === 0 && Date.now() < scan.pollAt
      && (scan.started >= after || (!urgent && Date.now() < scan.watchAt));
    if (!reusable && (!pending || (visiting && scan.started !== undefined && scan.started < after))) {
      if (!allowInactive && window()?.active === false) return null;
      const next = {};
      next.task = cx.spawn(async cx => {
        await cx.sleep(25); // Let both listeners for a watch batch join before starting Git.
        if (!allowInactive && window()?.active === false) return;
        next.started = Date.now();
        try {
          next.status = await exec("git", ["--no-optional-locks", "-c", "core.fsmonitor=false", "status", "--porcelain=v1", "-z", "--no-renames", "--untracked-files=all"], { cwd: root, on });
        } catch (error) {
          next.error = error;
        } finally {
          const finished = Date.now(), duration = finished - next.started;
          const delay = duration < 500 ? 0 : Math.min(60000, 5 * duration);
          next.watchAt = finished + delay;
          next.pollAt = finished + Math.max(10000, delay);
          if (next.status?.code !== 0 && scans.get(repo) === next) scans.delete(repo);
        }
      });
      scans.set(repo, next);
      scan = next;
    }
    // Resume through our own host task, so another copy's close cannot cancel our follow-up work.
    while (current() && !scan.pollAt && !scan.task.is_done()) await cx.sleep(50);
    if (!current()) return null;
    if (!scan.pollAt) continue; // The scanning copy closed or reloaded.
    return scan;
  }
  return null;
}

function location() {
  const space = spaces().find(s => s.active), f = focused();
  const pane = f?.pane ? panes().find(p => p.pane === f.pane) : null;
  const on = f?.pane === null ? (f.terminal?.includes("/") ? f.terminal.split("/")[0] : null) : space?.machine ?? null;
  return { cwd: pane?.cwd || f?.cwd || space?.folder, on, space: space?.id };
}
const key = () => JSON.stringify(location());
const under = (root, path) => `${root.endsWith("/") ? root : root + "/"}${path}`;
const LANG = { ts: "js", tsx: "js", mts: "js", cts: "js", jsx: "js", mjs: "js", toml: "yaml", jsonc: "json", svelte: "html", vue: "html" };
const PER_FOLDER = 500, TOTAL = 5000;

async function directory(path, on) {
  const windowsDirectory = async () => {
    // Windows PowerShell otherwise uses the console code page; exec decodes UTF-8.
    // Links keep directory attributes even when dangling; check their target.
    // Other reparse points (OneDrive's folders) have no LinkType and are folders.
    // PowerShell reads curly single quotes as quotes too, so they're doubled like '.
    const r = await exec("powershell", ["-NoProfile", "-Command", "[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false); & { param($p) @(Get-ChildItem -LiteralPath $p -Force -ErrorAction Stop | Where-Object Name -ne '.git' | Select-Object -First 501 | ForEach-Object { @{ name=$_.Name; dir=($_.PSIsContainer -and (-not ($_.Attributes -band [IO.FileAttributes]::ReparsePoint) -or -not $_.LinkType -or ($_.Target -and [IO.Directory]::Exists(([IO.Path]::Combine([IO.Path]::GetDirectoryName($_.FullName), $_.Target[0])))))) } }) | ConvertTo-Json -Compress } '" + path.replace(/['‘’‚‛]/g, "$&$&") + "'"], { on });
    if (r.code !== 0) throw new Error(r.stderr || "Cannot list this folder");
    const result = JSON.parse(r.stdout || "[]");
    return Array.isArray(result) ? result : [result];
  };
  if (!on && window()?.platform === "windows") return windowsDirectory();
  const script = 'n=0; for p in "$1"/* "$1"/.[!.]* "$1"/..?*; do [ -e "$p" ] || [ -L "$p" ] || continue; name=${p##*/}; [ "$name" = .git ] && continue; if [ -d "$p" ]; then kind=d; else kind=f; fi; printf "%s\\0%s\\0" "$kind" "$name"; n=$((n+1)); [ "$n" -gt 500 ] && break; done; test -d "$1"';
  let r;
  try { r = await exec("sh", ["-c", script, "files", path], { on }); }
  catch (e) {
    if (on && String(e).includes("cannot start sh: program not found")) return windowsDirectory();
    throw e;
  }
  if (r.code !== 0) throw new Error(r.stderr || "Cannot list this folder");
  const fields = r.stdout.split("\0"), out = [];
  for (let i = 0; i + 1 < fields.length; i += 2) out.push({ name: fields[i + 1], dir: fields[i] === "d" });
  return out;
}

const INDENT = 16;

// One column per ancestor folder, each with a vertical line under that folder's icon.
function guides(depth, t) {
  return h_flex().flex_none().h_full().children(Array.from({ length: depth }, (_, i) =>
    div().w(INDENT).h_full().flex_none().child(div().ml(7).w(1).h_full().bg(t.border))));
}

export default class Files extends View {
  init(_props, cx) {
    this.saved = new Map();
    this.platforms = new Map();
    this.entries = new Map(); this.folders = new Set(); this.pending = new Set(); this.marks = {};
    this.refresh(cx);
    cx.timer.every(500, cx => this.refreshIfDue(cx));
    cx.spawn(async cx => { for (;;) { this.command(await nextCommand(), cx); cx.notify(); } });
  }

  // The File menu acts on the item last right-clicked; mod commands carry no arguments.
  openMenu(path, entry, cx) {
    this.cancelEdit();
    if (!this.root) return;
    const isRoot = path === "";
    const absolute = isRoot ? this.root : under(this.root, path);
    const dir = isRoot || Boolean(entry?.dir);
    this.menuTarget = { path: absolute, dir, root: this.root, on: this.on, isRoot, open: isRoot || this.folders.has(path), platform: this.platform(), rel: path, context: this.context };
    const { rel, context, ...target } = this.menuTarget;
    openOverlay({ mod: "my-menu", kind: "popup", frame: "none", width: 280, props: { tab: "file", target } });
  }

  command(name, cx) {
    const target = this.menuTarget;
    if (!target) return;
    if (name === "copy-path" || name === "copy-relative-path") {
      cx.write_to_clipboard(name === "copy-path" ? target.path : relativePath(target.root, target.path));
      notify({ title: "Copied path", level: "info" });
    } else if (name === "open-default") this.launch(openDefaultCommand(target.platform, target.path), target.on, cx);
    else if (name === "reveal") { const c = revealCommand(target.platform, target.path); if (c) this.launch(c, target.on, cx); }
    else if (name === "trash") this.askTrash(target);
    else if (name === "trash-confirmed") this.trash(cx);
    // The rest act on the tree shown when the menu opened.
    else if (!this.current(target.context)) return;
    else if (name === "collapse-all") this.collapse(target.rel);
    else if (name === "new-file" || name === "new-folder") this.startEdit(name, target.rel, "", cx);
    else if (name === "rename") this.startEdit("rename", parentOf(target.rel), baseName(target.rel), cx, { original: baseName(target.rel), dir: target.dir });
    else if (name === "duplicate") this.duplicate(target, cx);
  }

  // The dialog names the item; the confirmation acts on this copy, not on a later right-click's target.
  askTrash(target) {
    if (target.isRoot || !trashCommand(target.platform, target.path)) return;
    this.trashTarget = target;
    openOverlay({ mod: "my-confirm", kind: "dialog", width: 380, height: 160, frame: "none", props: { title: `Move "${baseName(target.rel)}" to Trash?`, detail: "You can restore it from the system trash.", confirm: "Move to Trash", command: { name: "my-files.trash-confirmed" } } });
  }

  trash(cx) {
    const target = this.trashTarget;
    this.trashTarget = null;
    if (!target) return;
    this.runChange(trashCommand(target.platform, target.path), target.context, parentOf(target.rel), "Could not move " + baseName(target.rel) + " to Trash", () => {
      this.collapse(target.rel);
      if (this.file && (this.file === target.rel || this.file.startsWith(target.rel + "/"))) this.show(null);
    }, cx);
  }

  duplicate(target, cx) {
    const folder = parentOf(target.rel), original = baseName(target.rel);
    const name = duplicateName(original, target.dir, (this.entries.get(folder) ?? []).map((e) => e.name));
    this.runChange(duplicateCommand(parentOf(target.path), original, name), target.context, folder, "Could not duplicate " + original, null, cx);
  }

  launch(command, on, cx) {
    cx.spawn(async () => { await this.runOrNotify(command, on, "Could not run " + command.cmd); });
  }

  async runOrNotify(command, on, failTitle) {
    const r = await exec(command.cmd, command.args, { on }).catch((e) => ({ code: 1, stderr: String(e?.message ?? e) }));
    if (r.code !== 0) notify({ title: failTitle, body: (r.stderr || "").trim() || `exit ${r.code}`, level: "error" });
    return r.code === 0;
  }

  // Runs a change on the machine of `context`, then reloads `folder` if the panel still shows that context.
  runChange(command, context, folder, failTitle, onDone, cx) {
    cx.spawn(async (cx) => {
      const ok = await this.runOrNotify(command, context.on, failTitle);
      if (ok && onDone && this.current(context)) onDone();
      try { if (this.current(context)) await this.loadFolder(folder, context); } catch (e) { if (this.current(context)) this.error = String(e); }
      cx.notify();
    });
  }

  // The OS of the panel's machine; null while a remote machine's OS is still being asked.
  platform() {
    return this.on ? this.platforms.get(this.on) ?? null : window()?.platform;
  }

  askPlatform(on, cx) {
    if (!on || this.platforms.has(on)) return;
    this.platforms.set(on, null);
    cx.spawn(async (cx) => {
      const r = await exec("uname", ["-s"], { on }).catch((e) => ({ error: String(e?.message ?? e) }));
      const platform = platformOf(r);
      if (platform === undefined) this.platforms.delete(on);
      else this.platforms.set(on, platform);
      cx.notify();
    });
  }

  // One inline name field at a time: { kind, folder, input, error, armed }. `folder` is the
  // tree path of the folder whose children show the field ("" is the Panel root).
  // A rename edit also holds `original` (the current name) and `dir`; its field replaces that row.
  startEdit(kind, folder, value, cx, rename = {}) {
    this.cancelEdit();
    if (folder !== "" && !this.folders.has(folder)) this.toggle(folder, cx);
    const input = InputState.new({ value });
    const edit = { kind, folder, input, error: null, armed: false, context: this.context, ...rename };
    const select = () => { if (kind === "rename") input.set_selected_range(renameSelection(value, Boolean(rename.dir))); };
    input.on("submit", (_e, cx) => this.submitEdit(edit, cx));
    // The menu popup closing takes focus back, so blur only cancels once the field has been focused again.
    input.on("blur", (_e, cx) => { if (edit.armed && this.edit === edit) { this.cancelEdit(); cx.notify(); } });
    input.on("change", (_e, cx) => { if (edit.error) { edit.error = null; cx.notify(); } });
    this.edit = edit;
    input.focus();
    select();
    cx.timer.after(600, (cx) => { if (this.edit !== edit) return; input.focus(); select(); edit.armed = true; cx.notify(); });
  }

  cancelEdit() {
    this.edit?.input.release();
    this.edit = null;
  }

  submitEdit(edit, cx) {
    if (this.edit !== edit) return;
    const name = edit.input.value().trim();
    const renaming = edit.kind === "rename";
    if (renaming && name === edit.original) { this.cancelEdit(); cx.notify(); return; }
    const error = validateName(name, (this.entries.get(edit.folder) ?? []).map((e) => e.name));
    if (error) { edit.error = error; cx.notify(); return; }
    const { context, folder, original } = edit;
    const parent = folder ? `${context.cwd}/${folder}` : context.cwd;
    this.cancelEdit();
    cx.notify();
    if (renaming) {
      this.runChange(renameCommand(parent, original, name), context, folder, "Could not rename " + original,
        () => this.moveState(folder ? `${folder}/${original}` : original, folder ? `${folder}/${name}` : name), cx);
      return;
    }
    this.runChange(newItemCommand(edit.kind === "new-folder" ? "folder" : "file", parent, name), context, folder, "Could not create " + name, null, cx);
  }

  moveState(from, to) {
    const move = (p) => moveTreePath(p, from, to);
    this.folders = new Set([...this.folders].map(move));
    this.entries = new Map([...this.entries].map(([p, e]) => [move(p), e]));
    this.pending = new Set([...this.pending].map(move));
    if (this.file) this.file = move(this.file);
  }

  editRow(depth, t) {
    const edit = this.edit;
    return v_flex().id("files-edit").flex_none()
      .on_key_down((e, cx) => { if (e.key === "escape") { this.cancelEdit(); cx.stop_propagation(); cx.notify(); } })
      .child(h_flex().h(28).pl(8).pr(8).items_center()
        .child(guides(depth, t))
        .child((edit.kind === "new-folder" || edit.dir ? image("mods/my-files/icons/material/folder.svg") : image("mods/my-files/icons/material/file.svg")).size(16).flex_none().mr(7))
        .child(Input.new(edit.input).flex_1().min_w(0).h(24).px(6).border_1().border_color(edit.error ? t.ansi1 : t.accent).bg(t.background).text_size(13).text_color(t.foreground)))
      .when(Boolean(edit.error), el => el.child(div().pl(8 + depth * INDENT + 23).pb(2).text_size(11).text_color(t.ansi1).child(edit.error)));
  }

  // Closes a folder and every folder inside it; "" is the Panel root.
  collapse(path) {
    for (const folder of [...this.folders]) if (path === "" || folder === path || folder.startsWith(path + "/")) {
      this.folders.delete(folder);
      this.entries.delete(folder);
    }
  }

  refreshIfDue(cx) {
    const active = window()?.active !== false, context = this.context;
    const refocused = active && this.windowActive === false;
    this.windowActive = active;
    if (!context) return;
    if (refocused && (context.dirtyAt || !context.watch)) context.catchUp = true;
    if (!active || this.loading) return;
    const now = Date.now();
    if (context.catchUp || (context.dirtyAt && now >= context.watchAt) || now >= context.pollAt) this.refresh(cx);
  }

  watch(root, context, cx) {
    if (context.on || context.watch?.root === root) return;
    context.watch?.pending?.cancel();
    const watch = { root };
    context.watch = watch;
    cx.spawn(async cx => {
      try {
        while (this.context === context && context.watch === watch) {
          watch.pending = watchFolder(root);
          const paths = await watch.pending;
          if (paths.length && context.watch === watch && this.current(context)) {
            context.dirtyAt = Date.now() + 1;
            this.refreshIfDue(cx);
          }
        }
      } catch {
        if (context.watch === watch) context.watch = null;
      }
    });
  }

  current(context) {
    return this.context === context && key() === context.key;
  }

  async loadFolder(path, context) {
    const { on, cwd: root } = context;
    const entries = await directory(path ? under(root, path) : root, on);
    if (!this.current(context) || (path && !this.folders.has(path))) return;
    const used = [...this.entries.entries()].filter(([p]) => p !== path).reduce((n, [, e]) => n + e.length, 0);
    this.entries.set(path, entries.slice(0, Math.max(0, Math.min(PER_FOLDER, TOTAL - used))).sort((a, b) => Number(b.dir) - Number(a.dir) || a.name.localeCompare(b.name)));
    if (entries.length > PER_FOLDER || used + entries.length > TOTAL) this.limited = true;
  }

  refresh(cx) {
    const { cwd, on } = location(), next = key();
    const visiting = next !== this.context?.key;
    if (visiting) {
      if (this.context) {
        this.saved.set(this.context.key, { folders: this.folders, file: this.file });
        this.context.watch?.pending?.cancel();
      }
      this.cancelEdit();
      const saved = this.saved.get(next);
      this.context = { key: next, cwd, on, dirtyAt: 0 }; this.root = cwd; this.on = on; this.entries = new Map(); this.folders = new Set(saved?.folders);
      this.pending = new Set(); this.marks = {}; this.show(null); this.error = null; this.limited = false;
      this.loading = false;
      if (saved?.file) this.show(saved.file, cx);
    }
    this.askPlatform(on, cx);
    const context = this.context;
    const now = Date.now();
    if (!cwd) {
      context.catchUp = false;
      context.dirtyAt = 0;
      context.pollAt = now + 10000;
      return;
    }
    if (this.loading) return;
    if (context.catchUp && !context.dirtyAt) context.dirtyAt = now + 1;
    const request = {
      after: visiting ? now + 1 : context.dirtyAt || (context.lastStatus ?? -1) + 1,
      visiting,
      urgent: visiting || context.catchUp,
      allowInactive: visiting,
    };
    context.catchUp = false;
    context.pollAt = context.watchAt = now + 10000;
    this.loading = true;
    this.limited = false;
    cx.spawn(async cx => {
      try {
        this.watch(cwd, context, cx);
        const dirtyAtListing = context.dirtyAt;
        for (const path of ["", ...this.folders]) {
          if (!this.current(context)) return;
          await this.loadFolder(path, context);
        }
        const top = await exec("git", ["rev-parse", "--show-toplevel"], { cwd, on }).catch(() => null);
        if (!this.current(context)) return;
        const marks = {};
        let covered = dirtyAtListing;
        if (top?.code === 0) {
          const root = top.stdout.trim();
          const scan = await repoStatus(root, on, request, cx, () => this.context === context);
          if (!scan || !this.current(context)) return;
          const { status, started, pollAt, watchAt } = scan;
          context.lastStatus = started;
          context.pollAt = pollAt;
          context.watchAt = watchAt;
          covered = Math.min(dirtyAtListing, started);
          if (request.urgent && request.after > started) context.catchUp = true;
          if (status?.code === 0) for (const entry of status.stdout.split("\0").filter(Boolean).slice(0, TOTAL)) {
            const xy = entry.slice(0, 2);
            marks[under(root, entry.slice(3))] = xy === "??" || xy.includes("A") ? "A" : xy.includes("U") ? "U" : xy.includes("D") ? "D" : "M";
          }
        } else {
          context.watchAt = Date.now();
        }
        if (!this.current(context)) return;
        if (context.dirtyAt <= covered) context.dirtyAt = 0;
        this.marks = marks; this.error = null;
      } catch (e) { if (this.current(context)) this.error = String(e); }
      finally {
        if (this.context === context) this.loading = false;
        cx.notify();
      }
    });
  }

  toggle(path, cx) {
    if (this.folders.has(path)) {
      for (const folder of [...this.folders]) if (folder === path || folder.startsWith(path + "/")) {
        this.folders.delete(folder);
        this.entries.delete(folder);
      }
    } else {
      this.folders.add(path);
      if (!this.entries.has(path) && !this.pending.has(path)) {
        const context = this.context;
        this.pending.add(path);
        cx.spawn(async cx => {
          try { await this.loadFolder(path, context); }
          catch (e) { if (this.current(context)) this.error = String(e); }
          finally { if (this.context === context) this.pending.delete(path); cx.notify(); }
        });
      }
    }
    cx.notify();
  }

  openMarkdown(path) {
    const target = { file: normalisePath(under(this.root, path)), on: this.on ?? null };
    const choice = decide(shared("md-viewer.tabs"), target, spaces(), panes());
    if (choice.select) { run("tab.select", { id: choice.select }); return; }
    this.openPending = { target, before: viewerTabs(spaces(), panes()), at: Date.now() };
    run("tab.new", { name: path.split("/").pop(), mod: "md-viewer", props: target });
  }

  // run() returns no tab id, so a new viewer tab is bound on a later render.
  syncTabs() {
    const stored = shared("md-viewer.tabs") ?? {};
    const ready = machines().every(m => m.layout === "ready");
    const out = sync({ stored, pending: this.openPending ?? null, ready, now: Date.now() }, spaces(), panes());
    this.openPending = out.pending;
    if (out.changed) setShared("md-viewer.tabs", out.registry);
  }

  show(path, cx) {
    this.code?.release(); this.code = null; this.file = path; this.fileError = null;
    if (!path || !cx) return;
    const context = this.context, root = this.root, on = this.on;
    cx.spawn(async cx => {
      try {
        const text = await readTextFile(under(root, path), { on });
        if (this.file !== path || !this.current(context)) return;
        if (text === null) { this.fileError = "This file is no longer available"; return; }
        if (text.includes("\0")) { this.fileError = "Binary file · no text preview"; return; }
        const t = theme(), ext = path.includes(".") ? path.split(".").pop() : "txt";
        this.code = EditorState.new({ language: LANG[ext] ?? ext, readonly: true,
          value: text.length > 400000 ? text.slice(0, 400000) + "\n… (file truncated)" : text,
          syntax: { keyword: t.ansi5, string: t.ansi2, comment: t.dim, function: t.ansi4, type: t.ansi3, number: t.ansi1, constant: t.ansi6 } });
      } catch { if (this.file === path && this.current(context)) this.fileError = "Cannot preview this file (binary, too large, or unreadable)"; }
      finally { cx.notify(); }
    });
  }

  rows(prefix, depth, out, t) {
    if (out.length >= TOTAL || depth > 40) return out;
    if (this.edit && this.edit.folder === prefix && this.edit.kind !== "rename") out.push(this.editRow(depth, t));
    for (const entry of this.entries.get(prefix) ?? []) {
      if (out.length >= TOTAL) break;
      const path = prefix ? `${prefix}/${entry.name}` : entry.name, absolute = under(this.root, path), open = this.folders.has(path), mark = this.marks[absolute];
      const kind = fileKind(entry.name, entry.dir, open);
      if (this.edit?.kind === "rename" && this.edit.folder === prefix && this.edit.original === entry.name) {
        out.push(this.editRow(depth, t));
        if (entry.dir && open) this.rows(path, depth + 1, out, t);
        continue;
      }
      out.push(h_flex().id(`file-${path}`).h(28).flex_none().pl(8).pr(8).items_center().cursor_pointer().hover(s => s.bg(t.hover))
        .drag_paths([absolute], { on: this.on ?? null })
        .on_mouse_down("right", (_e, cx) => { cx.stop_propagation(); this.openMenu(path, entry, cx); })
        .on_click((_e, cx) => { this.cancelEdit(); entry.dir ? this.toggle(path, cx) : isMarkdown(entry.name) ? this.openMarkdown(path) : this.show(path, cx); })
        .child(guides(depth, t))
        .child(image(`mods/my-files/icons/material/${kind}.svg`).size(16).flex_none().mr(7))
        .child(div().flex_1().min_w(0).truncate().child(entry.name))
        .when(Boolean(mark), el => el.child(div().flex_none().ml(7).text_size(11).text_color(mark === "A" ? t.ansi2 : mark === "D" ? t.ansi1 : t.ansi3).child(mark))));
      if (entry.dir && open) this.rows(path, depth + 1, out, t);
    }
    return out;
  }

  render(cx) {
    if (key() !== this.context?.key) this.refresh(cx);
    else this.refreshIfDue(cx);
    this.syncTabs();
    const t = theme();
    const font = this.code ? settings() : null;
    const rootMenu = (_e, cx) => { cx.stop_propagation(); this.openMenu("", null, cx); };
    return v_flex().id("files").size_full().min_h(0).overflow_hidden().bg(t.chrome).text_color(t.foreground).text_size(13)
      .child(h_flex().id("files-title").h(42).flex_none().px(14).gap(8).items_center().on_mouse_down("right", rootMenu)
        .when(Boolean(this.file), el => el.child(div().id("files-back").w(20).cursor_pointer().text_color(t.muted).on_click((_e, cx) => { this.show(null); cx.notify(); }).child("←")))
        .child(div().font_semibold().truncate().child(this.root?.split(/[\\/]/).pop() || "Files"))
        .child(div().flex_1().min_w(0).truncate().text_right().text_size(12).text_color(t.dim).child(this.file ?? "")))
      .when(!this.file, el => el.child(v_flex().id("files-tree").flex_1().min_h(0).overflow_y_scrollbar().p(6).on_mouse_down("right", rootMenu).children(this.rows("", 0, [], t))
        .when(Boolean(this.error) || !this.entries.get("")?.length, el => el.child(div().p(8).text_size(12).text_color(t.dim).child(this.error || (this.loading ? "Loading files…" : this.root ? "No files" : "No folder"))))
        .when(this.limited, el => el.child(div().p(8).text_size(11).text_color(t.dim).child("File list limited to 500 entries per folder and 5,000 total")))))
      .when(Boolean(this.file), el => el.child(this.code ? Editor.new(this.code).font_family(font.font_family).text_size(font.font_size).flex_1().min_h(0) : div().p(12).text_color(t.dim).child(this.fileError || "Loading file…")));
  }
}
