import type { RuleRead } from "../../server/utils/rule/index.ts";
import type { RuleAddress } from "../../lib/rule/store.ts";
import type { RulePage } from "../types/project.ts";
import { request, route } from "./request.ts";

const at = (project: string): string => route`/api/projects/${project}/rule`;

export const rule = {
  /** Has the project's folders read again and its rules written anew from them. */
  draft: (project: string): Promise<{ isDrafting: true }> =>
    request(`${at(project)}/draft`, { body: { isReplacing: true }, method: "POST" }),
  read: ({ project, ...level }: RuleAddress): Promise<RulePage> => request(at(project), { query: level }),
  save: ({ project, ...level }: RuleAddress, text: string): Promise<RuleRead> =>
    request(at(project), { body: { text }, method: "PUT", query: level }),
};
