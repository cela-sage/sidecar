import assert from "node:assert/strict";
import { test } from "node:test";
import type { Node } from "comark";
import type { ArtifactMeta } from "../../shared/types/artifact.ts";
import { ProseTree } from "./prose-tree.ts";

const page = (slug: string, format: ArtifactMeta["format"]): ArtifactMeta => ({
  format,
  kind: "page",
  path: `/Users/me/.claude/sidecar/artifacts/${slug}.${format}`,
  slug,
  title: slug,
});

const PAGES = [page("plan", "md"), page("sales-report", "html"), page("forecast", "ipynb")];

const fenceOf = async (value: string): Promise<Record<string, unknown> | undefined> => {
  const { nodes } = await ProseTree.parse(value);
  const fence = nodes.find((node) => typeof node !== "string" && node[0] === "pre");
  return typeof fence === "string" ? undefined : fence?.[1];
};

const framed = async (value: string): Promise<Node[]> =>
  ProseTree.withPages((await ProseTree.parse(value)).nodes, ProseTree.pagesOf(PAGES));

const framesIn = (nodes: Node[]): unknown[] =>
  nodes.flatMap((node) => (typeof node !== "string" && node[0] === "page-frame" ? [node[1].slug] : []));

test("a mermaid fence with its closing line is closed, and one still being written is open", async () => {
  assert.equal((await fenceOf("```mermaid\nflowchart LR\n  A --> B\n```"))?.isOpen, undefined);
  assert.equal((await fenceOf("before\n\n```mermaid\nflowchart LR\n  A --> B\n```\n\nafter"))?.isOpen, undefined);
  assert.equal((await fenceOf("```mermaid\nflowchart LR\n  A --> B"))?.isOpen, true);
  assert.equal((await fenceOf("```mermaid\nflowchart LR\n  A --> B\n``"))?.isOpen, true);
  assert.equal((await fenceOf("```ts\nconst a = 1;"))?.isOpen, undefined);
});

test("a path or slug alone on its line frames under that line, in any of the forms the answer can write it", async () => {
  for (const [value, slug] of [
    ["/Users/me/.claude/sidecar/artifacts/plan.md", "plan"],
    ["~/.claude/sidecar/artifacts/sales-report.html", "sales-report"],
    ["`/Users/me/.claude/sidecar/artifacts/forecast.ipynb`", "forecast"],
    ["plan.md", "plan"],
    ["sales-report", "sales-report"],
    ["[the report](/Users/me/.claude/sidecar/artifacts/sales-report.html)", "sales-report"],
  ] as const) {
    const nodes = await framed(`The numbers are in.\n\n${value}`);
    assert.deepEqual(framesIn(nodes), [slug], value);
    assert.equal(nodes.at(-1)?.[0], "page-frame", value);
  }
});

test("the line splits its paragraph, so the frame sits right under it and the text around it keeps its order", async () => {
  const nodes = await framed("Done.\n/Users/me/.claude/sidecar/artifacts/plan.md\nRead the second part first.");
  assert.deepEqual(nodes, [
    ["p", {}, "Done."],
    ["p", {}, "/Users/me/.claude/sidecar/artifacts/plan.md"],
    ["page-frame", { slug: "plan" }],
    ["p", {}, "Read the second part first."],
  ]);
});

test("inside a sentence, in a bullet or outside the artifact folder it stays what it was", async () => {
  for (const value of [
    "See /Users/me/.claude/sidecar/artifacts/plan.md for the rest.",
    "See [the plan](/Users/me/.claude/sidecar/artifacts/plan.md) for the rest.",
    "The plan is in `plan.md` now.",
    "- /Users/me/.claude/sidecar/artifacts/plan.md",
    "> /Users/me/.claude/sidecar/artifacts/plan.md",
    "/Users/me/Notes/plan.md",
    "/Users/me/.claude/sidecar/artifacts/gone.html",
    "https://example.com/plan.md",
    "unknown-slug",
    "```\n/Users/me/.claude/sidecar/artifacts/plan.md\n```",
  ]) {
    const { nodes } = await ProseTree.parse(value);
    assert.deepEqual(ProseTree.withPages(nodes, ProseTree.pagesOf(PAGES)), nodes, value);
  }
});

test("a line of a paragraph that names no page leaves the paragraph whole", async () => {
  const value = "Results:\nfoo\nbar";
  const { nodes } = await ProseTree.parse(value);
  assert.deepEqual(ProseTree.withPages(nodes, ProseTree.pagesOf(PAGES)), nodes);
});
