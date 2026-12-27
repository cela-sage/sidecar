import z from "zod";
import { keyOf } from "../conversation/list/paths.ts";
import { OwnAgents } from "../team/own.ts";

const input = <Asks extends z.ZodRawShape>(asks: Asks): z.ZodObject<Asks & { session_id: z.ZodString }> =>
  z.object({ ...asks, session_id: z.string().min(8) });

const key = ({ session_id }: { session_id: string }): string => keyOf(session_id);

/** The key of an agent's conversation, so a hook answers one the user started with nothing. */
const agentOf = async (asked: { session_id: string }): Promise<string | undefined> =>
  (await OwnAgents.seatOf(key(asked))) && key(asked);

export const ClaudeHook = { agentOf, input, key };
