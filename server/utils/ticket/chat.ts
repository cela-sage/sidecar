import { createHash } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import z from "zod";
import * as Events from "../../db/events.ts";
import { Streams } from "../../db/streams.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { errorText } from "../../../lib/text.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { ChatWho, type TicketChat as Chat, type TicketChatPick } from "../../../shared/types/ticket.ts";
import { Parts } from "../../../shared/utils/parts.ts";
import { SessionModels } from "../../../shared/utils/session-models.ts";
import { TicketSource } from "../../../shared/utils/ticket.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { MarkdownSource } from "../edit/source.ts";
import { Agent } from "../model/agent.ts";
import { Projects } from "../project/index.ts";
import { DefaultModel } from "../model/default.ts";
import { hashOf } from "../file/touched.ts";
import { TaskFiles } from "../workstream/file.ts";
import { TaskRecord } from "../tasks/record.ts";
import { TicketMentions } from "./mentions.ts";
import { TicketPlacement } from "./placement.ts";
import { TicketPrompt } from "./prompt.ts";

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
let isStopping = false;

const streamOf = (slug: string): string => `ticket-chat:${slug}`;
const pickStreamOf = (slug: string): string => `ticket-chat-pick:${slug}`;
const home = (): string => join(Sidecar.home(), "ticket-chat");
const now = (): string => new Date().toISOString();
const seenOf = (body: string): string => createHash("sha256").update(body).digest("hex").slice(0, 16);
const stored = (slug: string): Stored[] => Streams.read({ stream: streamOf(slug), schema: Stored });
const keep = (slug: string, turn: Stored): void => Streams.append({ stream: streamOf(slug), body: turn, at: turn.at });

const ticketOf = (given: string): TaskFile => {
  const file = TaskFiles.open(given);
  if (!Workstreams.isTicket(file.task)) throw new Refusal(`${file.slug} is no ticket, so it has no assistant`, 2);
  return file;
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

// Sidecar compacts a chat itself: past its line the old session writes what the next one needs, and the next one starts from that.
const carriedFrom = async (slug: string, session: string): Promise<string | undefined> => {
  const asked = {
    ...runnerOf(slug),
    prompt: CARRY,
    system: TicketPrompt.system(),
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
  const uploads = TicketPrompt.uploadsOf(file.slug);
  const reply = await Agent.talk({
    ...runnerOf(file.slug),
    prompt: [
      TicketPrompt.header(file, isNews ? body.trim() : undefined),
      ...(carried ? [`What you kept from this ticket's conversation so far:\n${carried}`] : []),
      text,
    ].join("\n\n"),
    system: TicketPrompt.system(),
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

const land = async ({ slug, turn, isAsked }: { slug: string; turn: Stored; isAsked: boolean }): Promise<Stored> => {
  const file = TaskFiles.open(slug);
  const isRefine = isRefining(file);
  if (!isRefine && !isAsked) return turn;
  const wrote = await written(file, turn);
  if (isRefine && turn.assign) placed(slug, turn.assign);
  return wrote ? { ...turn, wrote: true } : turn;
};

// A pass the server's own stop cuts short keeps no turn, so the next boot asks it again.
const run = async (file: TaskFile, text: string): Promise<void> => {
  live.add(file.slug);
  Events.publish({ topic: "ticket.chat", data: { slug: file.slug, live: true } });
  const answered = await answer(file, text).catch((error: unknown): Stored => ({
    at: now(),
    who: "assistant",
    text: `The assistant stopped: ${errorText(error)}`,
    failed: true,
  }));
  if (answered.failed && isStopping) return;
  const turn = await land({ slug: file.slug, turn: answered, isAsked: text !== FIRST_PASS }).catch(() => answered);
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

// What a failed or cut pass was asked: your last question when nothing answered it, or else the first pass.
const askOf = (turns: Stored[]): string => {
  const last = turns.findLast(({ who, failed }) => who === "you" || !failed);
  return last?.who === "you" ? last.text : FIRST_PASS;
};

const again = (given: string): Chat => {
  const file = ticketOf(given);
  if (live.has(file.slug)) throw new Refusal("the assistant is still answering", 2);
  const turns = stored(file.slug);
  if (!turns.at(-1)?.failed)
    throw new Refusal("the assistant's last pass did not fail, so it has nothing to run again", 2);
  void run(file, askOf(turns));
  return read(file.slug);
};

const isCut = (file: TaskFile, turns: Stored[]): boolean =>
  turns.at(-1)?.who === "you" || (isRefining(file) && !turns.some(({ who }) => who === "assistant"));

// A restart ends every pass in flight with no turn kept, so the boot starts again each one still owed.
const resume = (): void => {
  for (const file of TaskFiles.all().filter(({ task }) => Workstreams.isTicket(task))) {
    const turns = stored(file.slug);
    if (!live.has(file.slug) && isCut(file, turns)) void run(file, askOf(turns));
  }
};

const stop = (): void => {
  isStopping = true;
};

const choose = (given: string, picked: TicketChatPick): Chat => {
  const { slug } = ticketOf(given);
  Streams.append({ stream: pickStreamOf(slug), body: picked });
  return read(slug);
};

export const TicketChat = { again, choose, read, refine, resume, say, stop };
