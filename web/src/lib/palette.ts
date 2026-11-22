// Shared by the server (agent tools) and the client (mascots). No imports.

export const HUG_COLORS = {
  coral: { fill: "#ff5e57", shade: "#c9403a" },
  sun: { fill: "#ffc53d", shade: "#d69a14" },
  mint: { fill: "#2ee6a6", shade: "#17b07c" },
  sky: { fill: "#3da9ff", shade: "#1f7fd6" },
  grape: { fill: "#9b7bff", shade: "#6d4fd9" },
  pink: { fill: "#ff6fcf", shade: "#d24aa6" },
  orange: { fill: "#ff8a3d", shade: "#d4661c" },
} as const;

export const HUG_SHAPES = ["circle", "squircle", "arch", "pill", "egg", "tilt"] as const;

export type HugColor = keyof typeof HUG_COLORS;
export type HugShape = (typeof HUG_SHAPES)[number];
export const HUG_COLOR_NAMES = Object.keys(HUG_COLORS) as [HugColor, ...HugColor[]];

export function isHugColor(value: string): value is HugColor {
  return value in HUG_COLORS;
}
export function isHugShape(value: string): value is HugShape {
  return (HUG_SHAPES as readonly string[]).includes(value);
}
