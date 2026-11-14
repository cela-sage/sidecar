import * as Events from "../../db/events.ts";
import type { Ask } from "../../../shared/types/asks.ts";
import type { NoticeFeed } from "../../../shared/types/notices.ts";
import { Asks } from "../asks/store.ts";
import { ChannelSync } from "../channels/sync.ts";
import { NoticeHidden } from "./hidden.ts";

const feed = (): NoticeFeed => ({
  asks: Asks.open(),
  earlier: Asks.earlier(),
  hidden: Object.keys(NoticeHidden.all()),
});

const hide = (ids: string[], isHidden: boolean): void => {
  if (isHidden) NoticeHidden.mark(ids);
  else NoticeHidden.clear(ids);
  Events.publish({ topic: "notices.changed", data: {} });
};

const settle = (ids: string[], how: "read" | "done"): Ask[] => {
  const at = new Date().toISOString();
  const closed = ids.flatMap((id) => Asks.close({ id, outcome: { how, at } }) ?? []);
  const rooms = new Set(closed.flatMap((one) => (one.kind === "mention" && one.slug ? [one.slug] : [])));
  for (const slug of rooms) ChannelSync.changed(slug);
  return closed;
};

export const NoticeFeeds = { feed, hide, settle };
