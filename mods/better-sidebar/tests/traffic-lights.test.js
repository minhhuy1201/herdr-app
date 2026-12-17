import { test } from "node:test";
import assert from "node:assert/strict";
import { headerInset } from "../views/traffic-lights.js";

const win = (over) => ({ platform: "macos", titlebar: "none", fullscreen: false, ...over });

test("a macOS window without a title bar leaves room for the traffic lights", () => {
  assert.equal(headerInset(win(), 16), 76);
});

test("fullscreen, a system title bar, or another platform keeps the default padding", () => {
  assert.equal(headerInset(win({ fullscreen: true }), 16), 16);
  assert.equal(headerInset(win({ titlebar: "system" }), 16), 16);
  assert.equal(headerInset(win({ platform: "linux" }), 8), 8);
  assert.equal(headerInset(win({ platform: "windows" }), 8), 8);
  assert.equal(headerInset(null, 8), 8);
});
