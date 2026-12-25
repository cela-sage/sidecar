export interface NoteHint {
  label: string;
  command: string;
}

export interface ChannelNoteParts {
  words: string;
  hints: NoteHint[];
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

const COMMAND = "sidecar task ";

// A note that joins a running turn is kept as one text, so the commands it carries tell it from words they type.
const isAnswerable = (text: string): boolean => {
  const { hints } = parse(text);
  return !!hints.length && hints.every(({ command }) => command.startsWith(COMMAND));
};

// Claude Code stores this on the row's origin as the socket message's from_plugin, which is the one mark a note can carry in the transcript.
const ORIGIN = "sidecar-channel";
// The same note when the user wrote it on the page, which is what lets the mod read it as their words during a turn.
const HIS = "sidecar-channel-user";

const isNote = (plugin: unknown): boolean => plugin === ORIGIN || plugin === HIS;

export const ChannelNote = { blocksOf, format, HIS, isAnswerable, isNote, ORIGIN, parse };
