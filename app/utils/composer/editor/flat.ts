import type { Node as ProseNode } from "@tiptap/pm/model";

interface Run {
  at: number;
  isSaid: boolean;
  pos: number;
  size: number;
  text: string;
}

const PILL = "\uFFFC";

/** What a piece of a line reads as: its words, what a pill stands for, or the break it is. */
export const saidBy = (node: ProseNode): string => node.textContent || "\n";

const isWords = (node: ProseNode): boolean => node.isText && node.marks.every(({ type }) => type.name !== "code");

const runsOf = (doc: ProseNode): Run[] => {
  const runs: Run[] = [];
  let at = 0;
  doc.descendants((block, pos) => {
    if (!block.isTextblock) return true;
    if (runs.length) at++;
    runs.push({ at, isSaid: true, pos: pos + 1, size: 0, text: "" });
    let inside = pos + 1;
    for (const node of block.children) {
      const text = saidBy(node);
      const isSaid = !block.type.spec.code && isWords(node);
      runs.push({ at, isSaid, pos: inside, size: node.nodeSize, text });
      at += text.length;
      inside += node.nodeSize;
    }
    return false;
  });
  return runs;
};

const joined = (runs: Run[], textOf: (run: Run) => string): string =>
  runs.map((run, at) => (at && !run.size ? `\n${textOf(run)}` : textOf(run))).join("");

const FLATS = new WeakMap<ProseNode, PromptFlat>();

/** The prompt as one plain text, whose offsets lead back into the editor. In `said`, code and pills are blank, since a name there calls nobody. */
export class PromptFlat {
  readonly said: string;
  readonly text: string;
  private readonly runs: Run[];

  static of(doc: ProseNode): PromptFlat {
    const flat = FLATS.get(doc) ?? new PromptFlat(doc);
    FLATS.set(doc, flat);
    return flat;
  }

  private constructor(doc: ProseNode) {
    this.runs = runsOf(doc);
    this.said = joined(this.runs, ({ isSaid, text }) => (isSaid ? text : PILL.repeat(text.length)));
    this.text = joined(this.runs, ({ text }) => text);
  }

  offsetOf(pos: number): number {
    const run = this.runs.findLast((one) => one.pos <= pos);
    if (!run) return 0;
    const inside = pos - run.pos;
    return run.at + (inside < run.size ? inside : run.text.length);
  }

  posOf(offset: number): number {
    const run = this.runs.findLast((one) => one.at <= offset);
    if (!run) return 1;
    const inside = offset - run.at;
    return run.pos + (inside < run.text.length ? Math.min(inside, run.size) : run.size);
  }
}
