import z from "zod";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import { ServerCall } from "../../client.ts";
import type { Values } from "./index.ts";

export interface NewAsked {
  title: string;
  values: Values;
  address: string;
}

const Created = z.object({
  slug: z.string(),
  team: z.string().optional(),
  thread: z.string().optional(),
  backlog: z.string().optional(),
  routed: z.boolean().optional(),
  assign: z.array(z.string()).optional(),
});

const created = async ({
  title,
  values: { bug, description, permanent, parent, domain },
  address,
}: NewAsked): Promise<number> => {
  if (!title.trim()) throw new Refusal('new needs the task\'s title in quotes: sidecar task new "<title>"', 2);
  if ((bug || parent) && permanent)
    throw new Refusal(
      `a ${parent ? "subtask" : "bug"} is a ticket, and a permanent workstream is none: drop --permanent`,
      2,
    );
  const body = {
    session: ServerCall.sessionOf(),
    title: title.trim(),
    kind: permanent ? "permanent" : "temporary",
    ...(description ? { description } : {}),
    ...(bug ? { bug } : {}),
    ...(parent ? { parent } : {}),
    ...(domain ? { domain } : {}),
    cwd: process.cwd(),
  };
  const { slug, team, thread, backlog, routed, assign } = await ServerCall.post({
    address,
    path: "/api/cli/lane/new",
    body,
    reply: Created,
    isOnce: true,
  });
  console.log(slug);
  if (team) console.error(`a spinoff of #${team}: sidecar task ${team} post "<text>" --thread ${thread}`);
  if (backlog)
    console.error(
      `${routed ? "routed to" : "in"} the backlog of #${backlog}, label draft: sidecar task ${slug} label refine when it is`,
    );
  if (assign)
    console.error(
      `in the inbox, since the router could not tell its domain: sidecar task ${slug} assign <${assign.join("|")}>`,
    );
  if (!permanent && !team && !backlog && !assign)
    console.error(
      `in the inbox, since the router could not tell its domain: sidecar task ${slug} assign <project-domain>`,
    );
  return 0;
};

export const NewVerb = { created };
