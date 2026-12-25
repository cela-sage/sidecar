import { createError, getRouterParam, type H3Event } from "h3";
import z from "zod";
import type { GitCrew } from "../../../shared/types/git/person.ts";
import { liveSessions } from "../conversation/list/index.ts";
import * as Events from "../../db/events.ts";
import { shownFolderOf } from "../file/tree.ts";
import { route, type Route } from "../route.ts";

export const GitRefName = z.string().regex(/^(?!-)[^\s~^:?*[\\]+$/);
export const GitSha = z.string().regex(/^[0-9a-f]{7,64}$/);

export const gitCrewOf = (me: string): GitCrew => ({
  me,
  people: liveSessions()
    .filter((one) => !one.archived)
    .map(({ agent, cwd, key, name, presence, seat }) => ({
      cwd,
      face: agent,
      isAgent: !!agent,
      isOnline: presence === "online",
      key,
      name: agent?.name ?? name,
      role: seat?.role,
    })),
});

export interface GitPlace {
  cwd: string;
  event: H3Event;
  key: string;
  onChange: () => void;
}

/** A route on the folder a conversation works in, whose `onChange` tells the app that git moved there. */
export const gitRoute = <Asks extends z.ZodRawShape, Answer>(
  asks: Asks,
  handle: (asked: z.output<z.ZodObject<Asks>> & GitPlace) => Answer | Promise<Answer>,
): Route<Answer> =>
  route(asks, (asked) => {
    const key = getRouterParam(asked.event, "key") ?? "";
    const cwd = shownFolderOf(key);
    if (!cwd) throw createError({ statusCode: 404, statusMessage: "no such conversation" });
    return handle({ ...asked, cwd, key, onChange: () => Events.publish({ topic: "git.changed", key, data: { key } }) });
  });
