import { createError, getQuery, getRouterParam } from "h3";
import type z from "zod";
import { Projects } from "../../../lib/project/store.ts";
import { CodeKeys } from "../../../shared/utils/code.ts";
import * as Events from "../../db/events.ts";
import { route, type Route } from "../route.ts";

export interface CodePlace {
  folder: string;
  key: string;
  onChange: () => void;
  signal: AbortSignal;
}

export const codeRoute = <Asks extends z.ZodRawShape, Answer>(
  asks: Asks,
  handle: (asked: z.output<z.ZodObject<Asks>> & CodePlace) => Answer | Promise<Answer>,
): Route<Answer> =>
  route(asks, (asked) => {
    const { event } = asked;
    const project = getRouterParam(event, "project") ?? "";
    const folders = Projects.find(project)?.folders ?? [];
    const { folder: named } = getQuery(event);
    const folder = named ? folders.find((one) => one === named) : folders[0];
    if (!folder) throw createError({ statusCode: 404, statusMessage: "no such folder" });
    const key = CodeKeys.of(project);
    const abort = new AbortController();
    event.node.res.on("close", () => event.node.res.writableEnded || abort.abort());
    const onChange = (): void => void Events.publish({ topic: "git.changed", key, data: { key } });
    return handle({ ...asked, folder, key, onChange, signal: abort.signal });
  });
