import type { H3Event } from "h3";

export interface JsonLinesRun<T> {
  onLine: (line: T) => void;
  /** Aborts once the page stops listening. */
  signal: AbortSignal;
}

/** Answers with one JSON value to a line, each sent as it comes. */
export const sendJsonLines = async <T>(
  { node: { res } }: H3Event,
  run: (options: JsonLinesRun<T>) => Promise<void>,
): Promise<void> => {
  const stopper = new AbortController();
  res.on("close", () => stopper.abort());
  res.writeHead(200, { "cache-control": "no-store", "content-type": "application/x-ndjson" });
  res.flushHeaders();
  await run({ onLine: (line) => void res.write(`${JSON.stringify(line)}\n`), signal: stopper.signal });
  res.end();
};
