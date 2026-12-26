import z from "zod";

export const ThemePick = z.enum(["auto", "dark", "light"]);
export type ThemePick = z.infer<typeof ThemePick>;

/** How much of the agents' work a chat shows: none of it, folded, or all of it. */
export const ChatDetail = z.enum(["answers", "default", "verbose"]);
export type ChatDetail = z.infer<typeof ChatDetail>;

/** The settings the window keeps itself, where they were just changed from outside it. */
export const WindowSettings = z.object({
  chatDetail: ChatDetail.optional(),
  hasLatest: z.boolean().optional(),
  theme: ThemePick.optional(),
});
export type WindowSettings = z.infer<typeof WindowSettings>;

/** One line of `sidecar settings`. */
export const SettingRow = z.object({
  name: z.string(),
  about: z.string(),
  takes: z.string(),
  /** Its value, where the server and not the window keeps it. */
  now: z.string().optional(),
});
export type SettingRow = z.infer<typeof SettingRow>;
