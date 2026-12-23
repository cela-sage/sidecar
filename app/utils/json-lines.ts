export interface JsonLinesOptions<T> {
  /** What it returns is waited for before the next line is read. */
  onLine: (line: T) => Promise<void> | void;
  shape: { parse: (raw: unknown) => T };
  signal: AbortSignal;
}

/** Reads an answer that comes one JSON value to a line, each as it arrives. */
export const jsonLines = async <T>(body: ReadableStream<Uint8Array>, options: JsonLinesOptions<T>): Promise<void> => {
  const { onLine, shape, signal } = options;
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let rest = "";
  for (let part = await reader.read(); !part.done && !signal.aborted; part = await reader.read()) {
    const lines = `${rest}${decoder.decode(part.value, { stream: true })}`.split("\n");
    rest = lines.pop() ?? "";
    for (const line of lines) if (line) await onLine(shape.parse(JSON.parse(line)));
  }
};
