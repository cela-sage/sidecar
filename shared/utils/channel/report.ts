import type { ChannelLine, ChannelPost } from "../../types/channel.ts";

export interface ReportAsked {
  posts: ChannelPost[];
  lines: ChannelLine[];
  by: string;
}

const standing = ({ posts, lines, by }: ReportAsked): ChannelPost | undefined => {
  let last: ChannelPost | undefined;
  for (const one of posts) if (one.by === by && (!last || one.at >= last.at)) last = one;
  if (!last?.finished) return undefined;
  const { at } = last;
  return lines.some((line) => line.kind === "assign" && line.key === by && line.at > at) ? undefined : last;
};

export const Report = { standing };
