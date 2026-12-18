import z from "zod";

const SIDE = z.number().min(40).max(8000);

export const CanvasArtboard = z.object({
  x: z.number(),
  y: z.number(),
  w: SIDE,
  h: SIDE,
  title: z.string().optional(),
});
export type CanvasArtboard = z.infer<typeof CanvasArtboard>;

export const CanvasNote = z.object({
  x: z.number(),
  y: z.number(),
  text: z.string(),
  w: z.number().min(80).max(2000).optional(),
  kind: z.string().optional(),
});
export type CanvasNote = z.infer<typeof CanvasNote>;

// Loose, because Sidecar rewrites the file on a move and a key it does not draw is still the writer's.
export const CanvasIndex = z
  .object({
    title: z.string().optional(),
    boards: z.record(z.string(), CanvasArtboard).default({}),
    order: z.array(z.string()).default([]),
    notes: z.record(z.string(), CanvasNote).default({}),
  })
  .loose();
export type CanvasIndex = z.infer<typeof CanvasIndex>;

export const CanvasPatch = z.object({
  boards: z.record(z.string(), CanvasArtboard.pick({ x: true, y: true, w: true, h: true })).optional(),
  notes: z.record(z.string(), CanvasNote).optional(),
  drop: z.array(z.string()).optional(),
});
export type CanvasPatch = z.infer<typeof CanvasPatch>;

export const CanvasChange = z.object({ file: z.string().optional(), hash: z.string() });
export type CanvasChange = z.infer<typeof CanvasChange>;
