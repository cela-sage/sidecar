import { SidecarConfig } from "~~/lib/config";
import type { UserName } from "~~/shared/types/user";

export default defineEventHandler((): UserName => {
  const name = SidecarConfig.read().user?.trim();
  return name ? { name } : {};
});
