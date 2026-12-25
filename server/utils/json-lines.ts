import type { H3Event } from "h3";
import { errorText } from "../../lib/text.ts";

export interface JsonLinesRun<T> {
  onLine: (line: T) => void;
  /** Aborts once the page stops listening. */
  signal: AbortSignal;
}

interface WritingFailure {
  kind: "failed";
  failure: string;
}

interface Writing<T> {
  log: string;
  write: (options: JsonLinesRun<T>) => Promise<void>;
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

/** The same for what Claude writes while the page shows it, where the last line of a failed one says why. */
export const sendWriting = <T>(event: H3Event, { log, write }: Writing<T>): Promise<void> =>
  sendJsonLines<T | WritingFailure>(event, (options) =>
    write(options).catch((error: unknown) => {
      if (options.signal.aborted) return;
      console.error(log, error);
      options.onLine({ kind: "failed", failure: errorText(error) });
    }),
  );
