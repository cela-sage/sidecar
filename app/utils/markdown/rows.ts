import type { BriefSection, ChangedFile, DiffLine, TimelineItem } from "@cela/design";

const TIME = /^(\d{1,2}:\d{2})\s+(.*)$/;
const LABELLED = /^([^:]{1,40}):\s+(.*)$/;
const STATUS: Record<string, ChangedFile["status"]> = { "+": "added", "-": "deleted", "~": "modified", ">": "renamed" };
const SIGN: Record<string, DiffLine["type"]> = { "+": "add", "-": "del" };

const linesOf = (text: string): string[] => text.split("\n").filter((line) => line.trim());

// A timed line belongs to the section above it, the way a brief lists what was prepared under its heading.
const brief = (text: string): BriefSection[] => {
  const sections: BriefSection[] = [];
  for (const line of linesOf(text)) {
    const bare = line.replace(/^\s*[-*+]\s+/, "");
    const [, time, rest = bare] = TIME.exec(bare) ?? [];
    const [, label, item] = time ? [] : (LABELLED.exec(bare) ?? []);
    const last = sections.at(-1);
    if (label && item && last?.label === label) last.items.push({ text: item });
    else if (label && item) sections.push({ items: [{ text: item }], label, needs: label === "Decide" });
    else if (last) last.items.push({ text: rest, ...(time ? { time } : {}) });
    else sections.push({ items: [{ text: rest, ...(time ? { time } : {}) }], label: "Updates" });
  }
  return sections;
};

const files = (text: string): ChangedFile[] =>
  linesOf(text).map((line) => {
    const [sign = "", ...path] = line.trim().split(/\s+/);
    const status = STATUS[sign];
    return status ? { path: path.join(" "), status } : { path: line.trim() };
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
