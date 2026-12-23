import { ScopeWriter } from "~~/server/utils/project/proposal/scope";
import type { ScopeLine } from "~~/shared/types/project";

export default defineEventHandler(async (event): Promise<void> => {
  const asked = await readValidatedBody(event, (raw) => ScopeWriter.Asked.parse(raw));
  const { res } = event.node;
  const stopper = new AbortController();
  res.on("close", () => stopper.abort());
  res.writeHead(200, { "cache-control": "no-store", "content-type": "application/x-ndjson" });
  res.flushHeaders();
  const onLine = (line: ScopeLine): void => void res.write(`${JSON.stringify(line)}\n`);
  await ScopeWriter.write({ asked, signal: stopper.signal, onLine });
  res.end();
});
