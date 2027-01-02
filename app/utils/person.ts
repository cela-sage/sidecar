import type { RulePart, Rules } from "@cela/design";
import { MemoryPart, type MemoryChange, type MemoryLine } from "~~/shared/types/person";
import { capital } from "./text/label.ts";

const ID_CHARS = 12;
const ADD: Partial<Record<MemoryPart, string>> = { learned: "Remember something new" };
const LABEL: Record<MemoryPart, string> = {
  alone: "What I decide alone",
  chosen: "What you chose",
  learned: "What I learned",
  promised: "What I promised",
};

const noteOf = ({ at, isByHand, source, who }: MemoryLine): string => {
  if (isByHand) return `You wrote it, ${When.stamp(at)}`;
  return source ? capital(source) : `From ${who}'s chat, ${When.stamp(at)}`;
};

const rulesOf = (memory: readonly MemoryLine[]): Rules =>
  Object.fromEntries(
    MemoryPart.map((part) => [
      part,
      memory.filter((line) => line.part === part).map((line) => ({ id: line.id, note: noteOf(line), text: line.text })),
    ]),
  );

const partsOf = (rules: Rules): RulePart[] =>
  MemoryPart.filter((id) => ADD[id] || rules[id]?.length).map((id) => ({
    add: ADD[id] ?? false,
    id,
    label: LABEL[id],
  }));

const named = (rules: Rules): Rules =>
  Object.fromEntries(
    Object.entries(rules).map(([part, lines]) => [
      part,
      lines.map((line) => (line.id ? line : { ...line, id: mintId(ID_CHARS) })),
    ]),
  );

const changesOf = (memory: readonly MemoryLine[], rules: Rules): MemoryChange[] => {
  const held = new Map(memory.map(({ id, text }) => [id, text]));
  const now = MemoryPart.flatMap((part) =>
    (rules[part] ?? []).flatMap(({ id, text }, at, lines): MemoryChange[] =>
      id ? [{ id, part, text, ...filled({ after: lines[at - 1]?.id }) }] : [],
    ),
  );
  const shown = new Set(now.map(({ id }) => id));
  const gone = memory.filter(({ id }) => !shown.has(id)).map(({ id, part }) => ({ id, part }));
  return [...gone, ...now.filter(({ id, text }) => held.get(id) !== text)];
};

export const MemoryRules = { changesOf, named, partsOf, rulesOf };
