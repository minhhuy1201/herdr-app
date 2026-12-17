import { test } from "node:test";
import assert from "node:assert/strict";
import { formatShortcut } from "../shortcut.js";

test("mac uses symbols with no separator", () => {
  assert.equal(formatShortcut("cmd-shift-p", true), "\u21e7\u2318P");
});

test("non-mac uses words joined by spaces", () => {
  assert.equal(formatShortcut("ctrl-shift-p", false), "Ctrl \u21e7 P");
});

test("cmd is Super off mac", () => {
  assert.equal(formatShortcut("cmd-k", false), "Super K");
  assert.equal(formatShortcut("cmd-k", true), "\u2318K");
});

test("secondary is cmd on mac and ctrl elsewhere", () => {
  assert.equal(formatShortcut("secondary-t", true), "\u2318T");
  assert.equal(formatShortcut("secondary-t", false), "Ctrl T");
});

test("a trailing - is the minus key", () => {
  assert.equal(formatShortcut("ctrl--", false), "Ctrl -");
  assert.equal(formatShortcut("cmd--", true), "\u2318-");
});

test("an uppercase letter adds shift", () => {
  assert.equal(formatShortcut("ctrl-P", false), "Ctrl \u21e7 P");
});

test("a two-stroke binding joins strokes with a comma", () => {
  assert.equal(formatShortcut("ctrl-k ctrl-s", false), "Ctrl K, Ctrl S");
  assert.equal(formatShortcut("cmd-k cmd-s", true), "\u2318K, \u2318S");
});

test("named keys get their labels; no binding is empty", () => {
  assert.equal(formatShortcut("escape", false), "Esc");
  assert.equal(formatShortcut("ctrl-pagedown", false), "Ctrl Page Down");
  assert.equal(formatShortcut(undefined, true), "");
});
