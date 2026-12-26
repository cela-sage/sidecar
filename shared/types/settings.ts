import z from "zod";

export const ThemePick = z.enum(["auto", "dark", "light"]);
export type ThemePick = z.infer<typeof ThemePick>;

export const ChatDetail = z.enum(["answers", "default", "verbose"]);
export type ChatDetail = z.infer<typeof ChatDetail>;

export const WindowSettings = z.object({
  chatDetail: ChatDetail.optional(),
  hasLatest: z.boolean().optional(),
  theme: ThemePick.optional(),
});
export type WindowSettings = z.infer<typeof WindowSettings>;

export const SettingRow = z.object({
  name: z.string(),
  about: z.string(),
  takes: z.string(),
  now: z.string().optional(),
});
export type SettingRow = z.infer<typeof SettingRow>;
