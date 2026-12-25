import { setTimeout as sleep } from "node:timers/promises";
import z from "zod";
import { Documents } from "../../db/documents.ts";
import { SidecarConfig } from "../../../lib/config.ts";
import { errorText } from "../../../lib/text.ts";
import type { BriefDigest, BriefDigestLine } from "../../../shared/types/brief.ts";
import type { ChannelLine, ChannelPost } from "../../../shared/types/channel.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { Plain } from "../../../shared/utils/plain.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { ChannelSync } from "../channel/sync.ts";
import { ChannelStore } from "../channel/store.ts";
import type { Folded } from "../channel/fold.ts";
import { Agent } from "../model/agent.ts";
import { Faces } from "../conversation/list/avatar.ts";

export interface ChannelWindow {
  slug: string;
  title: string;
  posts: ChannelPost[];
  folded: Folded;
  lastLine?: string;
  cursor?: string;
}

const KIND = "brief-digest";
const POST_CHARS = 1200;
const INPUT_CHARS = 20_000;
const LINES = 8;
const WORKERS = 4;
const BUDGET_MS = 90_000;
const IDS = /\[([0-9a-f]{8}(?:\s*,\s*[0-9a-f]{8})*)\]\s*$/;
const BULLET = /^[\s*-]*(?:\d+[.)]\s*)*/;

const SYSTEM = (user: string): string =>
  `You digest one work channel of a team of AI agents for ${user}, who runs them and has not read it. You get the posts new since the last digest, oldest first, one per line as [id] author (marks): text. Answer with at most ${LINES} lines and nothing else, no heading and no preamble. Each line says one thing in plain words: what was decided, finished, blocked or asked of ${user}, naming people by the name they post under, and ends with the ids of the posts it rests on in square brackets, such as [1a2b3c4d] or [1a2b3c4d,5e6f7a8b]. Name the finished reports and the raises first and drop chatter. Use only ids from the input.`;

const Cached = z.object({
  signature: z.string(),
  lines: z.array(z.object({ text: z.string(), ids: z.array(z.string()) })),
  at: z.string(),
});

const budgetMs = (): number =>
  z.coerce.number().nonnegative().catch(BUDGET_MS).parse(process.env.SIDECAR_BRIEF_BUDGET_MS);

const isPost = (line: ChannelLine): line is ChannelPost => line.kind === "post";

const signatureOf = ({ posts }: ChannelWindow): string => `${posts[0]?.id}:${posts.at(-1)?.id}:${posts.length}`;

const authorOf = (by: string, folded: Folded): string => {
  if (by === "YOU") return SidecarConfig.user();
  const name = Faces.nameOf(by);
  const role = folded.joined.get(by)?.role;
  return role ? `${name} ${role}` : name;
};

const marksOf = (post: ChannelPost): string => {
  const marks = [
    ...(post.thread ? [`in thread ${post.thread}`] : []),
    ...(post.finished ? ["finished report"] : []),
    ...(post.reach.boss ? ["raised to the user"] : []),
  ];
  return marks.length ? ` (${marks.join(", ")})` : "";
};

const inputOf = ({ title, slug, posts, folded }: ChannelWindow): string => {
  const lines = posts.map(
    (post) => `[${post.id}] ${authorOf(post.by, folded)}${marksOf(post)}: ${Plain.of(post.text).slice(0, POST_CHARS)}`,
  );
  const kept: string[] = [];
  let chars = 0;
  for (const line of lines.toReversed()) {
    chars += line.length + 1;
    if (chars > INPUT_CHARS) break;
    kept.unshift(line);
  }
  return `Channel #${slug}, ${title}, ${posts.length} new posts.\n${kept.join("\n")}`;
};

const linesOf = (reply: string, known: Set<string>): BriefDigestLine[] =>
  reply
    .split("\n")
    .map((line) => line.replace(BULLET, "").trim())
    .filter(Boolean)
    .slice(0, LINES)
    .map((line) => {
      const hit = IDS.exec(line);
      const ids = (hit?.[1]?.split(/\s*,\s*/) ?? []).filter((id) => known.has(id));
      return { text: (hit ? line.slice(0, hit.index) : line).trim(), ids };
    });

export interface DigestWrittenOptions {
  window: ChannelWindow;
  lines: BriefDigestLine[];
  at: string;
}

const written = ({ window, lines, at }: DigestWrittenOptions): BriefDigest => ({
  slug: window.slug,
  title: window.title,
  posts: window.posts.length,
  state: "written",
  lines,
  at,
});

const cached = (window: ChannelWindow): BriefDigest | undefined => {
  const hit = Documents.get({ kind: KIND, key: window.slug, schema: Cached });
  return hit?.signature === signatureOf(window) ? written({ window, lines: hit.lines, at: hit.at }) : undefined;
};

const write = async (window: ChannelWindow): Promise<BriefDigest> => {
  const reply = await Agent.haiku({
    effort: "medium",
    prompt: inputOf(window),
    system: SYSTEM(SidecarConfig.user()),
  });
  const lines = linesOf(reply, new Set(window.posts.map((post) => post.id)));
  const at = new Date().toISOString();
  Documents.put({ kind: KIND, key: window.slug, value: { signature: signatureOf(window), lines, at } });
  return written({ window, lines, at });
};

const running = new Map<string, Promise<BriefDigest>>();

const job = (window: ChannelWindow): Promise<BriefDigest> => {
  const key = `${window.slug}@${signatureOf(window)}`;
  const pending =
    running.get(key) ??
    write(window)
      .catch((error: unknown): BriefDigest => {
        const reason = errorText(error);
        console.error(`[brief] digest of #${window.slug}`, reason);
        return { slug: window.slug, title: window.title, posts: window.posts.length, state: "failed", reason };
      })
      .finally(() => running.delete(key));
  running.set(key, pending);
  return pending;
};

const windowOf = (file: TaskFile, reader?: string): ChannelWindow => {
  const folded = ChannelSync.refold(file.slug);
  const cursor = reader ? folded.reads.get(reader) : undefined;
  const start = cursor ? folded.lines.findIndex((one) => one.id === cursor) + 1 : 0;
  return {
    slug: file.slug,
    title: file.title,
    posts: folded.lines.slice(start).filter(isPost),
    folded,
    ...filled({ lastLine: folded.lines.at(-1)?.id, cursor }),
  };
};

// A digest still running when the budget ends stays cached for the next brief, so a first brief over many channels never blocks past the budget.
const all = async (windows: ChannelWindow[]): Promise<BriefDigest[]> => {
  const ready = new Map<string, BriefDigest>();
  const queue = windows.filter((window) => {
    const hit = cached(window);
    if (hit) ready.set(window.slug, hit);
    return !hit;
  });
  const worker = async (): Promise<void> => {
    for (let window = queue.shift(); window; window = queue.shift()) ready.set(window.slug, await job(window));
  };
  const workers = Promise.all(Array.from({ length: WORKERS }, worker));
  await Promise.race([workers, sleep(budgetMs(), undefined, { ref: false })]);
  return windows.map(
    (window) =>
      ready.get(window.slug) ?? {
        slug: window.slug,
        title: window.title,
        posts: window.posts.length,
        state: "pending" as const,
      },
  );
};

export interface DigestMarkReadOptions {
  windows: ChannelWindow[];
  reader: string;
  digests: BriefDigest[];
}

const markRead = ({ windows, reader, digests }: DigestMarkReadOptions): void => {
  const done = new Set(digests.filter((one) => one.state === "written").map((one) => one.slug));
  for (const window of windows) {
    if (!done.has(window.slug) || !window.lastLine || window.cursor === window.lastLine) continue;
    ChannelStore.append(window.slug, { kind: "read", key: reader, upto: window.lastLine });
  }
};

export const ChannelDigest = { all, markRead, windowOf };
