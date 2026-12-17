import { test } from "node:test";
import assert from "node:assert/strict";
import { entryId, modEntry, modPalettes } from "../palette-entries.js";

const known = new Map([
  ["mod.open", { args: [{ name: "name", required: true }] }],
  ["tab.close", { args: [{ name: "id", required: false }] }],
]);

test("a valid entry for a known command is accepted", () => {
  const e = modEntry({ title: "TUI sessions", command: "mod.open", args: { name: "tui" }, words: "agents", mod: "tui" }, known);
  assert.equal(e.name, "mod.open");
  assert.deepEqual(e.args, { name: "tui" });
  assert.equal(e.group, "Mod");
  assert.equal(e.words, "agents tui");
});

test("a mod's own command with no arguments is accepted", () => {
  const e = modEntry({ title: "Refresh", command: "demo.refresh", mod: "demo", group: "Demo" }, known);
  assert.equal(e.group, "Demo");
});

test("a command that is neither Herdr's nor the mod's own is skipped", () => {
  assert.equal(modEntry({ title: "X", command: "other.run", mod: "demo" }, known), null);
});

test("a wrong shape is skipped", () => {
  assert.equal(modEntry({ title: "", command: "mod.open", args: { name: "a" }, mod: "m" }, known), null);
  assert.equal(modEntry({ title: "X", command: 5, mod: "m" }, known), null);
  assert.equal(modEntry({ title: "X", command: "mod.open", args: [], mod: "m" }, known), null);
  assert.equal(modEntry({ title: "X", command: "mod.open", args: {}, mod: "m" }, known), null);
  assert.equal(modEntry({ title: "X", command: "tab.close", args: { id: 3 }, mod: "m" }, known), null);
  assert.equal(modEntry({ title: "X", command: "tab.close", args: { nope: "a" }, mod: "m" }, known), null);
});

test("entryId ignores argument key order", () => {
  assert.equal(entryId("c", { a: 1, b: { y: 1, x: 2 } }), entryId("c", { b: { x: 2, y: 1 }, a: 1 }));
});

function fakeFs(files) {
  return {
    readdir: async () => Object.keys(files),
    readFile: async (path) => {
      const name = path.split("/").at(-2);
      if (files[name] === undefined) throw new Error("ENOENT");
      return files[name];
    },
    exists: async (path) => path.endsWith("/tui/main.js"),
  };
}

test("modPalettes lists entries and skips an unreadable manifest", async () => {
  const fs = fakeFs({
    tui: JSON.stringify({ palette: [{ title: "TUI", command: "mod.open", args: { name: "tui" } }, "junk"] }),
    broken: "{not json",
    gone: undefined,
    plain: JSON.stringify({}),
  });
  const found = await modPalettes("/root", fs);
  assert.deepEqual(found.map((p) => [p.mod, p.title]), [["tui", "TUI"]]);
});

test("modPalettes skips mod.open to a mod with no main.js", async () => {
  const fs = fakeFs({ a: JSON.stringify({ palette: [{ title: "B", command: "mod.open", args: { name: "b" } }] }), b: "{}" });
  assert.deepEqual(await modPalettes("/root", fs), []);
});

test("modPalettes returns nothing when the mods folder is unreadable", async () => {
  const fs = { readdir: async () => { throw new Error("no"); } };
  assert.deepEqual(await modPalettes("/root", fs), []);
});
