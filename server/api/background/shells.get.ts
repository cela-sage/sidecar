import z from "zod";
import { AgentShells } from "~~/server/utils/conversation/process/agent-shell";
import { route } from "~~/server/utils/route";
import type { TaskRow } from "~~/shared/types/conversation/background";

const Query = z.object({ keys: z.string().default("") });

export default route({ query: Query }, ({ query }): Record<string, TaskRow[]> =>
  AgentShells.shellsOf(query.keys.split(",").filter(Boolean)),
);
