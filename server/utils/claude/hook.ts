import z from "zod";
import { keyOf } from "../conversation/list/paths.ts";

const input = <Asks extends z.ZodRawShape>(asks: Asks): z.ZodObject<Asks & { session_id: z.ZodString }> =>
  z.object({ ...asks, session_id: z.string().min(8) });

const key = ({ session_id }: { session_id: string }): string => keyOf(session_id);

export const ClaudeHook = { input, key };
