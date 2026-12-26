import type { Channel, ChannelPost } from "~~/shared/types/channel";
import type { Helper } from "~~/shared/types/helper";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";
import { ChatSpot } from "../../../shared/utils/conversation/spot.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { ChannelCast, type Cast } from "../channel/cast.ts";
import { ConversationBlocks, type ConversationBlock } from "../conversation/blocks.ts";

export interface HelperThreadOf {
  cast: Cast;
  helper: Helper;
  posts: ChannelPost[];
}

const { speaker, you } = ChannelCast;

/** What its thread holds, from the brief on. */
const postsOf = ({ id }: Helper, room?: Channel): ChannelPost[] => [
  ...(room?.lines ?? []).filter((one): one is ChannelPost => one.kind === "post" && one.id === id),
  ...(room?.threads[id] ?? []),
];

const turnOf = ({ at, attached, by, id, text }: ChannelPost): ConversationTurn => ({
  at: Date.parse(at),
  row: id,
  text,
  ...(by === you.key ? { role: "user" } : { kind: "message", role: "assistant" }),
  ...filled({ attached }),
});

// The first post is the job's title over its brief, and the title already stands over the thread.
const briefOf = ({ at, id, text }: ChannelPost): ConversationTurn => ({
  at: Date.parse(at),
  kind: "note",
  out: text.replace(/^.*\n+/, ""),
  role: "system",
  row: id,
  text: "The job",
});

const spotOf = (post: ChannelPost): string => ChatSpot.of(turnOf(post));

/** The thread as the chat it is, with the brief folded on top. */
const blocksOf = ({ cast, helper, posts }: HelperThreadOf): ConversationBlock[] => {
  const byRow = new Map(posts.map(({ by, id }) => [id, by]));
  const stream = posts.map((post) => (post.id === helper.id ? briefOf(post) : turnOf(post)));
  return ConversationBlocks.of({ detail: "default", key: helper.id, open: {}, runs: [], stream }).map((block) => {
    const by = block.kind === "said" && byRow.get(block.key);
    return by && !helper.keys.includes(by) ? { ...block, by: speaker(cast, by), isNamed: true } : block;
  });
};

export const HelperThread = { blocksOf, postsOf, spotOf };
