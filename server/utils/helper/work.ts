import { SidecarConfig } from "../../../lib/config.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { ChannelPost } from "../../../shared/types/channel.ts";
import type { Helper } from "../../../shared/types/helper.ts";
import { ChannelNote } from "../../../shared/utils/channel/note.ts";
import { HelperJob } from "../../../shared/utils/helper.ts";
import { QuoteNotes } from "../../../shared/utils/quote/index.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { OwnPage } from "../artifact/own-page.ts";
import { Reach, type Author } from "../channel/reach.ts";
import { ChannelSync } from "../channel/sync.ts";
import { ChiefOfStaff } from "../chief.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { ChatAsked } from "../notice/asked.ts";
import { TaskCaller } from "../workstream/caller.ts";
import { HelperRoom } from "./room.ts";
import { HelperStarts } from "./start.ts";
import { HelperStore } from "./store.ts";
import { HelperThread } from "./thread.ts";

export interface HelperWords {
  room: string;
  author: Author;
  text: string;
  thread?: string;
}

export interface HelperDone {
  session: string;
  result?: string;
}

interface HelperSaid {
  by: string;
  text: string;
}

export interface HelperTold extends HelperSaid {
  helper: Helper;
}

interface Telling extends HelperSaid {
  key: string;
}

const tell = async ({ key, by, text }: Telling): Promise<boolean> => {
  const sent = await deliver({ key, text, ...(by === "YOU" ? { fromPlugin: OwnPage.ORIGIN } : { from: by }) });
  if (!sent.delivered) console.error(`[helper] ${key} did not take the words of its thread: ${sent.reason}`);
  return sent.delivered;
};

/** Keeps words written to a little one in its thread, which puts it back to work. */
const record = ({ helper, by, text }: HelperTold): string => {
  const { id } = HelperThread.post({ room: helper.room, by, text, thread: helper.id, to: HelperJob.keyOf(helper) });
  HelperStore.put({ ...helper, phase: HelperJob.next(helper.phase, "texted"), doneAt: undefined });
  return id;
};

/** What the user writes in a little one's own chat stays in its thread too. */
const heardDirect = (key: string, text: string): void => {
  const helper = HelperStore.byKey(key);
  if (!helper || HelperJob.keyOf(helper) !== key) return;
  HelperThread.reached({ room: helper.room, id: record({ helper, by: "YOU", text }), key, isTold: true });
};

/** What the user writes to nobody in particular in the room is Chief of Staff's to answer, there or with a little one. */
const askChief = async ({ room, text, thread }: Omit<HelperWords, "author">): Promise<ChannelPost> => {
  const chief = ChiefOfStaff.lasting(ChannelSync.open(room).task.project);
  if (!chief) throw new Refusal("there is no Chief of Staff here to read this yet", 2);
  const { key } = chief;
  HelperRoom.join({ room, key, role: "EA", title: "Chief of Staff" });
  const { id } = HelperThread.post({ room, by: "YOU", text, to: key, ...filled({ thread }) });
  const speaker = Reach.speakerOf({ by: "YOU" });
  const note = Reach.note({ kind: "member", slug: room, speaker, text, post: id, thread: thread ?? id });
  const sent = await deliver({ key, text: note, slug: room, isRelay: false, fromPlugin: ChannelNote.HIS });
  return HelperThread.reached({ room, id, key, isTold: sent.delivered });
};

const askLittle = async (held: Helper, { by, text }: HelperSaid): Promise<ChannelPost> => {
  const isGone = HelperJob.isHome(held);
  const helper = isGone ? await HelperStarts.again({ helper: held, by, text }) : held;
  const key = HelperJob.keyOf(helper);
  const id = record({ helper, by, text });
  const isTold = isGone || (await tell({ key, by, text }));
  if (!isTold) HelperStore.move(HelperStore.of(helper.id) ?? helper, { event: "stopped" });
  return HelperThread.reached({ room: helper.room, id, key, isTold });
};

/** Words in the room go to the little one of their thread, and anywhere else they are between the user and Chief of Staff. */
const hear = async ({ room, author, text, thread }: HelperWords): Promise<ChannelPost> => {
  const { by, who } = author;
  if (who !== "YOU" && who !== "EA")
    throw new Refusal("a little one texts its thread with its message tool, and nobody else writes in this room", 2);
  const post = thread ? ChannelSync.refold(room).posts.get(thread) : undefined;
  if (thread && !post) throw new Refusal(`no post ${thread} in this channel`, 2);
  const root = post?.thread ?? post?.id;
  const helper = root ? HelperStore.of(root) : undefined;
  if (helper) return await askLittle(helper, { by, text });
  if (who === "YOU") return await askChief({ room, text, ...filled({ thread: root }) });
  if (!root) throw new Refusal('a new job here starts with sidecar helper start "<title>" "<brief>"', 2);
  return HelperThread.post({ room, by, text, thread: root });
};

/** The user's emoji on what a little one wrote before its job is done answers it, so it hears it at once. */
const heardReaction = async (post: ChannelPost, emoji: string): Promise<void> => {
  const helper = HelperStore.byKey(post.by);
  if (!helper || !HelperJob.isOpen(helper) || HelperJob.keyOf(helper) !== post.by) return;
  const at = new Date(post.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const text = QuoteNotes.textOf([{ source: `About your answer at ${at}:`, quote: post.text, note: emoji }]);
  if (await tell({ key: post.by, by: "YOU", text })) HelperStore.move(helper, { event: "texted" });
};

// The user still waits for this answer, so the Mac rings for it as for one to their own words.
const tellChief = async ({ id, project, room, title }: Helper, result: string[]): Promise<void> => {
  const chief = ChiefOfStaff.lasting(project);
  if (!chief) return;
  const user = SidecarConfig.user();
  const thread = JSON.stringify({ kind: "thread", channel: room, post: id });
  const text = [
    `Your little one is done with "${title}". What it last texted ${user}:`,
    ...result,
    `Text ${user} the result in a line or two, with its thread attached: ${thread}`,
  ].join("\n\n");
  const sent = await deliver({ key: chief.key, text });
  if (sent.delivered) ChatAsked.put(chief.key);
  else console.error(`[helper] Chief of Staff did not hear that ${id} is done: ${sent.reason}`);
};

/** A little one says its job is done, and stays until the user has seen the result. */
const done = async ({ session, result }: HelperDone): Promise<Helper> => {
  const { key } = TaskCaller.of(session);
  const helper = key ? HelperStore.byKey(key) : undefined;
  if (!key || !helper) throw new Refusal("only a little one has a job to be done with here", 2);
  if (result) await HelperThread.text({ helper, key, text: result });
  const told = HelperThread.newestOf(helper, key);
  if (!told.length)
    throw new Refusal(
      `${SidecarConfig.user()} has read nothing of yours yet, so give the result: sidecar helper done "<result>"`,
      2,
    );
  const phase = HelperJob.next(helper.phase, "done");
  const finished = HelperStore.put({ ...helper, phase, doneAt: new Date().toISOString() });
  void tellChief(finished, told).catch((error: unknown) =>
    console.error(`[helper] could not tell Chief of Staff that ${helper.id} is done`, error),
  );
  return finished;
};

export const HelperWork = { done, hear, heardDirect, heardReaction };
