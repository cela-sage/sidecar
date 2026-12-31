import z from "zod";
import { ownRoute, Param } from "~~/server/utils/route";
import { SuggestionWriter } from "~~/server/utils/suggestion/write";
import type { Suggestion } from "~~/shared/types/suggestion";

const Body = z.object({ request: z.string().trim().min(1), seen: z.array(z.string()) });

// Esc drops the connection, which is the only sign that nobody waits any more.
export default ownRoute({ id: Param, body: Body }, ({ id, body, event }): Promise<Suggestion> => {
  const abort = new AbortController();
  event.node.res.once("close", () => abort.abort());
  return SuggestionWriter.write({ ...body, signal: abort.signal, terminal: id });
});
