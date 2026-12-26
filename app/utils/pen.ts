let context: CanvasRenderingContext2D | undefined;

const width = (text: string, size: number): number => {
  context ??= document.createElement("canvas").getContext("2d") ?? undefined;
  if (!context) return 0;
  context.font = `500 ${size}px ${getComputedStyle(document.body).fontFamily}`;
  return Math.ceil(context.measureText(text).width);
};

export const Pen = { width };
