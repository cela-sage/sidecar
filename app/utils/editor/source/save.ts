import type { Node as ProseNode } from "@tiptap/pm/model";
import { EditorBlocks, type Block, type Codec, type Opened } from "./blocks.ts";

interface Write {
  codec: Codec;
  doc: readonly ProseNode[];
  fresh: string;
  opened: Opened;
}

interface Saved {
  disk: Opened;
  opened?: Opened;
  reload: boolean;
  text: string;
}

interface Span {
  from: number;
  to: number;
}

interface Hunk extends Span {
  start: number;
  end: number;
}

interface Patch extends Span {
  pieces: string[];
}

interface Align {
  after: number;
  before: number;
  same: (i: number, j: number) => boolean;
}

interface Splice {
  start: number;
  end: number;
  insert: string;
}

interface Apply {
  disk: Opened;
  pad: boolean;
  written: Patch[];
}

const align = ({ after, before, same }: Align): Hunk[] => {
  let head = 0;
  while (head < before && head < after && same(head, head)) head++;
  let tail = 0;
  while (tail < before - head && tail < after - head && same(before - 1 - tail, after - 1 - tail)) tail++;
  const rows = before - head - tail;
  const cols = after - head - tail;
  const width = cols + 1;
  const common = new Uint32Array((rows + 1) * width);
  const at = (i: number, j: number): number => common[i * width + j] ?? 0;
  for (let i = rows - 1; i >= 0; i--) {
    for (let j = cols - 1; j >= 0; j--) {
      common[i * width + j] = same(head + i, head + j) ? at(i + 1, j + 1) + 1 : Math.max(at(i + 1, j), at(i, j + 1));
    }
  }
  const hunks: Hunk[] = [];
  let i = 0;
  let j = 0;
  const grow = (removed: number, added: number): void => {
    const last = hunks.at(-1);
    if (last && last.to === head + i && last.end === head + j) {
      last.to += removed;
      last.end += added;
    } else {
      hunks.push({ from: head + i, to: head + i + removed, start: head + j, end: head + j + added });
    }
    i += removed;
    j += added;
  };
  while (i < rows || j < cols) {
    if (i < rows && j < cols && same(head + i, head + j) && at(i, j) === at(i + 1, j + 1) + 1) {
      i++;
      j++;
    } else if (j < cols && (i === rows || at(i, j + 1) >= at(i + 1, j))) {
      grow(0, 1);
    } else {
      grow(1, 0);
    }
  }
  return hunks;
};

const rawOf = ({ from, to }: Block, { text }: Opened): string => text.slice(from, to);

// A node's writer may pad its Markdown with newlines, as the table's does, and the blank lines between blocks are the file's.
const writtenOf = (node: ProseNode, { markdown }: Codec): string =>
  markdown.serialize({ type: "doc", content: [node.toJSON()] }).replace(/^\n+|\n+$/g, "");

const pieceOf = (node: ProseNode, { codec, opened }: Write): string | undefined => {
  if (node.isTextblock && !node.content.size) return undefined;
  const kept = opened.blocks.find((block) => block.node.eq(node));
  return kept ? rawOf(kept, opened) : writtenOf(node, codec) || undefined;
};

const isKept = ({ from, to, pieces }: Patch, opened: Opened): boolean =>
  pieces.length === to - from &&
  pieces.every((piece, k) => {
    const block = opened.blocks[from + k];
    return !!block && piece === rawOf(block, opened);
  });

const patches = (input: Write): Patch[] => {
  const { doc, opened } = input;
  const same = (i: number, j: number): boolean => {
    const node = doc[j];
    return !!node && !!opened.blocks[i]?.node.eq(node);
  };
  return align({ after: doc.length, before: opened.blocks.length, same })
    .map(({ from, to, start, end }) => ({
      from,
      to,
      pieces: doc.slice(start, end).flatMap((node) => pieceOf(node, input) ?? []),
    }))
    .filter((patch) => !isKept(patch, opened));
};

const changes = (opened: Opened, disk: Opened): Hunk[] => {
  const same = (i: number, j: number): boolean => {
    const was = opened.blocks[i];
    const now = disk.blocks[j];
    return !!was && !!now && rawOf(was, opened) === rawOf(now, disk);
  };
  return disk === opened ? [] : align({ after: disk.blocks.length, before: opened.blocks.length, same });
};

const clash = (a: Span, b: Span): boolean =>
  a.from === a.to && b.from === b.to ? a.from === b.from : a.from < b.to && b.from < a.to;

const shifted = (patch: Patch, remote: Hunk[]): Patch => {
  let by = 0;
  for (const hunk of remote) if (hunk.to <= patch.from) by += hunk.end - hunk.start - (hunk.to - hunk.from);
  return { ...patch, from: patch.from + by, to: patch.to + by };
};

const isSpaced = (gap: string): boolean => /\n[ \t]*\n/.test(gap);

const spliceOf = ({ from, to, pieces }: Patch, { disk, pad }: Apply): Splice => {
  const { blocks, start, text } = disk;
  const joined = pieces.join("\n\n");
  const gapBefore = (index: number): string => {
    const above = blocks[index - 1];
    const below = blocks[index];
    return above && below ? text.slice(above.to, below.from) : "";
  };
  const padded = (index: number): string => {
    const gap = gapBefore(index);
    return pad && gap && !isSpaced(gap) ? "\n" : "";
  };
  const first = blocks[from];
  const last = blocks[to - 1];
  const before = blocks[from - 1];
  const after = blocks[to];
  if (first && last && joined)
    return { start: first.from, end: last.to, insert: `${padded(from)}${joined}${padded(to)}` };
  if (first && last && after && isSpaced(gapBefore(from))) return { start: first.from, end: after.from, insert: "" };
  if (first && last && before) return { start: before.to, end: last.to, insert: padded(to) };
  if (first && last) return { start: first.from, end: after?.from ?? last.to, insert: "" };
  if (before) return { start: before.to, end: before.to, insert: `\n\n${joined}${padded(to)}` };
  if (after) return { start: after.from, end: after.from, insert: `${joined}\n\n` };
  return { start, end: start, insert: `${joined}\n` };
};

const applied = (apply: Apply): string => {
  let text = apply.disk.text;
  for (const patch of apply.written.toReversed()) {
    const { start, end, insert } = spliceOf(patch, apply);
    text = text.slice(0, start) + insert + text.slice(end);
  }
  return text;
};

const expected = ({ disk, written }: Apply): string[] => {
  const raws = disk.blocks.map((block) => rawOf(block, disk));
  for (const { from, to, pieces } of written.toReversed()) raws.splice(from, to - from, ...pieces);
  return raws;
};

// A neighbour joined only by a line break can merge with a rewritten block, so that gap gains a blank line.
const patched = (plain: Apply, codec: Codec): string => {
  const raws = expected(plain);
  const text = applied(plain);
  const found = EditorBlocks.segments(text, codec);
  const holds = found?.length === raws.length && found.every(({ from, to }, k) => text.slice(from, to) === raws[k]);
  return holds ? text : applied({ ...plain, pad: true });
};

const write = (input: Write): Saved | undefined => {
  const { codec, fresh, opened } = input;
  const disk = fresh === opened.text ? opened : EditorBlocks.open(fresh, codec);
  if (!disk) return undefined;
  const local = patches(input);
  const remote = changes(opened, disk);
  if (local.some((patch) => remote.some((hunk) => clash(patch, hunk)))) return undefined;
  const written = local.map((patch) => shifted(patch, remote));
  const text = written.length ? patched({ disk, pad: false, written }, codec) : disk.text;
  const next = text === disk.text ? disk : EditorBlocks.open(text, codec);
  return { disk, opened: next, reload: remote.length > 0, text };
};

export const EditorSave = { write };
