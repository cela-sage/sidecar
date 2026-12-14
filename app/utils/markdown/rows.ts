import type { BriefSection, ChangedFile, DiffLine, TimelineItem } from "@cela/design";

const TIME = /^(\d{1,2}:\d{2})\s+(.*)$/;
const COUNT = /^[+-]\d+$/;
const LABELLED = /^([^:]{1,40}):\s+(.*)$/;
const STATUS: Record<string, ChangedFile["status"]> = { "+": "added", "-": "deleted", "~": "modified", ">": "renamed" };
const SIGN: Record<string, DiffLine["type"]> = { "+": "add", "-": "del" };

const linesOf = (text: string): string[] => text.split("\n").filter((line) => line.trim());

// A timed line is something prepared, so it goes under Prepared whatever section sits above it, as the board draws a brief.
const brief = (text: string): BriefSection[] => {
  const sections = new Map<string, BriefSection>();
  let under = "Updates";
  for (const line of linesOf(text)) {
    const bare = line.replace(/^\s*[-*+]\s+/, "");
    const [, time, timed] = TIME.exec(bare) ?? [];
    const [, label, item] = time ? [] : (LABELLED.exec(bare) ?? []);
    under = time ? "Prepared" : (label ?? under);
    const section = sections.get(under) ?? { items: [], label: under, needs: under === "Decide" };
    section.items.push(time ? { text: timed ?? "", time } : { text: item ?? bare });
    sections.set(under, section);
  }
  return [...sections.values()];
};

const files = (text: string): ChangedFile[] =>
  linesOf(text).map((line) => {
    const words = line.trim().split(/\s+/);
    const status = STATUS[words[0] ?? ""];
    const path = status ? words.slice(1) : words;
    const file: ChangedFile = { path: "" };
    while (path.length > 1 && COUNT.test(path.at(-1) ?? "")) {
      const word = path.pop() ?? "";
      file[word.startsWith("+") ? "additions" : "deletions"] = Number(word.slice(1));
    }
    return { ...file, path: path.join(" "), ...(status ? { status } : {}) };
  });

const timeline = (text: string): TimelineItem[] =>
  linesOf(text).map((line) => {
    const [, time, rest = line.trim()] = TIME.exec(line.trim()) ?? [];
    const [, agent, title] = LABELLED.exec(rest) ?? [];
    return { title: title ?? rest, ...(agent ? { agent } : {}), ...(time ? { time } : {}) };
  });

const diff = (text: string): DiffLine[] =>
  text.split("\n").map((line) => {
    const type = SIGN[line[0] ?? ""];
    return { text: type ? line.slice(1).replace(/^ /, "") : line.replace(/^ /, ""), ...(type ? { type } : {}) };
  });

export const InkRows = { brief, diff, files, timeline };
