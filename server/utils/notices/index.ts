import * as Events from "../../db/events.ts";
import { Threads } from "../comments/threads.ts";
import type {
  NoticeDoneItem,
  NoticeEarlier,
  NoticeFeed,
  NoticeFinished,
  NoticeRaise,
} from "../../../shared/types/notices.ts";
import { Notices } from "../../../shared/utils/notices.ts";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import { ChannelFold, type Folded } from "../channels/fold.ts";
import { ClaudeUpdate } from "../claude/update.ts";
import { ChannelSync } from "../channels/sync.ts";
import { Desk } from "../desk/index.ts";
import { TaskFiles } from "../tasks/file.ts";
import type { TaskFile } from "../../../shared/types/task.ts";
import { TaskHistory } from "../tasks/history.ts";
import { TaskLane } from "../tasks/lane.ts";
import { NoticeDone } from "./done.ts";
import { NoticeHidden } from "./hidden.ts";
import { NoticeRead } from "./read.ts";

const EARLIER_MS = 7 * 86_400_000;

interface Room {
  file: TaskFile;
  folded: Folded;
}

const movedTo = (slug: string, now: "finished" | "archived"): { at?: string; from?: string } => {
  const entry = TaskHistory.read(slug).findLast((one) => one.kind === "state" && one.move.now === now);
  return { at: entry?.at, from: entry?.from };
};

const raisesOf = ({ file: { slug, title }, folded }: Room): NoticeRaise[] =>
  ChannelFold.raisedOf(folded).flatMap((post) => {
    const one = folded.posts.get(post);
    return one
      ? [
          {
            slug,
            title,
            post,
            from: one.by,
            text: one.text,
            at: one.at,
            ...(one.finished ? { finished: true as const } : {}),
          },
        ]
      : [];
  });

const finishedOf = (files: TaskFile[]): NoticeFinished[] =>
  files
    .filter(({ task }) => task.state === "finished" && !Workstreams.isPermanent(task))
    .map(({ slug, title }) => {
      const { at, from } = movedTo(slug, "finished");
      return { slug, title, at: at ?? "", ...(from ? { from } : {}) };
    });

const answeredOf = ({ file: { slug }, folded }: Room): NoticeEarlier[] =>
  [...folded.posts.values()].flatMap((one) =>
    one.reach.boss && one.answered
      ? [
          {
            id: Notices.raiseId(one.id),
            at: one.answered,
            how: "answered" as const,
            who: one.by,
            where: `#${slug}`,
            what: Notices.raisedText(one.text),
          },
        ]
      : [],
  );

const decidedOf = ({ path, slug }: TaskFile): NoticeEarlier[] =>
  TaskLane.asksOf(Threads.read(path).threads).flatMap((one) =>
    one.ask.decision
      ? [
          {
            id: Notices.askId(slug, String(one.id)),
            at: one.ask.decision.at,
            how: "decided" as const,
            who: one.ask.from ?? "",
            where: `#${slug}`,
            what: String(one.body ?? ""),
          },
        ]
      : [],
  );

const archivedOf = ({ slug, title, task }: TaskFile): NoticeEarlier[] => {
  if (!Workstreams.isArchived(task.state)) return [];
  const { at, from } = movedTo(slug, "archived");
  return at
    ? [{ id: `archived:${slug}`, at, how: "archived", who: from ?? "You", where: `#${slug}`, what: title }]
    : [];
};

const earlierOf = (rooms: Room[], now: number): NoticeEarlier[] => {
  const settled = rooms.flatMap((room) => [...answeredOf(room), ...decidedOf(room.file), ...archivedOf(room.file)]);
  const marked = Object.entries(NoticeDone.all()).map(([id, { at, ...line }]): NoticeEarlier => ({
    id,
    at: new Date(at).toISOString(),
    how: "done",
    ...line,
  }));
  const newest = new Map([...settled, ...marked].map((one) => [one.id, one]));
  return [...newest.values()].filter((one) => Date.parse(one.at) >= now - EARLIER_MS);
};

const feed = (now = Date.now()): NoticeFeed => {
  const rooms = TaskFiles.all().map((file) => ({ file, folded: ChannelSync.refold(file.slug) }));
  const live = rooms.filter(({ file }) => !Workstreams.isArchived(file.task.state));
  const liveFiles = live.map(({ file }) => file);
  return {
    raises: live.flatMap(raisesOf),
    asks: Desk.asks(liveFiles),
    finished: finishedOf(liveFiles),
    updates: ClaudeUpdate.pending(),
    done: Object.keys(NoticeDone.all()),
    read: Object.keys(NoticeRead.all()),
    hidden: Object.keys(NoticeHidden.all()),
    earlier: earlierOf(rooms, now),
  };
};

const read = (ids: string[]): void => {
  NoticeRead.mark(ids);
  const posts = ids.flatMap((id) => Notices.postOf(id) ?? []);
  for (const { slug } of TaskFiles.all()) {
    const folded = ChannelSync.refold(slug);
    if (posts.some((post) => folded.posts.has(post))) ChannelSync.changed(slug, folded);
  }
  Events.publish({ topic: "notices.changed", data: {} });
};

const hide = (ids: string[], isHidden: boolean): void => {
  if (isHidden) NoticeHidden.mark(ids);
  else NoticeHidden.clear(ids);
  Events.publish({ topic: "notices.changed", data: {} });
};

const done = (items: NoticeDoneItem[]): void => {
  NoticeDone.mark(items);
  const slugs = new Set(items.filter((one) => one.id.startsWith("raise:")).flatMap((one) => one.slug ?? []));
  for (const slug of slugs) ChannelSync.changed(slug);
  Events.publish({ topic: "notices.changed", data: {} });
};

export const NoticeFeeds = { done, feed, hide, read };
