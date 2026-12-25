import { Json } from "../../../lib/json.ts";

export interface NoteHint {
  label: string;
  command: string;
}

export interface ChannelNoteParts {
  words: string;
  hints: NoteHint[];
}

/** Where a hint has its reader answer or read. */
export interface NotePlace {
  kind: "channel" | "ticket";
  slug: string;
  thread?: string;
}

const HINT = /^([^:`\n]+): `([^\n]+)`$/;

const hintOf = (line: string): NoteHint[] => {
  const [, label, command] = HINT.exec(line) ?? [];
  return label && command ? [{ label, command }] : [];
};

const format = ({ words, hints }: ChannelNoteParts): string =>
  `${words}\n\n${hints.map(({ label, command }) => `${label}: \`${command}\``).join("\n")}`;

const parse = (text: string): ChannelNoteParts => {
  const cut = text.lastIndexOf("\n\n");
  const lines = cut < 0 ? [] : text.slice(cut + 2).split("\n");
  const hints = lines.flatMap(hintOf);
  return lines.length && hints.length === lines.length
    ? { words: text.slice(0, cut), hints }
    : { words: text, hints: [] };
};

// A note the user wrote is kept as two blocks, its words then its hints, a shape no prompt they type takes.
const blocksOf = (text: string): [string, string] | undefined => {
  const { words, hints } = parse(text);
  return hints.length ? [words, text.slice(words.length + 2)] : undefined;
};

const COMMAND = /^sidecar task (\S+) (\w+)(?:.* --thread (\S+))?/;

// A channel's hint is the input of a tool, and a ticket's or one from before the tools is a command.
const placeOf = ({ command }: NoteHint): NotePlace | undefined => {
  const call = Json.recordOf(command);
  const [, named, verb, under] = COMMAND.exec(command) ?? [];
  const slug = Json.text(call?.channel) ?? named;
  const thread = Json.text(call?.thread) ?? under;
  return slug ? { kind: verb === "comment" ? "ticket" : "channel", slug, ...(thread ? { thread } : {}) } : undefined;
};

// A note that joins a running turn is kept as one text, so the places its hints name tell it from words they type.
const isAnswerable = (text: string): boolean => {
  const { hints } = parse(text);
  return !!hints.length && hints.every(placeOf);
};

// Claude Code stores this on the row's origin as the socket message's from_plugin, which is the one mark a note can carry in the transcript.
const ORIGIN = "sidecar-channel";
// The same note when the user wrote it on the page, which is what lets the mod read it as their words during a turn.
const HIS = "sidecar-channel-user";

const isNote = (plugin: unknown): boolean => plugin === ORIGIN || plugin === HIS;

export const ChannelNote = { blocksOf, format, HIS, isAnswerable, isNote, ORIGIN, parse, placeOf };
