import type { Ask } from "../../../shared/types/asks.ts";
import type { NoticeFeed } from "../../../shared/types/notice.ts";
import { SameAsks } from "../asks/same.ts";
import { Asks } from "../asks/store.ts";
import { ChannelSync } from "../channel/sync.ts";

const feed = (): NoticeFeed => ({ asks: SameAsks.shown() });

const settle = (ids: string[], how: "read" | "done"): Ask[] => {
  const at = new Date().toISOString();
  const closed = ids.flatMap((id) => Asks.close({ id, outcome: { how, at } }) ?? []);
  const rooms = new Set(closed.flatMap((one) => (one.kind === "mention" && one.slug ? [one.slug] : [])));
  for (const slug of rooms) ChannelSync.changed(slug);
  return closed;
};

export const NoticeFeeds = { feed, settle };
