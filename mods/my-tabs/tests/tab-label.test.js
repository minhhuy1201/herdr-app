import { test } from "node:test";
import assert from "node:assert/strict";
import { tabLabel } from "../tab-label.js";

const agent = (title, extra = {}) => ({ title, terminal: "zsh", program: { name: "Claude Code", key: "claude", agent: true }, ...extra });
const shell = { title: "zsh", terminal: "zsh", program: { name: "zsh", key: "zsh" } };

test("an unnamed tab shows its program name", () => {
  assert.equal(tabLabel({ name: "1", named: false }, shell), "zsh");
});
test("an unnamed tab with no pane shows Terminal", () => {
  assert.equal(tabLabel({ name: "1", named: false }, undefined), "Terminal");
});
test("a tab named after its program follows the agent's live title", () => {
  assert.equal(tabLabel({ name: "Claude Code", named: true }, agent("Fix login bug")), "Fix login bug");
});
test("an unnamed tab follows the agent's live title", () => {
  assert.equal(tabLabel({ name: "1", named: false }, agent("Fix login bug")), "Fix login bug");
});
test("a tab the person named keeps its name", () => {
  assert.equal(tabLabel({ name: "mine", named: true }, agent("Fix login bug")), "mine");
});
test("a title that is a path is ignored", () => {
  assert.equal(tabLabel({ name: "1", named: false }, agent("~/work/app")), "Claude Code");
  assert.equal(tabLabel({ name: "1", named: false }, agent("/usr/src")), "Claude Code");
  assert.equal(tabLabel({ name: "1", named: false }, agent("C:\\work")), "Claude Code");
});
test("a title equal to the program or terminal name is ignored", () => {
  assert.equal(tabLabel({ name: "1", named: false }, agent("Claude Code")), "Claude Code");
  assert.equal(tabLabel({ name: "1", named: false }, agent("zsh")), "Claude Code");
  assert.equal(tabLabel({ name: "1", named: false }, agent("claude")), "Claude Code");
});
test("a user@host title is ignored", () => {
  assert.equal(tabLabel({ name: "1", named: false }, agent("me@box")), "Claude Code");
});
test("a status glyph is stripped from the title", () => {
  assert.equal(tabLabel({ name: "1", named: false }, agent("\u2733 Fix login bug")), "Fix login bug");
});
test("a title starting with a bracket keeps it", () => {
  assert.equal(tabLabel({ name: "1", named: false }, agent("[prod] deploy")), "[prod] deploy");
});
test("an agent that exited goes back to the shell's name", () => {
  assert.equal(tabLabel({ name: "Claude Code", named: true }, shell), "Claude Code");
  assert.equal(tabLabel({ name: "1", named: false }, shell), "zsh");
});
