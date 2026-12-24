import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Editor } from "@tiptap/core";
import type { Node as ProseNode } from "@tiptap/pm/model";
import { EditorNodes, EditorSource, SourceBlock } from "../../app/utils/editor/index.ts";
import { Sidecar } from "../../lib/sidecar/paths.ts";
import { InkRegistry } from "../../shared/utils/markdown/registry.ts";
import { TicketSource } from "../../shared/utils/ticket/source.ts";
import { Edits } from "./edits.ts";

interface Span {
  from: number;
  to: number;
}

type Edit = ReturnType<typeof Edits.editsOf>[number];

interface Miss {
  file: string;
  why: string;
}

// tiptap adds the plugins when it mounts on a page, which node has none of, so the check adds them the way mount does.
const editor = new Editor({
  content: { type: "doc", content: [{ type: "paragraph" }] },
  editable: false,
  extensions: EditorNodes.extensions(),
});
editor.view.updateState(editor.state.reconfigure({ plugins: editor.extensionManager.plugins }));
const { markdown, schema } = editor;
if (!markdown) throw new Error("The editor holds no Markdown extension");
const codec: EditorSource.Codec = { markdown, schema };
let updates = 0;
editor.on("update", () => updates++);

const shown = (opened: EditorSource.Opened): number => {
  updates = 0;
  EditorSource.show(editor, opened);
  return updates;
};

const startOf = (index: number): number => {
  let at = 0;
  for (const node of editor.state.doc.children.slice(0, index)) at += node.nodeSize;
  return at;
};

const trailing = (): ProseNode => codec.schema.node("paragraph");

const firstDiff = (a: string, b: string): number => {
  let at = 0;
  while (at < a.length && a[at] === b[at]) at++;
  return at;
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

interface Landing {
  at: number;
  block: ProseNode;
  made: ProseNode;
}

type Land = (landing: Landing) => void;

const replaced: Land = ({ at, block, made }) => {
  editor.view.dispatch(editor.state.tr.replaceWith(at, at + block.nodeSize, made));
};

// One key per transaction, as a person types, since autolink acts on the space typed after a word.
const typed: Land = ({ at, block, made }) => {
  let end = at + block.nodeSize - 1;
  for (const key of made.textContent.slice(block.textContent.length)) {
    editor.view.dispatch(editor.state.tr.insertText(key, end));
    end++;
  }
};

const lands: Record<Edit["where"], Land> = {
  body: replaced,
  end: typed,
  kind: replaced,
  placeholder: replaced,
  title: replaced,
};

// The edit lands in the editor as transactions, so its plugins act on it as they do on typing, and must leave it as made.
const oneWord = (opened: EditorSource.Opened, { index, reword, where }: Edit): string | undefined => {
  const block = opened.blocks[index];
  const json = block && reword(block.node.toJSON());
  if (!block || !json) return undefined;
  const made = schema.nodeFromJSON(json);
  shown(opened);
  lands[where]({ at: startOf(index), block: block.node, made });
  const doc = editor.state.doc.children;
  const edited = doc[index];
  if (!edited) return `${Edits.kindOf(block.node)} block ${index}: the edit left no block in its place`;
  if (!edited.eq(made))
    return `${Edits.kindOf(block.node)} block ${index}: the editor changed the edit, to ${JSON.stringify(edited.toJSON())}`;
  const saved = EditorSource.write({ codec, doc, fresh: opened.text, opened });
  if (!saved)
    return `${Edits.kindOf(block.node)} block ${index}: the save refused an edit with nothing on disk changed`;
  const moved = outside({ after: saved.text, before: opened.text }, block);
  if (moved) return `${Edits.kindOf(block.node)} block ${index}: ${moved}`;
  const written = saved.text.slice(block.from, saved.text.length - (opened.text.length - block.to));
  if (/^\n|\n$/.test(written))
    return `${Edits.kindOf(block.node)} block ${index}: the edited block writes a blank line around it`;
  if (!saved.opened) return `${Edits.kindOf(block.node)} block ${index}: the saved file no longer maps to blocks`;
  const back = saved.opened.blocks[index]?.node;
  const reads = saved.opened.blocks.length === opened.blocks.length && !!back?.eq(edited);
  return reads ? undefined : `${Edits.kindOf(block.node)} block ${index}: the edited block reads back different`;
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
  const [mine = -1] = Edits.samples(opened);
  const theirs = opened.blocks.findLastIndex(({ node }) => Edits.wordIn(node.textContent));
  const local = editedAt(opened, { index: mine, reword: Edits.reworded });
  return local && theirs > mine + 1 ? { local, mine, theirs } : undefined;
};

const meanwhile = (opened: EditorSource.Opened, { local, mine, theirs }: Pair): string | undefined => {
  const { text } = opened;
  const remote = opened.blocks[theirs];
  if (!remote) return "the block to change on disk is gone";
  const { head, tail } = TicketSource.split(text);
  const was = text.slice(remote.from, remote.to);
  const found = Edits.wordIn(was);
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
  const clash = editedAt(opened, { index: theirs, reword: Edits.reworded });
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

const copy = mkdtempSync(join(tmpdir(), "document-save-"));
const copied = (folder: string, under: string): { file: string; path: string }[] =>
  readdirSync(folder)
    .filter((name) => name.endsWith(".md"))
    .map((name) => {
      const file = join(under, name);
      cpSync(join(folder, name), join(copy, file));
      return { file, path: join(copy, file) };
    });

const files = copied(process.argv[2] ?? Sidecar.artifacts(), "");
mkdirSync(join(copy, "fixtures"));
const fixtures = copied(join(import.meta.dirname, "../fixtures"), "fixtures");
// A slug never holds a space, so no document in the folder can take this name.
const pinned = [...fixtures, { file: EXAMPLES, path: join(copy, `${EXAMPLES}.md`) }];
writeFileSync(join(copy, `${EXAMPLES}.md`), `${examples.join("\n\n")}\n`);
files.push(...pinned);
const isPinned = (file: string): boolean => pinned.some((one) => one.file === file);

const whole: Miss[] = [];
const unsaved: Miss[] = [];
const touched: Miss[] = [];
const merged: Miss[] = [];
const dragged: Miss[] = [];
const unread: Miss[] = [];
const kinds = new Map<string, number>();
let edits = 0;
const wheres = new Map<Edit["where"], number>();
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
    if (!isPinned(file)) kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
    else unread.push({ file, why: `block ${index} opens as source:${kind}, ${node.textContent.split("\n")[0]}` });
  }
  const fired = shown(opened);
  const saved = EditorSource.write({ codec, doc: editor.state.doc.children, fresh: text, opened });
  writeFileSync(path, saved?.text ?? "");
  const back = readFileSync(path, "utf8");
  const loaded = editor.state.doc;
  editor.commands.undo();
  const why = [
    fired ? "opening it fired an update, which saves it" : "",
    back === text ? "" : `bytes changed at offset ${firstDiff(back, text)}`,
    editor.state.doc.eq(loaded) ? "" : "undo right after opening took the file back out",
  ]
    .filter(Boolean)
    .join(", ");
  if (why) unsaved.push({ file, why });
  for (const edit of Edits.editsOf(opened)) {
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

console.log(
  `Checked ${files.length - pinned.length} documents, ${fixtures.length} fixtures and one of ${examples.length} registry examples, copied to ${copy}`,
);
console.log(`Open whole in the source editor: ${whole.length}${list(whole)}`);
console.log(
  `Pass 1, open in the editor, save and undo with no edit: ${opens - unsaved.length} of ${opens} same bytes${list(unsaved)}`,
);
console.log(
  `Pass 2, one word in one block: ${edits - touched.length} of ${edits} edits changed only their block, ${wheres.get("kind") ?? 0} one per kind, ${wheres.get("body") ?? 0} in a toggle's body, ${wheres.get("title") ?? 0} in its title and ${wheres.get("placeholder") ?? 0} beside a placeholder and ${wheres.get("end") ?? 0} typed after a heading${list(touched)}`,
);
console.log(`Pass 3, the file changed on disk meanwhile: ${raced - merged.length} of ${raced} merged${list(merged)}`);
console.log(
  `Pass 4, one block moved two places down: ${shifted - dragged.length} of ${shifted} read back in the new order with its bytes${list(dragged)}`,
);
const missed = (file: string): number => unread.filter((miss) => miss.file === file).length;
console.log(
  `Registry examples: ${examples.length - missed(EXAMPLES)} of ${examples.length} open as a node of their own, and fixtures: ${fixtures.filter(({ file }) => !missed(file)).length} of ${fixtures.length} with every block a node${list(unread)}`,
);
console.log(`Source blocks: ${total}, ${sources.map(([kind, count]) => `${kind} ${count}`).join(", ")}`);
process.exitCode =
  whole.length + unsaved.length + touched.length + merged.length + dragged.length + unread.length ? 1 : 0;
