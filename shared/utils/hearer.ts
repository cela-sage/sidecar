import type { ChannelMember, ChannelPost } from "../types/channel.ts";
import type { Role } from "../types/workstream/state.ts";

export interface HearerOf {
  isDomain: boolean;
  members: ChannelMember[];
  thread: ChannelPost[];
}

const LEADS: Record<"domain" | "team", Role[]> = { domain: ["DL", "SL", "AL"], team: ["AL", "SL", "DL"] };

/** Who hears the user's words that name no one: whoever spoke last in the thread, and for a new one the channel's lead. */
const of = ({ isDomain, members, thread }: HearerOf): string | undefined => {
  const own = members.filter((one) => !one.guest);
  const last = thread.findLast((post) => members.some((one) => one.key === post.by))?.by;
  if (last) return last;
  const leads = LEADS[isDomain ? "domain" : "team"].flatMap((role) => own.filter((one) => one.role === role));
  return (leads[0] ?? own.find((one) => one.presence === "online"))?.key;
};

export const Hearer = { of };
