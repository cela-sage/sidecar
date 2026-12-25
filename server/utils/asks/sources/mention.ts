import type { AskSeedOf, AskSettled } from "../../../../shared/types/asks.ts";
import type { NoticeRaise } from "../../../../shared/types/notice.ts";
import type { TaskFile } from "../../../../shared/types/workstream/state.ts";
import { Notices } from "../../../../shared/utils/notice.ts";
import { Workstreams } from "../../../../shared/utils/workstream/name.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import type { Folded } from "../../channel/fold.ts";
import { ChannelView } from "../../channel/view.ts";
import { ChannelSync } from "../../channel/sync.ts";
import { Faces } from "../../conversation/list/avatar.ts";
import { Seating } from "../../team/seating.ts";
import type { AskRead, AskSource } from "./source.ts";

interface Room {
  file: TaskFile;
  folded: Folded;
}

const speakerOf = ({ folded }: Room, key: string): NoticeRaise["speaker"] => {
  const joined = folded.joined.get(key);
  const agent = Faces.all().get(key);
  const role = joined?.role ?? Seating.all().get(key)?.role;
  if (!joined && !agent) return undefined;
  return { title: joined?.title ?? "", ...filled({ role, agent }) };
};

const seedOf = (room: Room, post: string): AskSeedOf<"mention"> | undefined => {
  const {
    file: { slug, title },
    folded,
  } = room;
  const one = folded.posts.get(post);
  if (!one) return undefined;
  const speaker = speakerOf(room, one.by);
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
      ...filled({ options: one.options, speaker }),
    },
    at: one.at,
  };
};

const readRoom = (file: TaskFile): AskRead => {
  const room = { file, folded: ChannelSync.refold(file.slug) };
  const isLive = !Workstreams.isArchived(file.task.state);
  const open = isLive ? ChannelView.raisedOf(room.folded).flatMap((post) => seedOf(room, post) ?? []) : [];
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
