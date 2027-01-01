import { join } from "node:path";
import z from "zod";
import { SidecarConfig } from "../../../lib/config.ts";
import { homePath, readTextSafe } from "../../../lib/file.ts";
import type { Layer } from "../../../lib/rule/layers.ts";
import { RuleStore } from "../../../lib/rule/store.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { configRoot } from "../../../lib/sidecar/paths.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Documents } from "../../db/documents.ts";
import { Streams } from "../../db/streams.ts";

const KIND = "profile";
const KEY = "user";
const HISTORY = `${KIND}:${KEY}`;
const MAX_CHARS = 4000;
const OPENING = /^(Always|Never|Prefer)\b/;

const Line = z.object({ text: z.string(), source: z.string(), at: z.string() });
const Stored = z.object({ lines: z.array(Line) });

type Line = z.infer<typeof Line>;

export interface Proposal {
  text: string;
  source: string;
}

export interface Dropping {
  n: number;
  reason: string;
}

export interface ProfileRead {
  text: string;
  lines: number;
  size: number;
  cap: number;
}

interface Held {
  lines: Line[];
  at?: number;
}

const held = (): Held => {
  const [kept] = Documents.all(KIND, Stored).filter(({ key }) => key === KEY);
  return kept ? { lines: kept.value.lines, at: kept.at } : { lines: [] };
};

const textOf = (lines: Line[]): string =>
  lines.map(({ text, source, at }, index) => `${index + 1}. ${text} (${source}, ${at.slice(0, 10)})`).join("\n");

const read = (): ProfileRead => {
  const { lines } = held();
  const text = textOf(lines);
  return { text, lines: lines.length, size: text.length, cap: MAX_CHARS };
};

// Checked when an agent proposes and again on the user's yes, since other lines may have landed in between.
const grown = ({ text, source }: Proposal): Line[] => {
  if (!OPENING.test(text))
    throw new Refusal(
      `a profile line opens on Always, Never or Prefer, and this one opens on "${text.split(" ")[0]}"`,
      2,
    );
  const lines = [...held().lines, { text, source, at: new Date().toISOString() }];
  const size = textOf(lines).length;
  if (size > MAX_CHARS)
    throw new Refusal(`the profile holds at most ${MAX_CHARS} characters, and this line takes it to ${size}`, 2);
  return lines;
};

const check = (proposal: Proposal): void => void grown(proposal);

const kept = (lines: Line[]): void => Documents.put({ kind: KIND, key: KEY, value: { lines } });

const add = (proposal: Proposal): string => {
  try {
    const lines = grown(proposal);
    kept(lines);
    Streams.append({ stream: HISTORY, body: { change: "added", line: lines.at(-1) } });
    return `${SidecarConfig.userAtStart()}'s profile holds it as line ${lines.length}`;
  } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    return `Not added, because ${error.message}`;
  }
};

const drop = ({ n, reason }: Dropping): ProfileRead => {
  const { lines } = held();
  const line = lines[n - 1];
  if (!line) throw new Refusal(`the profile has no line ${n}, since it holds ${lines.length}`, 2);
  kept(lines.toSpliced(n - 1, 1));
  Streams.append({ stream: HISTORY, body: { change: "dropped", line, reason } });
  return read();
};

/** Beside the CLAUDE.md that every Claude Code session reads, and outside Sidecar's home, which the app never opens a file of. */
const file = (): string => join(configRoot(), "sidecar.md");

const layer = (): Layer | undefined => {
  const { lines, at } = held();
  const written = RuleStore.bodyOf({ text: readTextSafe(file()) ?? "" });
  if (!written && !lines.length) return undefined;
  const user = SidecarConfig.userAtStart();
  const parts = [
    written && `What ${user} wrote in ${homePath(file())} for every agent, in every project:\n\n${written}`,
    lines.length && `${user}'s standing preferences, which hold in every project:\n${textOf(lines)}`,
  ];
  return {
    level: "profile",
    of: user,
    edit: "sidecar profile propose",
    text: parts.filter(Boolean).join("\n\n"),
    ...filled({ at }),
  };
};

export const Profile = { add, check, drop, file, layer, read };
