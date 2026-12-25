// Spaces and agents in one block. Combined (the default): tabs for Spaces, with
// each space's tabs and agents under it, and Agents. With `combined: false` in the settings: the
// two lists one above the other, as two blocks of this mod would draw them.
import { v_flex, h_flex } from "gpui-base";
import { agents, theme, setAgentOrder, settings, window } from "herdr";
import { Spaces } from "./spaces.js";
import { Agents } from "./agents.js";
import { TEXT, Badge, Rail } from "./ui.js";
import { headerInset } from "./traffic-lights.js";
import { SCENES, Scene, nextScene } from "./scenes.js";

const TABS = ["spaces", "agents"];
const TAB_BAR = 40; // tabBar()'s height with its padding and margin.
const SCENE_MS = 10 * 60 * 1000;

export class Lists {
  init(props, cx) {
    this.spaces = new Spaces();
    this.spaces.init(props, cx);
    this.agents = new Agents();
    this.agents.init(props, cx);
    const saved = localStorage.getItem("lists.tab");
    this.tab = TABS.includes(saved) ? saved : "spaces";
    const scene = localStorage.getItem("lists.scene");
    this.scene = scene in SCENES ? scene : "space";
    this.height = 0;
    this.listHeight = null;
    cx.timer.every(SCENE_MS, (cx) => this.changeScene(cx));
  }

  changeScene(cx) {
    this.scene = nextScene(this.scene);
    localStorage.setItem("lists.scene", this.scene);
    cx.notify();
  }

  // Room under the list, once both it and the block have been measured. Measured sizes
  // are on screen, zoom included; what a mod draws is scaled by zoom afterwards.
  room() {
    return this.listHeight === null ? 0 : Math.max(0, (this.height - this.listHeight) / settings().zoom - TAB_BAR);
  }

  measure(change, cx) {
    const before = this.room();
    change();
    if (this.room() !== before) cx.notify();
  }

  pick(tab, cx) {
    this.tab = tab;
    localStorage.setItem("lists.tab", tab);
    cx.notify();
  }

  render() {
    const t = theme();
    const collapsed = this.spaces.collapsed();
    const root = v_flex()
      .id("better-sidebar-lists")
      .size_full()
      .min_h(0)
      .bg(t.chrome)
      .text_size(TEXT.body)
      .relative()
      .on_size_change((size, cx) => {
        // The scene is drawn to the exact width.
        if (size.width !== this.spaces.width) cx.notify();
        this.spaces.resized(size, cx);
        this.measure(() => (this.height = size.height), cx);
      });
    this.spaces.under = null;
    this.spaces.above = null;
    // The rail has no room for tabs: both lists, as numbers.
    if (!this.spaces.settings.combined || collapsed)
      return root
        .child(
          v_flex()
            .flex_1()
            .min_h(0)
            .child(this.spaces.header(t, collapsed))
            .child(this.spaces.body(t, collapsed)),
        )
        .child(v_flex().flex_1().min_h(0).child(this.agents.render()));

    const view = this.agents.readView();
    root.child(this.tabBar(t, view));
    if (this.tab !== "spaces") return root.child(this.agents.render({ view, heading: false }));

    // Spaces, each with its tabs and agents beneath in tab order, so rows don't move as
    // their state changes; next-agent keys follow that order.
    const nested = { ...view, sort: { id: "grouped" }, byPriority: false, nested: true };
    const order = [];
    const all = agents();
    // Pinned agents go above every space, in the Agents tab's Pinned group.
    const pinned = view.groups.find((g) => g.id === "pinned");
    const pins = pinned?.members.map((a) => a.address) ?? [];
    order.push(...pins);
    this.spaces.above = () => (pinned ? this.agents.groupRows(pinned, 0, view, t) : []);
    const nest = (lines, row) => h_flex().children(lines.map((l) => Rail(l))).child(row.flex_1().min_w(0));
    // A space's agents hang from its line; a main space's worktrees come after them,
    // so its line carries on, and a worktree's own agents sit one step further in.
    // Every tab shows: a tab with agents as its agents, any other as itself.
    const plain = (tab) => !all.some((a) => a.tab === tab.id);
    this.spaces.under = ({ w, tree, kids }) => {
      const items = w.tabs.flatMap((tab) =>
        plain(tab)
          ? tab.settled ? [] : [{ tab }]
          : all.filter((a) => a.tab === tab.id && !pins.includes(a.address)).map((a) => ({ a })),
      );
      order.push(...items.filter((x) => x.a).map((x) => x.a.address));
      const before = tree ? [tree.startsWith("└") ? "" : "│"] : [];
      return items.flatMap((x, i) => {
        const last = i === items.length - 1 && !kids;
        const [row, ...subs] = x.a
          ? this.agents.agentWithSubs(x.a, i, nested, t)
          : [this.agents.tabRow(w, x.tab, t)];
        return [nest([...before, last ? "└" : "├"], row), ...subs.map((s) => nest([...before, last ? "" : "│"], s))];
      });
    };
    const body = this.spaces.body(t, false, (size, cx) =>
      this.measure(() => (this.listHeight = size.height), cx),
    );
    setAgentOrder(order);
    root.child(body);
    const room = this.room();
    if (!room) return root;
    return root.child(
      Scene({
        name: this.scene,
        width: this.spaces.width / settings().zoom,
        height: this.height / settings().zoom,
        room,
        onClick: (_e, cx) => this.changeScene(cx),
      }),
    );
  }

  // Tabs side by side from the left, the picked one filled.
  tabBar(t, view) {
    const tab = (id, label, count) =>
      h_flex()
        .id(`lists-tab-${id}`)
        .px(10)
        .h(24)
        .gap(5)
        .justify_center()
        .items_center()
        .cursor_pointer()
        .text_size(TEXT.label)
        .font_medium()
        .text_color(this.tab === id ? t.foreground : t.dim)
        .when(this.tab === id, (el) => el.bg(t.selected))
        .when(this.tab !== id, (el) => el.hover((s) => s.bg(t.hover).text_color(t.foreground)))
        .on_click((_e, cx) => this.pick(id, cx))
        .child(label)
        // The count badge the group headers use.
        .when(count !== null, (el) => el.child(Badge(count)));
    return h_flex()
      .pl(headerInset(window(), 8))
      .pr(8)
      .pt(6)
      .pb(6)
      .mb(4)
      .flex_none()
      .gap(6)
      .items_center()
      .child(
        h_flex()
          .flex_1()
          .gap(2)
          .child(tab("spaces", "Spaces", null))
          .child(tab("agents", "Agents", view.count)),
      )
      .when(this.tab === "agents", (el) => el.child(this.agents.sortMenu()));
  }
}
