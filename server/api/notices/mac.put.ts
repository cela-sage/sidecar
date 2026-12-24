import z from "zod";
import { SidecarConfig } from "~~/lib/config";
import type { MacNotices } from "~~/shared/types/notice";

const Body = z.object({ isOn: z.boolean() });

export default defineEventHandler(async (event): Promise<MacNotices> => {
  const { isOn } = await readValidatedBody(event, Body.parse);
  SidecarConfig.write({ macNotices: isOn });
  return { isOn };
});
