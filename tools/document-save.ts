import { cpSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { JSONContent } from "@tiptap/core";
import type { Node as ProseNode } from "@tiptap/pm/model";
import { EditorNodes, EditorSource, SourceBlock } from "../app/utils/editor/index.ts";
import { Sidecar } from "../lib/sidecar/paths.ts";
import { InkRegistry } from "../shared/utils/markdown/registry.ts";
import { TicketSource } from "../shared/utils/ticket.ts";

interface Span {
  from: number;
  to: number;
}

interface Miss {
  file: string;
  why: string;
}

const WORD = /\b[A-Za-z]{4,}\b/;

const codec = EditorNodes.codec();
const trailing = (): ProseNode => codec.schema.node("paragraph");

const firstDiff = (a: string, b: string): number => {
  let at = 0;
  while (at < a.length && a[at] === b[at]) at++;
  return at;
};

type Reword = (json: JSONContent) => JSONContent | undefined;

type Where = "body" | "kind" | "placeholder" | "title";

interface Edit {
  index: number;
  reword: Reword;
  where: Where;
}

// A word in a component's ::name would rename the block, so on a line opening on a colon only a word after the name counts.
const wordIn = (text: string): { at: number; word: string } | undefined => {
  let at = 0;
  for (const line of text.split("\n")) {
    const name = /^:+[a-z][\w-]*|^:.*/.exec(line)?.[0] ?? "";
    const found = WORD.exec(line.slice(name.length));
    if (found) return { at: at + name.length + found.index, word: found[0] };
    at += line.length + 1;
  }
  return undefined;
};

const swapped = (text: string, { at, word }: { at: number; word: string }): string =>
  text.slice(0, at) + (word === "changed" ? "edited" : "changed") + text.slice(at + word.length);

const reworded: Reword = (json) => {
  const found = json.text ? wordIn(json.text) : undefined;
  if (found) return { ...json, text: swapped(json.text ?? "", found) };
  const content = json.content ?? [];
  for (const [index, child] of content.entries()) {
    const next = reworded(child);
    if (next) return { ...json, content: content.with(index, next) };
  }
  return undefined;
};

const retitled: Reword = (json) =>
  json.type === "toggle"
    ? { ...json, attrs: { ...json.attrs, title: `${String(json.attrs?.title ?? "")} changed` } }
    : undefined;

const isLiteral = (json: JSONContent | undefined): boolean => !!json?.marks?.some(({ type }) => type === "literal");

// The word edited sits in the text right before or after a placeholder, which is where an escape would leak in.
const beside: Reword = (json) => {
  const content = json.content ?? [];
  for (const [index, child] of content.entries()) {
    for (const near of isLiteral(child) ? [index - 1, index + 1] : []) {
      const one = content[near];
      const found = one?.text && !isLiteral(one) ? wordIn(one.text) : undefined;
      if (one && found)
        return { ...json, content: content.with(near, { ...one, text: swapped(one.text ?? "", found) }) };
    }
    const next = beside(child);
    if (next) return { ...json, content: content.with(index, next) };
  }
  return undefined;
};

const kindOf = ({ attrs, type }: ProseNode): string =>
  type.name === SourceBlock.name ? `source:${String(attrs.kind)}` : [type.name, attrs.kind].filter(Boolean).join(":");

const samples = (opened: EditorSource.Opened): number[] => {
  const seen = new Map<string, number>();
  for (const [index, { node }] of opened.blocks.entries()) {
    if (!seen.has(kindOf(node)) && wordIn(node.textContent)) seen.set(kindOf(node), index);
  }
  return [...seen.values()];
};

// Each kind is edited once, and every toggle's body and title and every placeholder's neighbour once more.
const editsOf = (opened: EditorSource.Opened): Edit[] => {
  const edits: Edit[] = samples(opened).map((index) => ({ index, reword: reworded, where: "kind" }));
  for (const [index, { node }] of opened.blocks.entries()) {
    const json = node.toJSON();
    if (node.type.name === "toggle")
      edits.push({ index, reword: reworded, where: "body" }, { index, reword: retitled, where: "title" });
    if (beside(json)) edits.push({ index, reword: beside, where: "placeholder" });
  }
  return edits;
};

const editedAt = (opened: EditorSource.Opened, { index, reword }: Omit<Edit, "where">): ProseNode[] | undefined => {
  const block = opened.blocks[index];
  const json = block && reword(block.node.toJSON());
  const edited = json && codec.schema.nodeFromJSON(json);
  return edited && opened.blocks.map((one, k) => (k === index ? edited : one.node));
};

const outside = ({ after, before }: { after: string; before: string }, { from, to }: Span): string | undefined => {
  const kept = before.length - to;
  if (after.slice(0, from) !== before.slice(0, from))
    return `bytes before the block changed at ${firstDiff(after, before)}`;
  if (after.slice(after.length - kept) !== before.slice(to)) return "bytes after the block changed";
  const was = TicketSource.split(before);
  const now = TicketSource.split(after);
  if (now.head !== was.head) return "the stamp comment changed";
  return now.tail === was.tail ? undefined : "the rv:seed block changed";
};

const oneWord = (opened: EditorSource.Opened, { index, reword }: Edit): string | undefined => {
  const doc = editedAt(opened, { index, reword });
  const block = opened.blocks[index];
  const edited = doc?.[index];
  if (!doc || !block || !edited) return undefined;
  const saved = EditorSource.write({ codec, doc: [...doc, trailing()], fresh: opened.text, opened });
  if (!saved) return `${kindOf(block.node)} block ${index}: the save refused an edit with nothing on disk changed`;
  const moved = outside({ after: saved.text, before: opened.text }, block);
  if (moved) return `${kindOf(block.node)} block ${index}: ${moved}`;
  const written = saved.text.slice(block.from, saved.text.length - (opened.text.length - block.to));
  if (/^\n|\n$/.test(written))
    return `${kindOf(block.node)} block ${index}: the edited block writes a blank line around it`;
  if (!saved.opened) return `${kindOf(block.node)} block ${index}: the saved file no longer maps to blocks`;
  const back = saved.opened.blocks[index]?.node;
  const reads = saved.opened.blocks.length === opened.blocks.length && !!back?.eq(edited);
  return reads ? undefined : `${kindOf(block.node)} block ${index}: the edited block reads back different`;
};

// A drag moves a block, and the save must write it at its new place with its own bytes.
const movedDown = (opened: EditorSource.Opened): string | undefined => {
  const block = opened.blocks[1];
  if (!block || opened.blocks.length < 4) return undefined;
  const nodes = opened.blocks.map(({ node }) => node);
  nodes.splice(3, 0, ...nodes.splice(1, 1));
  const saved = EditorSource.write({ codec, doc: [...nodes, trailing()], fresh: opened.text, opened });
  if (!saved?.opened) return "the save after the move no longer maps to blocks";
  if (!saved.text.includes(opened.text.slice(block.from, block.to))) return "the moved block lost its bytes";
  const back = saved.opened.blocks;
  return back.length === nodes.length && back.every(({ node }, k) => nodes[k]?.eq(node))
    ? undefined
    : "the blocks read back in another order";
};

interface Pair {
  local: ProseNode[];
  mine: number;
  theirs: number;
}

const pairOf = (opened: EditorSource.Opened): Pair | undefined => {
  const [mine = -1] = samples(opened);
  const theirs = opened.blocks.findLastIndex(({ node }) => wordIn(node.textContent));
  const local = editedAt(opened, { index: mine, reword: reworded });
  return local && theirs > mine + 1 ? { local, mine, theirs } : undefined;
};

const meanwhile = (opened: EditorSource.Opened, { local, mine, theirs }: Pair): string | undefined => {
  const { text } = opened;
  const remote = opened.blocks[theirs];
  if (!remote) return "the block to change on disk is gone";
  const { head, tail } = TicketSource.split(text);
  const was = text.slice(remote.from, remote.to);
  const found = wordIn(was);
  const raw = found ? was.slice(0, found.at) + "Elsewhere" + was.slice(found.at + found.word.length) : was;
  const body = text.slice(head.length, remote.from) + raw + text.slice(remote.to, text.length - tail.length);
  const fresh = head.replace("-->", "touched: yes\n-->") + body + tail.replace("\n-->", "\n \n-->");
  const saved = EditorSource.write({ codec, doc: local, fresh, opened });
  if (!saved?.reload) return "a body edit on disk was not merged";
  const now = TicketSource.split(saved.text);
  const disk = TicketSource.split(fresh);
  if (now.head !== disk.head || now.tail !== disk.tail) return "the stamp or rv:seed written meanwhile was overwritten";
  const after = saved.opened?.blocks ?? [];
  const before = saved.disk.blocks;
  const kept = after.every(
    (block, k) => k === mine || saved.text.slice(block.from, block.to) === fresh.slice(before[k]?.from, before[k]?.to),
  );
  if (after.length !== before.length || !kept) return "a block other than the edited one differs from the disk";
  const clash = editedAt(opened, { index: theirs, reword: reworded });
  const through = !!clash && !!EditorSource.write({ codec, doc: clash, fresh, opened });
  return through ? "an edit on the block changed on disk went through" : undefined;
};

const guarded = (run: () => string | undefined): string | undefined => {
  try {
    return run();
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
};

// Every entry's example in one document, so a block is checked the day its entry lands, though no file holds it yet. A line
// naming each entry keeps two examples apart, since a list next to a to-do list would read as one list.
const EXAMPLES = "registry examples";
const examples = InkRegistry.names.flatMap((name) => {
  const entry = InkRegistry.of(name);
  return entry?.example && entry.where.includes("documents") ? [`The ${name} entry reads:\n\n${entry.example}`] : [];
});

const folder = process.argv[2] ?? Sidecar.artifacts();
const copy = mkdtempSync(join(tmpdir(), "document-save-"));
const files = readdirSync(folder)
  .filter((name) => name.endsWith(".md"))
  .map((file) => ({ file, path: join(copy, file) }));
for (const { file, path } of files) cpSync(join(folder, file), path);
// A slug never holds a space, so no document in the folder can take this name.
files.push({ file: EXAMPLES, path: join(copy, `${EXAMPLES}.md`) });
writeFileSync(join(copy, `${EXAMPLES}.md`), `${examples.join("\n\n")}\n`);

const whole: Miss[] = [];
const unsaved: Miss[] = [];
const touched: Miss[] = [];
const merged: Miss[] = [];
const dragged: Miss[] = [];
const unread: Miss[] = [];
const kinds = new Map<string, number>();
let edits = 0;
const wheres = new Map<Where, number>();
let raced = 0;
let shifted = 0;

for (const { file, path } of files) {
  const text = readFileSync(path, "utf8");
  const opened = EditorSource.open(text, codec);
  if (!opened) {
    whole.push({ file, why: "its blocks do not map to their own bytes" });
    continue;
  }
  for (const [index, { node }] of opened.blocks.entries()) {
    const kind = String(node.attrs.kind);
    if (node.type.name !== SourceBlock.name) continue;
    if (file !== EXAMPLES) kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
    else unread.push({ file, why: `block ${index} opens as source:${kind}, ${node.textContent.split("\n")[0]}` });
  }
  const saved = EditorSource.write({
    codec,
    doc: [...opened.blocks.map(({ node }) => node), trailing()],
    fresh: text,
    opened,
  });
  writeFileSync(path, saved?.text ?? "");
  const back = readFileSync(path, "utf8");
  if (back !== text) unsaved.push({ file, why: `bytes changed at offset ${firstDiff(back, text)}` });
  for (const edit of editsOf(opened)) {
    edits++;
    wheres.set(edit.where, (wheres.get(edit.where) ?? 0) + 1);
    const why = guarded(() => oneWord(opened, edit));
    if (why) touched.push({ file, why: `${edit.where}: ${why}` });
  }
  const pair = pairOf(opened);
  const missed = pair && guarded(() => meanwhile(opened, pair));
  if (pair) raced++;
  if (missed) merged.push({ file, why: missed });
  if (opened.blocks.length >= 4) shifted++;
  const lost = guarded(() => movedDown(opened));
  if (lost) dragged.push({ file, why: lost });
}

const list = (misses: Miss[]): string => misses.map(({ file, why }) => `\n  ${file}: ${why}`).join("");
const opens = files.length - whole.length;
const sources = [...kinds].toSorted(([, a], [, b]) => b - a);
let total = 0;
for (const [, count] of sources) total += count;

console.log(`Checked ${files.length - 1} documents and one of ${examples.length} registry examples, copied to ${copy}`);
console.log(`Open whole in the source editor: ${whole.length}${list(whole)}`);
console.log(`Pass 1, open and save with no edit: ${opens - unsaved.length} of ${opens} same bytes${list(unsaved)}`);
console.log(
  `Pass 2, one word in one block: ${edits - touched.length} of ${edits} edits changed only their block, ${wheres.get("kind") ?? 0} one per kind, ${wheres.get("body") ?? 0} in a toggle's body, ${wheres.get("title") ?? 0} in its title and ${wheres.get("placeholder") ?? 0} beside a placeholder${list(touched)}`,
);
console.log(`Pass 3, the file changed on disk meanwhile: ${raced - merged.length} of ${raced} merged${list(merged)}`);
console.log(
  `Pass 4, one block moved two places down: ${shifted - dragged.length} of ${shifted} read back in the new order with its bytes${list(dragged)}`,
);
console.log(
  `Registry examples: ${examples.length - unread.length} of ${examples.length} open as a node of their own${list(unread)}`,
);
console.log(`Source blocks: ${total}, ${sources.map(([kind, count]) => `${kind} ${count}`).join(", ")}`);
process.exitCode =
  whole.length + unsaved.length + touched.length + merged.length + dragged.length + unread.length ? 1 : 0;
