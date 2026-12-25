import { dirname, join } from "node:path";
import { Log, LogPlaces } from "../../../lib/log/index.ts";
import type { LogFact, LogFrame, WindowEntry, WindowFact } from "../../../shared/types/log.ts";

// The build keeps the maps of the window's files beside the server, out of what it hands out.
const mapsHome = (): string => join(dirname(dirname(process.argv[1] ?? "")), "maps");

const placedOf = (frames: LogFrame[]): ReturnType<typeof LogPlaces.of> =>
  LogPlaces.of(frames.map((frame) => ({ ...frame, file: join(mapsHome(), frame.file) })));

const factOf = (told: WindowFact): LogFact => {
  if (!("frames" in told)) return told;
  const { frames, ...fact } = told;
  return { ...fact, ...placedOf(frames) };
};

const tell = (entries: WindowEntry[]): void => {
  for (const { at, fact } of entries) Log.note(factOf(fact), { at: Date.parse(at), from: "window" });
};

export const WindowLog = { tell };
