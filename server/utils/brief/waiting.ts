import { readFileSync } from "node:fs";
import { SidecarConfig } from "../../../lib/config.ts";
import type { BriefDecision, BriefWaiting } from "../../../shared/types/brief.ts";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { Plain } from "../../../shared/utils/plain.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { clip } from "../../../shared/utils/text.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { RoomView } from "../channel/view.ts";
import { ChannelSync } from "../channel/sync.ts";
import { Threads } from "../comment/thread.ts";
import { Blocked } from "../permission/blocked.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { TaskHistory } from "../workstream/history.ts";
import { Ask } from "../workstream/ask.ts";

const TEXT_CHARS = 280;
const COMMENTS = /<!--[\s\S]*?-->/g;

const clipped = (text: string): string => clip(Plain.of(text), TEXT_CHARS);

const raisesOf = ({ slug, title }: TaskFile): BriefWaiting[] => {
  const folded = ChannelSync.refold(slug);
  return RoomView.raisedOf(folded).flatMap((id) => {
    const post = folded.posts.get(id);
    return post
      ? [
          {
            kind: "raise" as const,
            slug,
            title,
            post: id,
            by: Faces.nameOf(post.by),
            text: clipped(post.text),
            at: post.at,
          },
        ]
      : [];
  });
};

const asksOf = ({ path, slug, title }: TaskFile): BriefWaiting[] =>
  Ask.of(Threads.read(path))
    .filter((one) => one.status !== "resolved" && !one.ask.decision)
    .map(({ ask, n, body }) => ({
      kind: ask.kind,
      slug,
      title,
      n: Number(n),
      ...filled({ by: ask.from }),
      text: clipped(String(body)),
      options: ask.options,
      ...(ask.verdict
        ? {
            verdict: `${Workstreams.SETTLER_NAME[Workstreams.settlerOf(ask.verdict.who)]} says ${clipped(ask.verdict.text)}`,
          }
        : {}),
    }));

// The closing paragraph is where a lead writes what is left, so a sentence naming the user anywhere else is a requirement, not a wait.
const notesOf = ({ path, slug, title }: TaskFile): BriefWaiting[] => {
  const waits = new RegExp(`\\bwaits? (on|for) ${SidecarConfig.user()}\\b`);
  const closing =
    readFileSync(path, "utf8")
      .replace(COMMENTS, "")
      .trim()
      .split(/\n\s*\n/)
      .at(-1) ?? "";
  return closing
    .split(/(?<=[.!?])\s+/)
    .filter((sentence) => waits.test(sentence))
    .map((sentence) => ({ kind: "note" as const, slug, title, text: clipped(sentence) }));
};

const ofWorkstream = (file: TaskFile): BriefWaiting[] => {
  if (Workstreams.isArchived(file.task.state)) return [];
  return [
    ...(Workstreams.isTicket(file.task) ? [] : raisesOf(file)),
    ...asksOf(file),
    ...(file.task.state === "finished" ? [{ kind: "finished" as const, slug: file.slug, title: file.title }] : []),
    ...notesOf(file),
  ];
};

const promptsOf = (sessions: LiveSession[]): Map<string, BriefWaiting[]> => {
  const prompts = new Map<string, BriefWaiting[]>();
  const add = (session: LiveSession, text: string): void => {
    const project = session.seat?.project ?? "";
    const name = Seated.nameOf(session);
    prompts.set(project, [
      ...(prompts.get(project) ?? []),
      { kind: "prompt", key: session.key, name, text: clipped(text) },
    ]);
  };
  for (const session of sessions) {
    if (session.status === "waiting") add(session, session.waitingFor ?? "waits on an answer");
  }
  const byKey = new Map(sessions.map((one) => [one.key, one]));
  for (const row of Blocked.list()) {
    const session = byKey.get(row.key);
    if (session && row.state === "blocked" && !row.isGone) add(session, `blocked command: ${row.what}`);
  }
  return prompts;
};

const decisionsOf = ({ slug, title }: TaskFile, sinceIso: string): BriefDecision[] => {
  const entries = TaskHistory.read(slug);
  return entries.flatMap((entry) => {
    if (entry.at < sinceIso) return [];
    if (entry.kind === "answer")
      return [{ slug, title, at: entry.at, text: clipped(entry.text), question: clipped(entry.asked) }];
    if (entry.kind !== "decide") return [];
    const asked = entries.find((one) => one.kind === "ask" && one.thread === entry.thread);
    return [
      {
        slug,
        title,
        at: entry.at,
        text: clipped(entry.text),
        ...(asked?.kind === "ask" ? { question: clipped(asked.text) } : {}),
        ...filled({ recordedBy: entry.recordedBy }),
      },
    ];
  });
};

export const BriefWaits = { decisionsOf, ofWorkstream, promptsOf };
