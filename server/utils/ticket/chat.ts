import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import z from "zod";
import * as Events from "../../db/events.ts";
import { Streams } from "../../db/streams.ts";
import { SidecarConfig } from "../../../lib/sidecar/config.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import { errorText } from "../../../lib/text.ts";
import type { TaskFile } from "../../../shared/types/task.ts";
import { ChatWho, type TicketChat as Chat, type TicketChatPick } from "../../../shared/types/ticket.ts";
import { Parts } from "../../../shared/utils/parts.ts";
import { SessionModels } from "../../../shared/utils/session-models.ts";
import { TicketSource } from "../../../shared/utils/ticket.ts";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import { MarkdownSource } from "../edits/source.ts";
import { Agent } from "../models/agent.ts";
import { Projects } from "../projects.ts";
import { DefaultModel } from "../sessions/default-model.ts";
import { hashOf } from "../sessions/files.ts";
import { TaskFiles } from "../tasks/file.ts";
import { TaskRecord } from "../tasks/record.ts";
import { Uploads } from "../uploads.ts";
import { TicketMentions } from "./mentions.ts";
import { TicketPlacement } from "./placement.ts";

const Pick = z.object({ model: z.string().min(1), effort: z.string().optional() });

const Defaults = z.object({ model: z.string().min(1), effortLevel: z.string() }).partial();

const Stored = z.object({
  at: z.string(),
  who: z.enum(ChatWho),
  text: z.string(),
  proposal: z.string().optional(),
  assign: z.string().optional(),
  wrote: z.literal(true).optional(),
  failed: z.literal(true).optional(),
  session: z.string().optional(),
  used: z.number().optional(),
  read: z.string().optional(),
});
type Stored = z.infer<typeof Stored>;

const LIMIT = 128_000;
const TIMEOUT_MS = 10 * 60_000;
const TOOLS = ["Read", "Glob", "Grep"];
const PROPOSAL = /^<description>\n([\s\S]*?)\n<\/description>\s*$/m;
const ASSIGN = /^<assign>\s*#?([\w-]+)\s*<\/assign>\s*$/m;
const FIRST_PASS = "This ticket is now set to refine. Make your first pass.";
const CARRY =
  "This conversation has grown past its line, so it continues in a new one that starts with only what you write now. Write what the next you needs: what the ticket is for, what was decided and by whom, the questions still open, and each file you read with what it settled. Write only that.";

const live = new Set<string>();

const streamOf = (slug: string): string => `ticket-chat:${slug}`;
const pickStreamOf = (slug: string): string => `ticket-chat-pick:${slug}`;
const home = (): string => join(Sidecar.home(), "ticket-chat");
const now = (): string => new Date().toISOString();
const seenOf = (body: string): string => createHash("sha256").update(body).digest("hex").slice(0, 16);
const stored = (slug: string): Stored[] => Streams.read({ stream: streamOf(slug), schema: Stored });
const keep = (slug: string, turn: Stored): void => Streams.append({ stream: streamOf(slug), body: turn, at: turn.at });

const systemOf = (): string => {
  const user = SidecarConfig.user();
  return [
    `You are the board assistant on ${user}'s project board in the sidecar. You help ${user} turn one ticket from a draft into a description a team lead can build from without asking again.`,
    `Each message opens with the ticket as it stands: its fields, and its description whenever it changed. "Now" in that header is ${user}'s local time, so resolve every relative date against it.`,
    "A description is refined when it says what the problem is and who has it, what done looks like as checks someone can run, what is out of scope, and which files or documents of the project it touches. Read the project's folders with your tools before you say what the code does, and name the files you read. Never guess what a lookup settles.",
    "When the header names the ticket's pasted images, open every one the description links with Read before you write about it, because a screenshot often holds what the text leaves out.",
    `On a first pass, read the draft and what it points at, then write the best description you can from what you read, and ask for what is still missing as short questions above it, five at most, the most blocking first. Keep everything the draft says, and keep its headings: ${TaskFiles.PARTS.join(", ")}. When ${user} answers, write the description again with the answers in.`,
    `You never change a file yourself. To give a description, end your reply with the whole new description in Markdown between a line that holds only <description> and a line that holds only </description>, and keep its first heading as it is. While the ticket's label is to refine, the sidecar writes it into the ticket as soon as you answer, and after that ${user} takes it or not, so say in one sentence before it what you changed. Leave the block out when you have nothing to give.`,
    `When the header lists where the ticket can go, place it from that list and nowhere else, reading each one's Owns line against the files the work touches. Work inside one team's Owns goes to that team, and work that touches the Owns of several teams of one domain goes to that domain, even while you still ask about its details, because the domain's lead splits it. Give the pick as a line that holds only <assign>slug</assign>, above the description block, and say in one sentence why. Leave the line out and ask ${user} only when you cannot tell which teams' Owns the work touches, or it needs more than one domain, so nothing is placed until ${user} answers.`,
    `Write to ${user} in short plain sentences, with no preamble and no recap.`,
  ].join("\n\n");
};

const uploadsOf = (slug: string): string | undefined => {
  const folder = Uploads.folderOf(slug);
  return folder && existsSync(folder) ? folder : undefined;
};

const ticketOf = (given: string): TaskFile => {
  const file = TaskFiles.open(given);
  if (!Workstreams.isTicket(file.task)) throw new Refusal(`${file.slug} is no ticket, so it has no assistant`, 2);
  return file;
};

const headerOf = (file: TaskFile, description?: string): string => {
  const { slug, title, task } = file;
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const at = new Date().toLocaleString("en-GB", { dateStyle: "full", timeStyle: "short" });
  const fields = [
    task.bug ? "bug" : "ticket",
    `state ${task.state}`,
    `label ${Workstreams.labelOf(task)}`,
    `priority ${task.priority ?? "none"}`,
    `domain ${task.domain ?? "none"}`,
    `team ${task.team ? `#${task.team}` : "none"}`,
  ];
  const uploads = uploadsOf(slug);
  const options = TicketPlacement.optionsOf(file);
  return [
    `Now: ${at} (${zone})`,
    `Ticket: ${title} (${slug}) · ${fields.join(" · ")}`,
    ...(options ? [options] : []),
    ...(uploads ? [`Its pasted images: ${uploads}, where the description's ../uploads/${slug}/ links point`] : []),
    ...(description ? [`Its description now:\n"""\n${description}\n"""`] : []),
  ].join("\n");
};

const pickOf = (slug: string): TicketChatPick => {
  const saved = Streams.read({ stream: pickStreamOf(slug), schema: Pick }).at(-1);
  if (saved) return saved;
  const { model, effortLevel } = Defaults.catch({}).parse(DefaultModel.held());
  if (!model && !effortLevel) return { model: "sonnet", effort: "medium" };
  return { model: model ?? "sonnet", ...(effortLevel ? { effort: effortLevel } : {}) };
};

const runnerOf = (slug: string): { model: string; effort?: string } => {
  const { model, effort } = pickOf(slug);
  const level = effort ? SessionModels.levelOn(effort, model) : undefined;
  return { model, ...(level ? { effort: level.id } : {}) };
};

const read = (given: string): Chat => {
  const { slug } = ticketOf(given);
  const turns = stored(slug);
  return {
    ...pickOf(slug),
    turns: turns.map(({ at, who, text, proposal, wrote, failed }) => ({
      at,
      who,
      text,
      ...(proposal ? { proposal } : {}),
      ...(wrote ? { wrote } : {}),
      ...(failed ? { failed } : {}),
    })),
    isLive: live.has(slug),
    used: turns.findLast((one) => one.used)?.used ?? 0,
    limit: LIMIT,
  };
};

// The sidecar compacts a chat itself: past its line the old session writes what the next one needs, and the next one starts from that.
const carriedFrom = async (slug: string, session: string): Promise<string | undefined> => {
  const asked = {
    ...runnerOf(slug),
    prompt: CARRY,
    system: systemOf(),
    cwd: home(),
    resume: session,
    timeoutMs: TIMEOUT_MS,
  };
  const reply = await Agent.talk(asked).catch(() => undefined);
  return reply?.text.trim() || undefined;
};

// A run that failed may have lost its session, so the turn after it starts a new one and reads the description again.
const answer = async (file: TaskFile, text: string): Promise<Stored> => {
  const last = stored(file.slug).findLast((one) => one.who === "assistant");
  const held = last?.failed ? undefined : last?.session;
  mkdirSync(home(), { recursive: true });
  const isFull = !!held && (last?.used ?? 0) >= LIMIT;
  const carried = held && isFull ? await carriedFrom(file.slug, held) : undefined;
  const session = isFull ? undefined : held;
  const { body } = TicketSource.split(readFileSync(file.path, "utf8"));
  const seen = seenOf(body);
  const isNews = !session || seen !== last?.read;
  const project = file.task.project ? Projects.named(file.task.project) : undefined;
  const uploads = uploadsOf(file.slug);
  const reply = await Agent.talk({
    ...runnerOf(file.slug),
    prompt: [
      headerOf(file, isNews ? body.trim() : undefined),
      ...(carried ? [`What you kept from this ticket's conversation so far:\n${carried}`] : []),
      text,
    ].join("\n\n"),
    system: systemOf(),
    cwd: home(),
    addDirs: [...(project?.folders ?? []), ...(uploads ? [uploads] : [])],
    timeoutMs: TIMEOUT_MS,
    tools: TOOLS,
    ...(session ? { resume: session } : {}),
  });
  const proposal = PROPOSAL.exec(reply.text)?.[1]?.trim();
  const assign = ASSIGN.exec(reply.text)?.[1];
  return {
    at: now(),
    who: "assistant",
    text: reply.text.replace(PROPOSAL, "").replace(ASSIGN, "").trim(),
    read: seen,
    ...(proposal ? { proposal } : {}),
    ...(assign ? { assign } : {}),
    ...(reply.session ? { session: reply.session } : {}),
    ...(reply.used ? { used: reply.used } : {}),
  };
};

const isRefining = ({ task }: TaskFile): boolean => task.state === "backlog" && Workstreams.labelOf(task) === "refine";

const written = async (file: TaskFile, turn: Stored): Promise<boolean> => {
  if (!turn.proposal) return false;
  const before = readFileSync(file.path, "utf8");
  if (seenOf(TicketSource.split(before).body) !== turn.read) return false;
  const after = TicketSource.withBody(before, turn.proposal);
  const saved = await MarkdownSource.save({ base: hashOf(before), path: file.path, text: after });
  if (!saved.saved) return false;
  const parts = Parts.changed(before, after);
  TaskRecord.append(file, { ...TaskRecord.saidBy({ who: "YOU", by: "assistant" }), kind: "content", parts });
  return true;
};

const placed = (slug: string, assign: string): void => {
  try {
    TicketPlacement.place(TaskFiles.open(slug), assign);
  } catch (error) {
    console.error(`[ticket-chat] ${slug} was not placed on ${assign}: ${errorText(error)}`);
  }
};

const land = async (slug: string, turn: Stored): Promise<Stored> => {
  const file = TaskFiles.open(slug);
  if (!isRefining(file)) return turn;
  const wrote = await written(file, turn);
  if (turn.assign) placed(slug, turn.assign);
  return wrote ? { ...turn, wrote: true } : turn;
};

const run = async (file: TaskFile, text: string): Promise<void> => {
  live.add(file.slug);
  Events.publish({ topic: "ticket.chat", data: { slug: file.slug, live: true } });
  const answered = await answer(file, text).catch((error: unknown): Stored => ({
    at: now(),
    who: "assistant",
    text: errorText(error),
    failed: true,
  }));
  const turn = await land(file.slug, answered).catch(() => answered);
  keep(file.slug, turn);
  live.delete(file.slug);
  Events.publish({ topic: "ticket.chat", data: { slug: file.slug, live: false } });
};

const say = (given: string, text: string): Chat => {
  const file = ticketOf(given);
  const said = text.trim();
  if (!said) throw new Refusal("the assistant needs something to answer", 2);
  if (live.has(file.slug)) throw new Refusal("the assistant is still answering", 2);
  const turn: Stored = { at: now(), who: "you", text: said };
  keep(file.slug, turn);
  TicketMentions.record({
    text: said,
    caller: { who: "YOU" },
    where: { kind: "ticket", slug: file.slug },
    id: turn.at,
  });
  void run(file, said);
  return read(file.slug);
};

const refine = (file: TaskFile): void => {
  if (!live.has(file.slug)) void run(file, FIRST_PASS);
};

const choose = (given: string, picked: TicketChatPick): Chat => {
  const { slug } = ticketOf(given);
  Streams.append({ stream: pickStreamOf(slug), body: picked });
  return read(slug);
};

export const TicketChat = { choose, read, refine, say };
