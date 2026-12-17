// macOS keeps its traffic lights at the window's top-left even when the layout draws its own
// title bar. better-main hides the brand row they sat in, so the sidebar's top row moves past
// them. 76 matches the shipped workspace-chrome header and the macOS rail width.
const MACOS_LIGHTS_INSET = 76;

export function headerInset(win, padding) {
  if (win?.platform !== "macos" || win.titlebar !== "none" || win.fullscreen) return padding;
  return MACOS_LIGHTS_INSET;
}
