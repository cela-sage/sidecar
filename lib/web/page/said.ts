import z from "zod";
import { WEB_KEYS } from "./protocol.ts";

const Box = z.object({ height: z.number(), left: z.number(), top: z.number(), width: z.number() });

const Hit = Box.extend({ key: z.string(), label: z.string(), name: z.string(), path: z.string(), text: z.string() });

const Edge = z.object({ bottom: z.number(), left: z.number(), right: z.number(), top: z.number() });

const Layout = z.object({
  anchors: z.array(z.object({ label: z.string(), top: z.number() })),
  height: z.number(),
  hot: Hit.optional(),
  marks: z.array(Box.extend({ key: z.string(), label: z.string(), text: z.string() })),
  pending: z.array(
    z.object({ id: z.string(), left: z.number(), path: z.string(), replacement: z.string(), top: z.number() }),
  ),
  picked: Hit.optional(),
  type: z.literal("layout"),
});

export const FramedSaid = z.discriminatedUnion("type", [
  z.object({ type: z.literal("engage") }),
  z.object({ type: z.literal("found"), active: z.number(), matches: z.number() }),
  z.object({ type: z.literal("key"), key: z.enum(WEB_KEYS) }),
  Layout,
  z.object({ type: z.literal("link"), href: z.string() }),
  z.object({ type: z.literal("over"), href: z.string().optional() }),
  z.object({ type: z.literal("pick"), hit: Hit }),
  z.object({ type: z.literal("ready") }),
  z.object({ type: z.literal("reveal"), top: z.number() }),
  z.object({ type: z.literal("run"), cell: z.string() }),
  z.object({ type: z.literal("scrolled"), x: z.number(), y: z.number() }),
  z.object({ type: z.literal("select"), selection: z.object({ end: Edge, hit: Hit, quote: z.string() }).optional() }),
  z.object({ type: z.literal("wheel"), delta: z.number() }),
]);

export type FramedSaid = z.infer<typeof FramedSaid>;
