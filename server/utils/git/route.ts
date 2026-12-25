import { createError, getRouterParam, type H3Event } from "h3";
import z from "zod";
import type { GitCrew } from "../../../shared/types/git.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { shownFolderOf } from "../file/tree.ts";

export const GitRefName = z.string().regex(/^(?!-)[^\s~^:?*[\\]+$/);
export const GitSha = z.string().regex(/^[0-9a-f]{7,64}$/);

export const gitCrewOf = (me: string): GitCrew => ({
  me,
  people: liveSessions()
    .filter((one) => !one.archived)
    .map(({ agent, cwd, key, name, presence, seat }) => ({
      cwd,
      born: agent?.born,
      isAgent: !!agent,
      isOnline: presence === "online",
      key,
      name: agent?.name ?? name,
      role: seat?.role,
    })),
});

export const gitConversationOf = (event: H3Event): { cwd: string; key: string } => {
  const key = getRouterParam(event, "key") || "";
  const cwd = shownFolderOf(key);
  if (!cwd) throw createError({ statusCode: 404, statusMessage: "no such conversation" });
  return { cwd, key };
};
