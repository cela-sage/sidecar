import { maxBy } from "es-toolkit";
import type { CopySeen } from "./copy.ts";

/** With `within`, it leaves its oldest lines out where a start has no room for all of it. */
export interface RuleText extends CopySeen {
  text: string;
  within?: (chars: number) => string | undefined;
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

const roomIn = ({ text }: RulePage): number => MAX_CHARS - text.length - BETWEEN.length;

const pack = (rules: RuleText[], pages: number): RulePage[] => {
  const packed: RulePage[] = [];
  const put = (page: RulePage | undefined, { text, kind, hash }: RuleText): void => {
    if (!page) return void packed.push({ text, seen: [{ kind, hash }] });
    page.text += `${BETWEEN}${text}`;
    page.seen.push({ kind, hash });
  };
  for (const rule of rules.flatMap(partsOf)) {
    const open = packed.find((page) => roomIn(page) >= rule.text.length);
    if (open || packed.length < pages || !rule.within) {
      put(open ?? (packed.length < pages ? undefined : packed.at(-1)), rule);
      continue;
    }
    const room = Math.max(...packed.map(roomIn));
    const text = rule.within(room);
    if (text && text.length <= room) put(maxBy(packed, roomIn), { ...rule, text });
    else console.error(`[rules] no page had room for ${rule.kind}, so a conversation started without it`);
  }
  return packed;
};

export const RulePages = { pack };
