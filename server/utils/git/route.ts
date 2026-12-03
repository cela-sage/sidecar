import { createError, getRouterParam, type H3Event } from "h3";
import z from "zod";
import type { GitCrew } from "../../../shared/types/git.ts";
import { Titles } from "../../../shared/utils/titles.ts";
import { liveSessions } from "../sessions/index.ts";
import { cwdOf } from "../tree/index.ts";

export const GitRefName = z.string().regex(/^(?!-)[^\s~^:?*[\\]+$/);
export const GitSha = z.string().regex(/^[0-9a-f]{7,64}$/);

export const gitCrewOf = (me: string): GitCrew => ({
  me,
  people: liveSessions()
    .filter((one) => !one.archived)
    .map(({ agent, cwd, key, name, presence }) => ({
      cwd,
      icon: agent?.icon,
      isOnline: presence === "online",
      key,
      name: agent?.name ?? name,
      role: name ? Titles.parse(name)?.role : undefined,
    })),
});

export const gitConversationOf = (event: H3Event): { cwd: string; key: string } => {
  const key = getRouterParam(event, "key") || "";
  const cwd = cwdOf(key);
  if (!cwd) throw createError({ statusCode: 404, statusMessage: "no such conversation" });
  return { cwd, key };
};
