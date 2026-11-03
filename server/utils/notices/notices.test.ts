import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { ChannelStore } from "../channels/store.ts";
import { Channels } from "../channels/index.ts";
import { TaskLane } from "../tasks/lane.ts";
import { NoticeFeeds } from "./index.ts";

const home = realpathSync(mkdtempSync(join(tmpdir(), "notices-")));
const was = { ...process.env };
const CREW: Record<string, string> = { alpha: "dd000003", beta: "dd000004", epsilon: "dd000005" };
const asYou = { by: "YOU", who: "YOU" as const };
const icOf = (slug: string): { by: string; who: "IC" } => ({ by: CREW[slug] ?? "", who: "IC" });

const stamp = (slug: string, state: string, extra = ""): void =>
  writeFileSync(
    join(home, "sidecar", "artifacts", `${slug}.md`),
    `<!-- artifact\nslug:    ${slug}\ntitle:   ${slug}\nproject: cela\nstate:   ${state}\n${extra}-->\n# ${slug}\n`,
  );

const raise = async (slug: string, text: string): Promise<string> =>
  (await Channels.post({ given: slug, author: icOf(slug), text })).id;

const doneLine = (post: string, slug: string): Parameters<typeof NoticeFeeds.done>[0][number] => ({
  id: `raise:${post}`,
  slug,
  who: "Ivy",
  where: `#${slug}`,
  what: "A raise",
});

before(() => {
  Object.assign(process.env, { CLAUDE_CONFIG_DIR: home, CLAUDE_BIN: join(home, "no-claude") });
  mkdirSync(join(home, "sidecar", "artifacts"), { recursive: true });
  mkdirSync(join(home, "sessions"), { recursive: true });
  for (const [n, [slug, key]] of Object.entries(CREW).entries()) {
    const sessionId = `${key}-1111-2222-3333-444444444444`;
    const name = `[Cela] IC ${slug} lane`;
    writeFileSync(
      join(home, "sessions", `${n}.json`),
      JSON.stringify({ pid: process.pid, sessionId, name, cwd: home, updatedAt: n }),
    );
    stamp(slug, "running");
  }
});

after(() => {
  process.env = was;
  rmSync(home, { recursive: true, force: true });
});

test("an unanswered raise waits, with who wrote it and where", async () => {
  const post = await raise("alpha", "@boss Should it close?");
  const found = NoticeFeeds.feed().raises.find((one) => one.post === post);
  assert.equal(found?.slug, "alpha");
  assert.equal(found?.from, CREW.alpha);
  assert.match(found?.text ?? "", /Should it close/);
});

test("Done takes a raise out of the feed, the tree's count and the channel, and it stays stored on disk", async () => {
  const post = await raise("alpha", "@boss Done me");
  const count = Channels.summary().alpha?.raised ?? 0;
  assert.ok(Channels.read("alpha").raised.includes(post));

  NoticeFeeds.done([doneLine(post, "alpha")]);

  assert.ok(!NoticeFeeds.feed().raises.some((one) => one.post === post));
  assert.equal(Channels.summary().alpha?.raised, count - 1);
  assert.ok(!Channels.read("alpha").raised.includes(post));
  assert.ok(ChannelStore.read("alpha").some((one) => one.kind === "post" && one.id === post));
  const stored = Object.keys(JSON.parse(readFileSync(join(home, "sidecar", "notices-done.json"), "utf8")));
  assert.ok(stored.includes(`raise:${post}`));
  assert.ok(NoticeFeeds.feed().earlier.some((one) => one.id === `raise:${post}` && one.how === "done"));
});

test("Mark read takes a raise out of the bell, the tree's count and the channel's red, and a reply still answers it", async () => {
  const post = await raise("epsilon", "@boss Read me");
  const count = Channels.summary().epsilon?.raised ?? 0;
  assert.ok(Channels.read("epsilon").raised.includes(post));

  NoticeFeeds.read([`raise:${post}`]);

  const feed = NoticeFeeds.feed();
  assert.ok(feed.read.includes(`raise:${post}`));
  assert.ok(!feed.raises.some((one) => one.post === post));
  assert.ok(!feed.earlier.some((one) => one.id === `raise:${post}`));
  assert.ok(!Channels.read("epsilon").raised.includes(post));
  assert.equal(Channels.summary().epsilon?.raised, count - 1);

  await Channels.post({ given: "epsilon", author: asYou, text: "yes", thread: post });
  assert.ok(NoticeFeeds.feed().earlier.some((one) => one.id === `raise:${post}` && one.how === "answered"));
});

test("a pressed X on a card is stored beside the read ids, and it leaves the raise in the feed and the channel", async () => {
  const post = await raise("alpha", "@boss Hide me");
  const id = `raise:${post}`;

  NoticeFeeds.hide([id], true);

  const feed = NoticeFeeds.feed();
  assert.ok(feed.hidden.includes(id));
  assert.ok(feed.raises.some((one) => one.post === post));
  assert.ok(!feed.read.includes(id) && !feed.done.includes(id));
  assert.ok(Channels.read("alpha").raised.includes(post));
  assert.ok(Object.keys(JSON.parse(readFileSync(join(home, "sidecar", "notices-hidden.json"), "utf8"))).includes(id));

  NoticeFeeds.hide([id], false);
  assert.ok(!NoticeFeeds.feed().hidden.includes(id));
});

test("a reply takes a raise to Earlier as answered", async () => {
  const post = await raise("beta", "@boss Answer me");
  await Channels.post({ given: "beta", author: asYou, text: "yes", thread: post });
  const feed = NoticeFeeds.feed();
  assert.ok(!feed.raises.some((one) => one.post === post));
  assert.ok(feed.earlier.some((one) => one.id === `raise:${post}` && one.how === "answered"));
});

test("a post with no @boss never waits on the user", async () => {
  const post = await raise("beta", "Just a note for the room");
  assert.ok(!NoticeFeeds.feed().raises.some((one) => one.post === post));
});

test("a finished temporary workstream waits on the user and a permanent one never does", () => {
  stamp("gamma", "finished");
  stamp("delta", "finished", "kind:    permanent\n");
  const finished = NoticeFeeds.feed().finished.map((one) => one.slug);
  assert.ok(finished.includes("gamma"));
  assert.ok(!finished.includes("delta"));
});

test("an open escalation waits and goes to Earlier once it is decided", () => {
  const { thread } = TaskLane.escalate({ given: "epsilon", caller: icOf("epsilon"), kind: "escalation", text: "Which red?" });
  assert.ok(NoticeFeeds.feed().asks.some((one) => one.slug === "epsilon" && one.question === "Which red?"));

  TaskLane.decide({ given: "epsilon", caller: asYou, answer: "the warm one", thread: String(thread.n) });

  const feed = NoticeFeeds.feed();
  assert.ok(!feed.asks.some((one) => one.slug === "epsilon"));
  assert.ok(feed.earlier.some((one) => one.where === "#epsilon" && one.how === "decided"));
});

test("Earlier keeps seven days, while a Done raise stays out of the count for good", async () => {
  const post = await raise("beta", "@boss Old one");
  NoticeFeeds.done([doneLine(post, "beta")]);
  const later = NoticeFeeds.feed(Date.now() + 8 * 86_400_000);
  assert.ok(!later.earlier.some((one) => one.id === `raise:${post}`));
  assert.ok(!later.raises.some((one) => one.post === post));
});
