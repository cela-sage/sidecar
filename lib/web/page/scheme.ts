import { styleOf } from "./blocks.ts";

const CLEAR = "rgba(0, 0, 0, 0)";

const isDark = (color: string): boolean => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d");
  if (!context) return false;
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red = 0, green = 0, blue = 0] = context.getImageData(0, 0, 1, 1).data;
  return red * 0.299 + green * 0.587 + blue * 0.114 < 128;
};

const paints = (el: Element): boolean => {
  const look = styleOf(el);
  return !!look && (look.backgroundColor !== CLEAR || look.backgroundImage !== "none");
};

// Dark text on no background was written for a browser's white, so that page keeps the white in the dark theme too.
export const schemeOf = (theme: string): string => {
  const { body, documentElement: root } = document;
  root.style.colorScheme = "";
  if (!body || paints(root) || paints(body)) return theme;
  return isDark(styleOf(body)?.color ?? "") ? "light" : theme;
};
