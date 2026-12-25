// The scenes under the spaces list: Clawd, animated, on a backdrop of dots.
// Sprites are Anthropic's, from claude.dev; the backdrops are drawn for this mod.
import { div, image } from "gpui-kit";

const PX = 3; // Screen pixels per sprite pixel.
export const BACKDROP = { width: 486, height: 2070, below: 540 }; // `below`: its rows under the floor.
const FLOOR = 0.3; // Where Clawd stands, as a share of the block's height.

// Sprite size in its own pixels; `lift` is how far above the floor it floats;
// `backdrop` borrows another scene's.
export const SCENES = {
  space: { size: [40, 30], lift: 40 },
  pool: { size: [39, 31], lift: 40 },
  kite: { size: [37, 33] },
  walk: { size: [24, 18] },
  skateboard: { size: [28, 29] },
  car: { size: [50, 33] },
  scooter: { size: [32, 27], backdrop: "car" },
  bike: { size: [31, 29], backdrop: "skateboard" },
  globe: { size: [48, 36] },
  ice: { size: [37, 33] },
  gift: { size: [38, 35] },
  snowman: { size: [50, 33] },
  dive: { size: [24, 23], lift: 40 },
};

const NAMES = Object.keys(SCENES);

export function nextScene(name) {
  return NAMES[(NAMES.indexOf(name) + 1) % NAMES.length];
}

// The floor's height in a block `height` tall, and how much to enlarge the backdrop
// so that it reaches both ends of the block.
export function placement(height) {
  const scale = Math.max(1, height / BACKDROP.height);
  return { scale, floor: Math.min(Math.round(height * FLOOR), Math.floor(BACKDROP.below * scale)) };
}

// Fills `room`, what the list leaves of a block `height` tall. Everything is placed
// from the block's bottom, so a longer list covers the scene instead of moving it.
export function Scene({ name, width, height, room, onClick }) {
  const { size, lift = 0, backdrop = name } = SCENES[name];
  const [w, h] = size.map((n) => n * PX);
  const { floor, scale } = placement(height);
  const picture = (file) => image(`mods/better-sidebar/scenes/${file}`).absolute();
  return (
    div()
      .id("sidebar-scene")
      .absolute()
      .left(0)
      .bottom(0)
      .w(width)
      .h(room)
      .overflow_hidden()
      .cursor_pointer()
      .accessibility_label("Next scene")
      .on_click(onClick)
      .child(
        picture(`${backdrop}.png`)
          .left(Math.round((width - BACKDROP.width * scale) / 2))
          .bottom(floor - BACKDROP.below * scale)
          .w(BACKDROP.width * scale)
          .h(BACKDROP.height * scale),
      )
      // Covered entirely, it would still cost a redraw per frame.
      .when(room > floor + lift, (el) =>
        el.child(picture(`${name}.gif`).left(Math.round((width - w) / 2)).bottom(floor + lift).w(w).h(h)),
      )
  );
}
