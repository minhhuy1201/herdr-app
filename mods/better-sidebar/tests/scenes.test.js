import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";

// scenes.js draws with Herdr's own modules, which exist only inside the app.
registerHooks({
  resolve: (name, context, next) =>
    name === "gpui-kit"
      ? { url: "data:text/javascript,export const div=0,image=0;", shortCircuit: true }
      : next(name, context),
});
const { SCENES, nextScene } = await import("../views/scenes.js");

const file = (name) => new URL(`../scenes/${name}`, import.meta.url);

test("every scene has a backdrop, and its sprite is the size it claims", () => {
  for (const [name, { size }] of Object.entries(SCENES)) {
    assert.ok(existsSync(file(`${name}.png`)), name);
    if (!existsSync(file(`${name}.gif`))) continue; // Git ignores the sprites.
    const gif = readFileSync(file(`${name}.gif`));
    assert.deepEqual([gif.readUInt16LE(6) / 6, gif.readUInt16LE(8) / 6], size, name);
  }
});

test("clicking through visits every scene and comes back", () => {
  const seen = new Set();
  let name = "space";
  do {
    seen.add(name);
    name = nextScene(name);
  } while (name !== "space");
  assert.equal(seen.size, Object.keys(SCENES).length);
});
