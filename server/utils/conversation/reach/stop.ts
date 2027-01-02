import { statSync } from "node:fs";
import type { HookReply } from "../../../../shared/types/claude.ts";
import { Seating } from "../../team/seating.ts";
import { customTitleOf } from "../list/title.ts";
import { readBack, transcriptOf } from "../list/transcripts.ts";
import { BackgroundNews } from "../../event/news/background.ts";
import { Background } from "../process/background.ts";
import { Wakeups } from "../sleep/wakeups.ts";
import { Owed } from "./owed.ts";

export interface StopAsk {
  key: string;
  tasks: unknown;
  wakeups: unknown;
  isAskedOn: boolean;
  isHeadless: boolean;
}

const TITLE =
  'Name this conversation now with `sidecar title "<subject>"` (five plain words at most describing what you work on).';
const TOOL_USE = Buffer.from('"type":"tool_use"');

const hasWorked = (path: string): boolean => {
  const size = statSync(path, { throwIfNoEntry: false })?.size ?? 0;
  let isFound = false;
  readBack({ path, from: 0, to: size, mark: TOOL_USE, visit: () => (isFound = true) });
  return isFound;
};

const isNameless = (key: string): boolean => {
  const transcript = Seating.of(key)?.role === "OA" ? undefined : transcriptOf(key);
  return !!transcript && !customTitleOf(transcript) && hasWorked(transcript.path);
};

const hear = ({ key, tasks, wakeups, isAskedOn, isHeadless }: StopAsk): HookReply => {
  Background.heard(key, tasks);
  Wakeups.heard(key, wakeups);
  BackgroundNews.stir(key);
  const reason = Owed.ask(key);
  if (reason) return { output: { decision: "block", reason } };
  if (isAskedOn || isHeadless || !isNameless(key)) return {};
  return { output: { hookSpecificOutput: { hookEventName: "Stop", additionalContext: TITLE } } };
};

export const TurnStop = { hear };
