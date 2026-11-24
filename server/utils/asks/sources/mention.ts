import type { AskSeedOf, AskSettled } from "../../../../shared/types/asks.ts";
import type { TaskFile } from "../../../../shared/types/task.ts";
import { Notices } from "../../../../shared/utils/notices.ts";
import { Workstreams } from "../../../../shared/utils/workstream.ts";
import { ChannelFold, type Folded } from "../../channels/fold.ts";
import { ChannelSync } from "../../channels/sync.ts";
import type { AskRead, AskSource } from "./source.ts";

interface Room {
  file: TaskFile;
  folded: Folded;
}

const seedOf = ({ file: { slug, title }, folded }: Room, post: string): AskSeedOf<"mention"> | undefined => {
  const one = folded.posts.get(post);
  if (!one) return undefined;
  return {
    id: Notices.raiseId(post),
    kind: "mention",
    from: one.by,
    slug,
    source: post,
    what: Notices.raisedText(one.text),
    detail: {
      slug,
      title,
      post,
      from: one.by,
      text: one.text,
      at: one.at,
      ...(one.finished ? { finished: true } : {}),
    },
    at: one.at,
  };
};

const readRoom = (file: TaskFile): AskRead => {
  const room = { file, folded: ChannelSync.refold(file.slug) };
  const isLive = !Workstreams.isArchived(file.task.state);
  const open = isLive ? ChannelFold.raisedOf(room.folded).flatMap((post) => seedOf(room, post) ?? []) : [];
  const settled = [...room.folded.posts.values()].flatMap((one): AskSettled[] => {
    const seed = one.reach.boss && one.answered ? seedOf(room, one.id) : undefined;
    return seed && one.answered ? [{ seed, outcome: { how: "answered", at: one.answered } }] : [];
  });
  return { open, settled };
};

export const MentionSource: AskSource = {
  kinds: ["mention"],
  bySlug: true,
  read: (files) => {
    const rooms = files()
      .filter((one) => !Workstreams.isTicket(one.task))
      .map(readRoom);
    return { open: rooms.flatMap((one) => one.open), settled: rooms.flatMap((one) => one.settled ?? []) };
  },
};
