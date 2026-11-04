import assert from "node:assert/strict";
import { test } from "node:test";
import type { Node } from "comark";
import { ProseFolds } from "./prose-folds.ts";
import { ProseTree } from "./prose-tree.ts";

const REVIEW = `Two things to fix before you push, and one that can wait.

## Must fix

- Rename is missing from the row menu.
- Copy id copies the whole key.

\`\`\`ts [src/tree/menu.ts:6-9]
const a = 1;
const b = 2;
\`\`\`

## Can wait

Reveal in the tree scrolls to the row.

Want me to make both fixes?`;

const foldedOf = async (value: string): Promise<Node[]> => {
  const { nodes } = await ProseTree.parse(value);
  return ProseFolds.withFolds({ raw: nodes, groups: nodes.map((node) => [node]), prefix: "7-1" });
};

const attrsOf = (node?: Node): Record<string, unknown> => (!node || typeof node === "string" ? {} : node[1]);
const childrenOf = (node?: Node): Node[] => (!node || typeof node === "string" ? [] : (node.slice(2) as Node[]));
const idsOf = (nodes: Node[]): unknown[] => nodes.map((node) => attrsOf(node).id);

test("a heading folds with the blocks under it, and each of them folds on its own", async () => {
  const [first, must, wait] = await foldedOf(REVIEW);
  assert.deepEqual(attrsOf(first), {
    id: "7-1/0",
    of: "paragraph",
    words: "Two things to fix before you push, and one that can wait.",
    meta: "paragraph · 12 words",
  });
  assert.deepEqual(attrsOf(must), {
    id: "7-1/1",
    of: "section",
    lead: "Must fix",
    words: "Rename is missing from the row menu.",
    meta: "section · 2 blocks",
  });
  const [heading, list, code] = childrenOf(must);
  assert.equal(typeof heading !== "string" && heading?.[0], "h2");
  assert.deepEqual(attrsOf(list), { id: "7-1/2", of: "list", words: "Rename is missing from the row menu.", meta: "list · 2 items" });
  assert.deepEqual(attrsOf(code), {
    id: "7-1/3",
    of: "code",
    lead: "src/tree/menu.ts:6–9",
    isMono: true,
    words: "",
    meta: "code · 2 lines",
  });
  assert.deepEqual(idsOf([wait as Node]), ["7-1/4"]);
  assert.equal(attrsOf(wait).meta, "section · 2 blocks");
});

test("a section runs to the next heading of its level, so a subheading folds inside it", async () => {
  const nodes = await foldedOf("## A\n\ntext\n\n### B\n\nmore\n\n## C\n\nlast");
  assert.deepEqual(idsOf(nodes), ["7-1/0", "7-1/4"]);
  const [, text, sub] = childrenOf(nodes[0]);
  assert.deepEqual([attrsOf(text).id, attrsOf(sub).id, attrsOf(sub).meta], ["7-1/1", "7-1/2", "section · 1 block"]);
});

test("a quote and a heading with nothing under it have nothing to fold", async () => {
  const nodes = await foldedOf("> a quote\n\n# Last");
  assert.deepEqual(
    nodes.map((node) => typeof node !== "string" && node[0]),
    ["blockquote", "h1"],
  );
});
