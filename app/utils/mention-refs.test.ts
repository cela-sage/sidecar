import assert from "node:assert/strict";
import { test } from "node:test";
import type { Node } from "comark";
import { Handles } from "../../shared/utils/handles.ts";
import { MentionRefs } from "./mention-refs.ts";
import { ProseTree } from "./prose-tree.ts";

const wordsOf = (nodes: Node[]): string[] =>
  nodes.flatMap((node): string[] => {
    if (typeof node === "string") return [];
    const [tag, attrs, ...children] = node;
    return tag === "mention-ref" ? [String(attrs.word)] : wordsOf(children as Node[]);
  });

const marked = async (text: string): Promise<string[]> =>
  wordsOf(MentionRefs.withMentions((await ProseTree.parse(text)).nodes));

const POSTS = {
  text: "@Juno take the row menu",
  bold: "**@Juno** and *@Pip*",
  list: "- @Juno one\n- two @Pip\n  - nested @Ivo",
  quote: "> @Ivo said it\n\n@all hear this",
  link: "see [@Juno](https://x.y) and https://x.y/@pip",
  table: "| who | what |\n|---|---|\n| @Juno | rows |",
  heading: "## @Juno's row",
  inlineCode: "`@Juno` is a word, @Pip is not",
  fence: "```sh\n@Juno\n```\n@Pip",
  unclosedFence: "@Pip first\n\n```sh\n@Juno never closes",
  scoped: "bump @cela/design and @cela/mode, mail a@b.co",
  key: "@bbbbbbb1 and @bbbbbbb1x",
};

test("a name in text, bold, a list, a quote, a link, a table or a heading is marked", async () => {
  assert.deepEqual(await marked(POSTS.text), ["Juno"]);
  assert.deepEqual(await marked(POSTS.bold), ["Juno", "Pip"]);
  assert.deepEqual(await marked(POSTS.list), ["Juno", "Pip", "Ivo"]);
  assert.deepEqual(await marked(POSTS.quote), ["Ivo", "all"]);
  assert.deepEqual(await marked(POSTS.link), ["Juno"]);
  assert.deepEqual(await marked(POSTS.table), ["Juno"]);
  assert.deepEqual(await marked(POSTS.heading), ["Juno"]);
});

test("a name in code or a fence, a scoped package and an address stay words", async () => {
  assert.deepEqual(await marked(POSTS.inlineCode), ["Pip"]);
  assert.deepEqual(await marked(POSTS.fence), ["Pip"]);
  assert.deepEqual(await marked(POSTS.unclosedFence), ["Pip"]);
  assert.deepEqual(await marked(POSTS.scoped), []);
});

test("what the page marks is what the server notifies, for every kind of post", async () => {
  for (const text of Object.values(POSTS))
    assert.deepEqual(
      await marked(text),
      Handles.of(text).map(({ word }) => word),
      text,
    );
});
