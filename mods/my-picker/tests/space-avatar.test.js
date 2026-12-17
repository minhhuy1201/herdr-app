import { test } from "node:test";
import assert from "node:assert/strict";
import { spaceAvatar } from "../space-avatar.js";

test("a plain name gives its first letter uppercased", () => {
  assert.equal(spaceAvatar("herdr"), "H");
});

test("a leading emoji is kept whole", () => {
  assert.equal(spaceAvatar("🚀 launch"), "🚀");
});

test("a flag is two regional indicators, kept together", () => {
  assert.equal(spaceAvatar("🇻🇳 home"), "🇻🇳");
});

test("a skin tone stays on its emoji", () => {
  assert.equal(spaceAvatar("👍🏽 ok"), "👍🏽");
});

test("a ZWJ sequence is kept whole", () => {
  assert.equal(spaceAvatar("👩‍💻 dev"), "👩‍💻");
});

test("an empty name gives a question mark", () => {
  assert.equal(spaceAvatar(""), "?");
});
