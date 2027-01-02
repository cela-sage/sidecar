import { createError, getQuery, getRouterParam, type H3Event } from "h3";
import z from "zod";
import type { GitCrew } from "../../../shared/types/git/person.ts";
import { liveSessions } from "../conversation/list/index.ts";
import * as Events from "../../db/events.ts";
import { FileRoots } from "../file/root.ts";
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
      role: seat.role,
    })),
});

export interface GitPlace {
  cwd: string;
  event: H3Event;
  key: string;
  onChange: () => void;
}

export const gitRoute = <Asks extends z.ZodRawShape, Answer>(
  asks: Asks,
  handle: (asked: z.output<z.ZodObject<Asks>> & GitPlace) => Answer | Promise<Answer>,
): Route<Answer> =>
  route(asks, (asked) => {
    const key = getRouterParam(asked.event, "key") ?? "";
    const { tree } = getQuery(asked.event);
    const roots = FileRoots.of(key);
    const cwd = tree ? roots.find((one) => one === tree) : roots[0];
    if (!cwd) throw createError({ statusCode: 404, statusMessage: "no such folder" });
    return handle({ ...asked, cwd, key, onChange: () => Events.publish({ topic: "git.changed", key, data: { key } }) });
  });
