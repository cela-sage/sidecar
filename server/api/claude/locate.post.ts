import z from "zod";
import { ClaudeSetups } from "~~/server/utils/claude/setup";
import { ownRoute } from "~~/server/utils/route";
import type { ClaudeSetup } from "~~/shared/types/claude";

const Body = z.object({ path: z.string().trim().min(1) });

export default ownRoute({ body: Body }, ({ body: { path } }): Promise<ClaudeSetup> => ClaudeSetups.locate(path));
