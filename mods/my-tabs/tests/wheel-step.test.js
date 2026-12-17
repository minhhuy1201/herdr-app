import { test } from "node:test";
import assert from "node:assert/strict";
import { createWheel } from "../wheel-step.js";

const px = (y, touch_phase = "moved") => ({ delta: { x: 0, y }, touch_phase });
const lines = (y) => ({ delta: { x: 0, y: y * 20 }, delta_lines: { x: 0, y }, touch_phase: "moved" });

test("a line delta steps once, by sign", () => {
  const w = createWheel();
  assert.equal(w(lines(1), 0), "tab.prev");
  assert.equal(w(lines(-3), 1), "tab.next");
  assert.equal(w(lines(0), 2), null);
});
test("a short swipe moves one tab", () => {
  const w = createWheel();
  const out = [5, 5, 5, 5, 5, 5].map((y, i) => w(px(y), 1000 + i * 16));
  assert.deepEqual(out.filter(Boolean), ["tab.prev"]);
});
test("small events below the threshold do nothing", () => {
  const w = createWheel();
  assert.equal(w(px(-10), 1000), null);
  assert.equal(w(px(-5), 1016), null);
});
test("a long swipe goes one tab per 60 px, no faster than every 100 ms", () => {
  const w = createWheel();
  let steps = 0, t = 1000;
  for (let i = 0; i < 40; i++, t += 16) if (w(px(10), t)) steps++;
  // 640 ms of 10 px events: first at 20 px, then each 60 px, rate-limited.
  assert.ok(steps >= 2 && steps <= 7, `steps=${steps}`);
});
test("the rate limit holds a step until 100 ms have passed", () => {
  const w = createWheel();
  assert.equal(w(px(20, "started"), 1000), "tab.prev");
  // 60 px more within 100 ms: enough distance, too soon.
  assert.equal(w(px(60), 1050), null);
  assert.equal(w(px(1), 1100), "tab.prev");
});
test("a change of direction starts a new gesture", () => {
  const w = createWheel();
  assert.equal(w(px(15), 1000), null);
  assert.equal(w(px(-20), 1010), "tab.next");
});
test("a pause of over 250 ms starts a new gesture", () => {
  const w = createWheel();
  assert.equal(w(px(15), 1000), null);
  assert.equal(w(px(15), 1300), null);
  assert.equal(w(px(5), 1316), "tab.prev");
});
test("a started phase resets the accumulator", () => {
  const w = createWheel();
  assert.equal(w(px(15), 1000), null);
  assert.equal(w(px(15, "started"), 1010), null);
});
