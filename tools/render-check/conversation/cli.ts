import { execFile } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { createConnection } from "node:net";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import type { IsolatedServer } from "../support/server/isolated.ts";
import { type LivePage, Report, until } from "../support/browser/page.ts";

const { check } = Report;
// A socket that never finished a request counts as busy, so a close waits this long for what is in flight and then cuts the rest.
const CLOSE_GRACE_MS = 2000;

export interface Said {
  code: number;
  out: string;
  err: string;
  ms: number;
}

export interface Call {
  session?: string;
  args?: string[];
  slug?: string;
  waitMs?: number;
  input?: string;
  isTyped?: boolean;
}

interface Stored {
  kind: string;
  id: string;
  by: string;
  text: string;
  key?: string;
  thread?: string;
  mentions?: { boss?: boolean };
}

interface Conversation {
  first: string;
  title: string;
}

interface Expected {
  conversation: Conversation;
  since?: string;
  lines: string[];
}

interface Answer<T> {
  ok: boolean;
  status: number;
  body: T;
}

export interface CliContext {
  page: LivePage;
  server: IsolatedServer;
  slug: string;
  quietMs: number;
  scenario: (name: string, subject: string, steps: (one: Conversation) => Promise<void>) => Promise<void>;
  api: <T>(path: string, init?: RequestInit) => Promise<Answer<T>>;
  clear: (key: string) => Promise<Answer<{ from: string; to: string }>>;
  stop: (key: string) => Promise<Answer<unknown>>;
  running: () => { key: string; id: string; status?: string }[];
  latest: (key: string) => string;
  hopsFrom: (key: string) => string[];
  idOf: (key: string) => string;
  launch: (title: string) => Promise<string>;
  begin: (title: string) => Promise<string>;
  transcriptOf: (key: string) => string;
  lastLine: () => Promise<string | undefined>;
  expectOne: (name: string, expected: Expected) => Promise<string>;
}

const watched = <T>(promise: Promise<T>): { promise: Promise<T>; isDone: () => boolean } => {
  let done = false;
  void promise.finally(() => (done = true));
  return { promise, isDone: () => done };
};

export interface OldBuild {
  routes: () => string[];
  routesCarrying: (...words: string[]) => string[];
  close: () => Promise<void>;
}

export interface CliRig {
  cli: (call: Call) => Promise<Said>;
  noServerCode: (name: string) => void;
  oldBuild: () => Promise<OldBuild>;
  watched: typeof watched;
}

const rigOf = ({ server, slug: SLUG }: CliContext): CliRig => {
  const imports = join(server.home, "server-imports");
  const hook = join(server.root, "tools", "render-check", "support", "server", "imports.ts");
  const clean = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(CLAUDE|SIDECAR|NITRO|NOTES_)/.test(name)));

  const cli = ({ session, args = [], slug = SLUG, waitMs, input = "", isTyped }: Call): Promise<Said> =>
    new Promise((done) => {
      const began = Date.now();
      const child = execFile(
        join(server.root, "bin", "sidecar"),
        ["task", slug, ...args],
        {
          cwd: server.cwd,
          env: {
            ...clean,
            HOME: server.home,
            PATH: `${join(server.home, "bin")}:${process.env.PATH}`,
            CLAUDE_BIN: server.claude,
            CLAUDE_CONFIG_DIR: server.config,
            NOTES_ARTIFACTS: join(server.home, "artifacts"),
            SIDECAR_URL: server.loopback,
            NODE_NO_WARNINGS: "1",
            NODE_OPTIONS: `--import ${hook}`,
            SIDECAR_SERVER_IMPORTS: imports,
            ...(session ? { CLAUDE_CODE_SESSION_ID: session } : {}),
            ...(waitMs ? { SIDECAR_WAIT_MS: String(waitMs) } : {}),
            ...(isTyped ? { SIDECAR_TYPED: "1" } : {}),
          },
        },
        (error, out, err) => done({ code: error ? Number(error.code) : 0, out, err, ms: Date.now() - began }),
      );
      child.stdin?.end(input);
    });

  const noServerCode = (name: string): void => {
    const loaded = existsSync(imports) ? readFileSync(imports, "utf8").trim().split("\n") : [];
    check(`${name}: the CLI loaded nothing from server/`, !loaded.length, `${loaded.length} modules, the first ${loaded[0] ?? "none"}`);
    rmSync(imports, { force: true });
  };

  // A page left open and a mod's own heard reach this port too, so what the CLI under test asked is what carries the words it was given.
  const oldBuild = async (): Promise<OldBuild> => {
    const asked: { route: string; body: string }[] = [];
    const stub = createServer(async (req, reply) => {
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(Buffer.from(chunk as Uint8Array));
      asked.push({ route: `${req.method} ${req.url}`, body: Buffer.concat(chunks).toString() });
      reply.writeHead(200, { "content-type": "text/html;charset=utf-8" });
      reply.end("<!DOCTYPE html><html><head><title>Sidecar</title></head></html>");
    });
    await new Promise<void>((ready) => stub.listen(Number(new URL(server.loopback).port), "localhost", ready));
    return {
      routes: () => asked.map(({ route }) => route),
      routesCarrying: (...words) =>
        asked.filter(({ route, body }) => words.some((word) => route.includes(word) || body.includes(word))).map(({ route }) => route),
      close: () =>
        new Promise((done) => {
          stub.close(() => done());
          stub.closeIdleConnections();
          setTimeout(() => stub.closeAllConnections(), CLOSE_GRACE_MS).unref();
        }),
    };
  };

  return { cli, noServerCode, oldBuild, watched };
};

const run = async (context: CliContext, { cli, noServerCode, oldBuild }: CliRig): Promise<void> => {
  const { server, page, slug: SLUG, scenario, api, clear, stop, running, latest, hopsFrom, idOf, launch, lastLine, expectOne, quietMs } = context;
  const channelFile = join(server.config, "sidecar", "channels", `${SLUG}.jsonl`);

  const entries = (): Stored[] =>
    readFileSync(channelFile, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line) as Stored);

  const stored = (word: string): Stored[] => entries().filter((one) => one.kind === "post" && one.text.includes(word));

  const faceOf = async (key: string): Promise<string> =>
    (await api<{ key: string; agent?: { name: string } }[]>("/api/sessions")).body.find((one) => one.key === key)?.agent?.name ?? key;

  const isPosted = (said: Said, tail: string): boolean => new RegExp(`^posted [0-9a-f]{8} in #${SLUG}, ${tail}\n$`).test(said.out);

  await scenario("the CLI: an agent's post and read right after a clear, before the server followed it", "cli-rejoin", async (one) => {
    const name = "cli rejoin";
    const since = await lastLine();
    const earlier = entries().length;
    const clearing = clear(one.first);
    check(`${name}: its process took a new id`, await until(async () => running().some(({ key }) => key !== one.first), 20_000), JSON.stringify(running()));
    const id = running()[0]?.id ?? "";
    const posted = await cli({ session: id, args: ["post", "words straight after the clear"] });
    const read = await cli({ session: id, args: ["channel"] });
    await clearing;
    await sleep(quietMs);
    const [post] = stored("words straight after the clear");
    check(`${name}: the post prints as today`, isPosted(posted, "and it notified no one, since it has no @"), `${posted.code} ${posted.out}${posted.err}`);
    check(`${name}: it lands as the agent, never as the user`, !!post && post.by !== "YOU" && hopsFrom(one.first).includes(post.by), post?.by);
    check(`${name}: the read answers`, read.code === 0 && read.out.includes(`#${SLUG}  Lifecycle check`), `${read.code} ${read.err}`);
    const readers = entries().slice(earlier).filter((line) => line.kind === "read").map((line) => line.key);
    check(`${name}: and moves the agent's cursor, never the user's`, !readers.includes("YOU") && readers.some((key) => !!key && hopsFrom(one.first).includes(key)), readers.join(", "));
    await expectOne(name, { conversation: one, since, lines: [`clear:${latest(one.first)}`] });
    noServerCode(name);
  });

  await scenario("the CLI: a post and a read while the server is down", "cli-down", async (one) => {
    const name = "cli down";
    const word = "written while the server was down";
    const id = idOf(one.first);
    await server.down();
    const posting = watched(cli({ session: id, args: ["post", word] }));
    const reading = watched(cli({ session: id, args: ["channel"] }));
    await sleep(4000);
    check(`${name}: the post waits for the server`, !posting.isDone());
    check(`${name}: the read waits for the server`, !reading.isDone());
    check(`${name}: nothing is written meanwhile`, !stored(word).length, JSON.stringify(stored(word)));
    await server.up();
    const [posted, read] = await Promise.all([posting.promise, reading.promise]);
    const landed = stored(word);
    check(`${name}: the post lands once the server answers`, isPosted(posted, "and it notified no one, since it has no @"), `${posted.code} ${posted.out}${posted.err}`);
    check(`${name}: once, and as the agent`, landed.length === 1 && landed[0]?.by === one.first, JSON.stringify(landed));
    check(`${name}: the read answers once it is back`, read.code === 0 && read.out.includes(`#${SLUG}  Lifecycle check`), `${read.code} ${read.err}`);
    noServerCode(name);
  });

  await scenario("the CLI: the server stays down", "cli-gone", async (one) => {
    const name = "cli gone";
    const word = "never reaches anyone";
    const id = idOf(one.first);
    await server.down();
    try {
      const read = await cli({ session: id, args: ["channel"] });
      const posted = await cli({ session: id, args: ["post", word], waitMs: 1000 });
      check(`${name}: a read waits about 30 s`, read.ms >= 29_000 && read.ms < 36_000, `${read.ms} ms`);
      check(`${name}: and fails with exit 1`, read.code === 1 && !read.out, `${read.code} ${read.out}`);
      check(
        `${name}: and says what to do`,
        read.err.includes(`the sidecar did not answer at ${server.loopback} for 30 s, so nothing happened. sidecar status says why, and sidecar start brings it up`),
        read.err,
      );
      check(`${name}: a post that gives up wrote nothing`, posted.code === 1 && !stored(word).length, `${posted.code} ${JSON.stringify(stored(word))}`);
      noServerCode(name);
    } finally {
      await server.up();
    }
  });

  await scenario("the CLI: a new CLI against the old build, between a fast-forward and a restart", "cli-old", async (one) => {
    const name = "cli old";
    const word = "sent during a release";
    const id = idOf(one.first);
    await page.send("Page.navigate", { url: `${server.url}/c/${one.first}` });
    await until(() => page.run<boolean>(`document.readyState === "complete"`));
    await server.down();
    const old = await oldBuild();
    const held = createConnection(Number(new URL(server.loopback).port), "localhost");
    const refused = await cli({ session: id, args: ["post", "gives up during a release"], waitMs: 1000 });
    check(`${name}: a 200 page from the old build is no answer`, refused.code === 1 && refused.err.includes("runs an older build") && !stored("gives up during a release").length, `${refused.code} ${refused.out}${refused.err}`);
    const posting = watched(cli({ session: id, args: ["post", word] }));
    await sleep(3000);
    check(`${name}: the post waits through it`, !posting.isDone());
    const mine = old.routesCarrying("gives up during a release", word);
    check(`${name}: it asks only its own route, never the page's, which writes as the user`, mine.length > 0 && mine.every((route) => route === "POST /api/cli/channel/post"), [...new Set(mine)].join(", "));
    check(`${name}: the page left open asks the old build too`, await until(async () => old.routes().some((route) => route.startsWith("GET ")), 15_000), [...new Set(old.routes())].join(", "));
    const closed = await Promise.race([old.close().then(() => true), sleep(15_000).then(() => false)]);
    check(`${name}: the old build closes with a connection still open`, closed);
    held.destroy();
    await server.up();
    const posted = await posting.promise;
    const landed = stored(word);
    check(`${name}: and lands once the restart is done`, isPosted(posted, "and it notified no one, since it has no @"), `${posted.code} ${posted.out}${posted.err}`);
    check(`${name}: once, and as the agent`, landed.length === 1 && landed[0]?.by === one.first, JSON.stringify(landed));
    await page.send("Page.navigate", { url: "about:blank" });
    noServerCode(name);
  });

  await scenario("the CLI: who each caller is", "cli-who", async (one) => {
    const name = "cli who";
    const byOf = (word: string): string | undefined => stored(word)[0]?.by;
    const id = idOf(one.first);

    await cli({ session: id, args: ["post", "from the agent"] });
    check(`${name}: an agent's CLI posts as its key`, byOf("from the agent") === one.first, byOf("from the agent"));
    await cli({ args: ["post", "from the terminal"] });
    check(`${name}: the user's own terminal posts as the user`, byOf("from the terminal") === "YOU", byOf("from the terminal"));
    const plain = await launch(`lifecycle plain ${one.first}`);
    await cli({ session: idOf(plain), args: ["post", "from a plain conversation"] });
    check(`${name}: a conversation with no role posts as the user`, byOf("from a plain conversation") === "YOU", byOf("from a plain conversation"));
    await stop(plain);
    await until(async () => running().length === 1, 20_000);

    const stranger = "ffffffff-0000-4000-8000-000000000000";
    const unknown = await cli({ session: stranger, args: ["post", "from nobody"] });
    check(`${name}: a session nothing knows is refused`, unknown.code === 2 && unknown.err === "the sidecar knows no conversation ffffffff, so it did nothing rather than act as the user\n", `${unknown.code} ${unknown.out}${unknown.err}`);
    check(`${name}: and writes nothing, least of all as the user`, !stored("from nobody").length, JSON.stringify(stored("from nobody")));

    const moved = await clear(one.first);
    await sleep(quietMs);
    await cli({ session: id, args: ["post", "from a shell started before the clear"] });
    const stale = byOf("from a shell started before the clear");
    check(`${name}: a shell on the old key posts as where the key went`, stale === moved.body.to, stale);
    const live = latest(one.first);
    await stop(live);
    await until(async () => !running().length, 20_000);
    await cli({ session: idOf(live), args: ["post", "from a leftover of a stopped agent"] });
    const leftover = byOf("from a leftover of a stopped agent");
    check(`${name}: a stopped agent's leftover posts as the agent`, leftover === live, leftover);

    const asked = { text: "no origin", given: SLUG };
    const fromNowhere = await fetch(`${server.loopback}/api/tasks/${SLUG}/channel`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(asked) });
    check(`${name}: the page's route refuses what is not a page`, fromNowhere.status === 403 && !stored("no origin").length, String(fromNowhere.status));
    const page = await api<{ by?: string }>(`/api/tasks/${SLUG}/channel`, { method: "POST", body: JSON.stringify({ text: "from the page" }) });
    check(`${name}: the page posts as the user`, page.body.by === "YOU", JSON.stringify(page.body));
    const noSession = await fetch(`${server.loopback}/api/cli/channel/post`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ given: SLUG, text: "no session field" }) });
    check(`${name}: the CLI's route refuses a call with no session field`, noSession.status === 400 && !stored("no session field").length, String(noSession.status));
    noServerCode(name);
  });

  await scenario("the CLI: who may post where", "cli-rules", async (one) => {
    const name = "cli rules";
    const member = idOf(one.first);
    const outsider = await launch(`[Cela] IC other-workstream ${one.first}`);
    const outside = idOf(outsider);
    const outsiderName = await faceOf(outsider);
    const refused = (said: Said, words: string): boolean => said.code === 2 && said.err === `${words}\n`;

    const post = await cli({ session: outside, args: ["post", "not my channel"] });
    check(`${name}: an outsider cannot post`, refused(post, `you are not in #${SLUG}, so you cannot post there`) && !stored("not my channel").length, `${post.code} ${post.err}`);
    const read = await cli({ session: outside, args: ["channel"] });
    check(`${name}: nor read`, refused(read, `you are not in #${SLUG}, so you read it only from a message that mentions you`), `${read.code} ${read.err}`);

    const said = await cli({ session: member, args: ["post", "a post to react to"] });
    const root = /^posted ([0-9a-f]{8})/.exec(said.out)?.[1] ?? "";
    const react = await cli({ session: outside, args: ["react", root, ":eyes:"] });
    check(`${name}: nor react`, refused(react, `you are not in #${SLUG}, so you cannot react there`), `${react.code} ${react.err}`);
    const aimed = await cli({ session: member, args: ["post", `@${outsider} look`] });
    check(`${name}: an agent cannot @ outside its channel`, refused(aimed, `\`${outsider}\` not in #${SLUG}, and an agent can @ only the channel's members`), `${aimed.code} ${aimed.err}`);

    const ask = await cli({ args: ["post", `@${outsider} what do you think?`] });
    const asked = /^posted ([0-9a-f]{8})/.exec(ask.out)?.[1] ?? "";
    check(`${name}: the user's terminal can`, isPosted(ask, `notified ${outsiderName}; ${outsiderName} outside the channel gets one read`), `${ask.code} ${ask.out}${ask.err}`);
    const first = await cli({ session: outside, args: ["channel", "--upto", asked] });
    check(`${name}: the outsider gets one read`, first.code === 0 && first.out.includes("what do you think?"), `${first.code} ${first.err}`);
    const second = await cli({ session: outside, args: ["channel", "--upto", asked] });
    check(`${name}: and only one`, second.code === 2 && second.err.startsWith(`you spent your one read of #${SLUG} on `), `${second.code} ${second.err}`);
    const answer = await cli({ session: outside, args: ["post", "my answer from outside", "--thread", asked] });
    const landed = stored("my answer from outside")[0];
    check(`${name}: and answers in that thread as itself`, answer.code === 0 && landed?.by === outsider && landed.thread === asked, `${answer.err} ${JSON.stringify(landed)}`);
    const elsewhere = await cli({ session: outside, args: ["post", "and some more", "--thread", root] });
    check(`${name}: but in no other thread`, refused(elsewhere, `you are not in #${SLUG}, so you cannot post there`), `${elsewhere.code} ${elsewhere.err}`);

    const assistant = await launch(`[meta] EA lifecycle ${one.first}`);
    const speaks = await cli({ session: idOf(assistant), args: ["post", "from the Assistant"] });
    check(`${name}: the Assistant speaks anywhere, as itself`, speaks.code === 0 && stored("from the Assistant")[0]?.by === assistant, `${speaks.err} ${JSON.stringify(stored("from the Assistant"))}`);

    const raised = await cli({ session: member, args: ["post", "@boss ship it?"] });
    const boss = stored("@boss ship it?")[0];
    check(`${name}: @boss raises it to the user`, isPosted(raised, "raised it to the user, who answers in its thread") && boss?.mentions?.boss === true && boss.by === one.first, `${raised.out}${raised.err} ${JSON.stringify(boss)}`);

    const invited = await cli({ session: member, args: ["invite", `@${outsiderName}`] });
    check(`${name}: an Individual Contributor cannot invite`, refused(invited, `only the user, the Assistant or the Domain Lead of #${SLUG} invites a guest`), `${invited.code} ${invited.err}`);
    const guest = await cli({ args: ["invite", `@${outsiderName}`] });
    check(`${name}: the user's terminal can`, guest.out === `${outsiderName} is a guest of #${SLUG}: an @ reaches it, and it keeps its own workstream\n`, `${guest.out}${guest.err}`);
    const gone = await cli({ args: ["uninvite", `@${outsiderName}`] });
    check(`${name}: and take it out`, gone.out === `${outsiderName} left #${SLUG}, so an @ no longer reaches it\n`, `${gone.out}${gone.err}`);
    noServerCode(name);
  });

  await scenario("the CLI: every sentence it prints holds", "cli-words", async (one) => {
    const name = "cli words";
    const id = idOf(one.first);
    const face = await faceOf(one.first);
    const words = async (label: string, call: Call, expected: Partial<Said>): Promise<Said> => {
      const said = await cli(call);
      const isSame = (Object.keys(expected) as (keyof Said)[]).every((field) => said[field] === expected[field]);
      check(`${name}: ${label}`, isSame, `${said.code} ${said.out}${said.err}`);
      return said;
    };

    const said = await cli({ session: id, args: ["post", "words to read"] });
    const post = /^posted ([0-9a-f]{8})/.exec(said.out)?.[1] ?? "";
    check(`${name}: a post with no @`, isPosted(said, "and it notified no one, since it has no @"), said.out);
    const read = await cli({ session: id, args: ["channel"] });
    const shown = read.out.split("\n");
    check(`${name}: the head of a read`, shown[0] === `#${SLUG}  Lifecycle check` && !!shown[1]?.startsWith(`Members: ${face} IC ${one.first}`) && shown[2] === "", shown.slice(0, 3).join(" | "));
    check(`${name}: a post in a read`, new RegExp(`^  .{13} ${post}  ${face} IC: words to read$`).test(shown.find((line) => line.includes(post)) ?? ""), shown.find((line) => line.includes(post)));
    check(`${name}: the foot of a read`, shown.at(-2) === `Answer in a thread with: sidecar task ${SLUG} post "<text>" --thread <id>`, shown.at(-2));
    await words("nothing new", { session: id, args: ["channel", "--new"] }, { code: 0 });
    const fresh = await cli({ session: id, args: ["channel", "--new"] });
    check(`${name}: a read with nothing new`, fresh.out.includes("\nNothing new.\n"), fresh.out);
    const json = JSON.parse((await cli({ session: id, args: ["channel", "--json"] })).out) as Record<string, unknown>;
    check(`${name}: --json is the channel and nothing else`, Object.keys(json).join() === "slug,title,archived,members,removed,lines,reactions", Object.keys(json).join());

    await words("a reaction", { session: id, args: ["react", post, ":eyes:"] }, { out: `reacted 👀 :eyes: to ${post} in #${SLUG}\n` });
    await words("a repeat", { session: id, args: ["react", post, "👀"] }, { out: `you already reacted 👀 :eyes: to ${post}, so nothing changed\n` });
    await words("a take-back", { session: id, args: ["react", post, ":eyes:", "--remove"] }, { out: `took back 👀 :eyes: from ${post} in #${SLUG}\n` });
    await words("a take-back of nothing", { session: id, args: ["react", post, ":eyes:", "--remove"] }, { out: `you had no 👀 :eyes: on ${post}, so nothing changed\n` });
    await cli({ args: ["react", post, "🙋"] });
    await words("a post the user took", { session: id, args: ["react", post, "🙋"] }, { out: `reacted 🙋 :raising_hand: to ${post} in #${SLUG}, and the user took it first, so check with them before you start\n` });

    await words("a post with no words", { session: id, args: ["post", ""] }, { code: 2, err: 'post needs the message in quotes: post "<text>"\n' });
    await words("a broadcast with no thread", { session: id, args: ["post", "loud", "--broadcast"] }, { code: 2, err: "a reply goes to the channel too only from its thread: add --thread <id>\n" });
    await words("a thread that is not there", { session: id, args: ["post", "hello", "--thread", "ffffffff"] }, { code: 2, err: "no post ffffffff in this channel\n" });
    const nobody = await cli({ session: id, args: ["post", "@nobodyatall hello"] });
    check(`${name}: a mention of no one`, nobody.code === 2 && new RegExp(`^@nobodyatall matches no one in #${SLUG} \\(${face}.*\\), and a mention you mean as a word goes in backticks\n$`).test(nobody.err), nobody.err);
    await words("a reaction with no emoji", { session: id, args: ["react", post] }, { code: 2, err: "react needs the post and the emoji: react <id> :eyes:\n" });
    await words("not an emoji", { session: id, args: ["react", post, "nope"] }, { code: 2, err: "nope is not an emoji, so give the character or a shortcode like :eyes:\n" });
    await words("a reaction on nothing", { session: id, args: ["react", "ffffffff", ":eyes:"] }, { code: 2, err: "no post ffffffff in this channel\n" });
    await words("a read up to nothing", { session: id, args: ["channel", "--upto", "ffffffff"] }, { code: 2, err: `no line ffffffff in #${SLUG}\n` });
    await words("a task that is not there", { session: id, args: ["post", "hello"], slug: "nothing-like-this" }, { code: 1, err: "no artifact matching 'nothing-like-this'\n" });
    await words("an agent with no such name", { args: ["invite", "@nobodyatall"] }, { code: 2, err: "no agent is named @nobodyatall\n" });
    noServerCode(name);
  });
};

export const LifecycleCli = { rigOf, run };
