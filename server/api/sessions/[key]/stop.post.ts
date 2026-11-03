import { OwnPage } from "~~/server/utils/own-page";
import { deliver } from "~~/server/utils/sessions/inbox";
import type { Delivery } from "~~/shared/types/session";

// The mod reads the bare action under the [[sidecar]] marker as its own, so Claude never sees it.
export default defineEventHandler((event): Promise<Delivery> => {
  OwnPage.demand(event);
  const key = getRouterParam(event, "key") || "";
  return deliver({ key, text: JSON.stringify({ do: "stop" }), canWake: false });
});
