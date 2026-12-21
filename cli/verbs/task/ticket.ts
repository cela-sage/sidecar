import { resolve } from "node:path";
import z from "zod";
import { Refusal } from "../../../lib/refusal.ts";
import { CommentKind, type TicketComment } from "../../../shared/types/ticket.ts";
import { Priority, TicketLabel, type TaskFile } from "../../../shared/types/workstream/state.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { clock } from "../../clock.ts";
import { ServerCall } from "../../client.ts";
import type { Run } from "./index.ts";
import { LaneVerbs } from "./workstream.ts";

interface Pick<T extends string> {
  name: string;
  known: readonly T[];
  word?: string;
}

const CommentsReply = z.object({ comments: z.custom<TicketComment[]>() });

const pickOf = <T extends string>({ name, known, word = "" }: Pick<T>): T => {
  const hit = known.find((one) => one === word.toLowerCase());
  if (!hit) throw new Refusal(`${name} is one of: ${known.join(", ")}`, 2);
  return hit;
};

const ticketed = async (run: Run, fields: object): Promise<TaskFile> =>
  (await LaneVerbs.filed({ run, verb: "ticket", fields })).file;

const reviewed = async (run: Run, fields: object): Promise<TaskFile> =>
  (await LaneVerbs.filed({ run, verb: "review", fields })).file;

const formatComment = ({ at, who, from, kind, text, attachments }: TicketComment): string => {
  const head = [clock(at), from ? `${from} (${who})` : who, ...(kind ? [`[${kind}]`] : [])].join(" · ");
  const files = (attachments ?? []).map((one) => `  attachment: ${one.name} (${one.path})`);
  return [head, ...(text ? [text] : []), ...files].join("\n");
};

const VERBS: Record<string, (run: Run) => Promise<number>> = {
  label: async (run) => {
    const file = await ticketed(run, { label: pickOf({ name: "a label", known: TicketLabel, word: run.words[0] }) });
    console.log(`${file.slug} is labelled ${Workstreams.labelOf(file.task)}`);
    return 0;
  },
  priority: async (run) => {
    const file = await ticketed(run, {
      priority: pickOf({ name: "a priority", known: Priority, word: run.words[0] }),
    });
    console.log(`${file.slug} has priority ${file.task.priority}`);
    return 0;
  },
  bug: async (run) => {
    const file = await ticketed(run, { bug: !run.values.clear });
    console.log(file.task.bug ? `${file.slug} is a bug` : `${file.slug} is no bug`);
    return 0;
  },
  team: async (run) => {
    const [team] = run.words;
    if (!team) throw new Refusal("team needs the team's slug: team <slug>", 2);
    const file = await ticketed(run, { team });
    console.log(`${file.slug} is with #${file.task.team}`);
    return 0;
  },
  comment: async (run) => {
    const text = run.words.join(" ").trim();
    const attach = (run.values.attach ?? []).map((one) => resolve(one));
    const kind = run.values.kind
      ? pickOf({ name: "a comment kind", known: CommentKind, word: run.values.kind })
      : undefined;
    const isRead = !text && !attach.length;
    const { comments } = await ServerCall.onTask({
      slug: run.slug,
      address: run.address,
      path: "/api/cli/lane/comment",
      fields: {
        ...(text ? { text } : {}),
        ...(kind ? { kind } : {}),
        ...(attach.length ? { attach } : {}),
      },
      reply: CommentsReply,
      isOnce: !isRead,
    });
    if (run.values.json) console.log(JSON.stringify(comments, undefined, 2));
    else if (isRead) console.log(comments.length ? comments.map(formatComment).join("\n\n") : "No comments yet.");
    else console.log(`commented on ${run.slug} (${comments.length} total)`);
    return 0;
  },
  pass: async (run) => {
    const note = run.words.join(" ").trim();
    const file = await reviewed(run, { verdict: "pass", ...(note ? { note } : {}) });
    console.log(`${file.slug} is ${file.task.state}${file.task.review ? `, at ${file.task.review}` : ""}`);
    return 0;
  },
  back: async (run) => {
    const note = run.words.join(" ").trim();
    if (!note) throw new Refusal('back needs what is wrong, in quotes: back "<note>"', 2);
    const file = await reviewed(run, { verdict: "back", note });
    console.log(`${file.slug} is back in ${file.task.state}`);
    return 0;
  },
};

export const TicketVerbs = { verbs: VERBS };
