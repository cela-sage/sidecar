import type { CopySeen } from "./copy.ts";

export interface RuleText extends CopySeen {
  text: string;
}

export interface RulePage {
  text: string;
  seen: CopySeen[];
}

// Past this Claude Code gives the model a path and a preview in place of what a hook said.
const MAX_CHARS = 10_000;
const LABEL_CHARS = 60;
const BETWEEN = "\n\n";

const cutAt = (text: string, chars: number): number => {
  const line = text.lastIndexOf("\n", chars);
  return line > 0 ? line : chars;
};

const partsOf = (rule: RuleText): RuleText[] => {
  if (rule.text.length <= MAX_CHARS) return [rule];
  const cuts: string[] = [];
  for (let left = rule.text; left; left = left.slice(cuts.at(-1)?.length))
    cuts.push(left.length > MAX_CHARS - LABEL_CHARS ? left.slice(0, cutAt(left, MAX_CHARS - LABEL_CHARS)) : left);
  return cuts.map((text, at) => ({ ...rule, text: `(${rule.kind}, part ${at + 1} of ${cuts.length})\n${text}` }));
};

/** Rules put on as few pages as hold them, each one hook's words, and the last page takes what no page has room for. */
const pack = (rules: RuleText[], pages: number): RulePage[] => {
  const packed: RulePage[] = [];
  for (const { text, kind, hash } of rules.flatMap(partsOf)) {
    const hasRoom = ({ text: held }: RulePage): boolean => held.length + BETWEEN.length + text.length <= MAX_CHARS;
    const page = packed.find(hasRoom) ?? (packed.length < pages ? undefined : packed.at(-1));
    if (page) {
      page.text += `${BETWEEN}${text}`;
      page.seen.push({ kind, hash });
    } else packed.push({ text, seen: [{ kind, hash }] });
  }
  return packed;
};

export const RulePages = { pack };
