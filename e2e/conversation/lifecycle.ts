import { execFile, spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { promisify } from "node:util";
import { Cdp } from "../support/browser/cdp.ts";
import { launchChrome } from "../support/browser/chrome.ts";
import { IsolatedServer } from "../support/server/isolated.ts";
import { LifecycleCli } from "./cli.ts";
import { LifecycleLane } from "./lane.ts";
import { openPage, Report, until } from "../support/browser/page.ts";
import { StubModel } from "../support/claude/stub-model.ts";

const { check } = Report;

interface Conversation {
  first: string;
  title: string;
  face?: string;
}

interface Moved {
  from: string;
  to: string;
}

interface Session {
  key: string;
  name?: string;
  status?: string;
}

interface Member {
  key: string;
  title: string;
  presence: string;
  agent?: { name: string };
}

interface Line {
  id: string;
  kind: string;
  key?: string;
  keys?: string[];
}

interface Channel {
  members: Member[];
  removed: { key: string; title: string }[];
  lines: Line[];
}

interface Reach {
  notified: string[];
  missed: string[];
  asleep: string[];
}

interface Running {
  pid: number;
  key: string;
  id: string;
  status?: string;
}

interface RegistryRow {
  pid: number;
  sessionId: string;
  messagingSocketPath?: string;
}

interface Answer<T> {
  ok: boolean;
  status: number;
  body: T;
}

interface Expected {
  conversation: Conversation;
  since?: string;
  lines: string[];
}

const SLUG = "lifecycle-check";
const QUIET_MS = 3000;
const CACHE_MS = 16_000;
const FRESH_ATTACH_MS = 10_000;
const FROZEN_MS = 8000;
const MOD_LIMIT_MS = 60_000;
const SLEPT_MS = 30_000;
const SLEPT_EXIT = 3;
const only = process.argv[2];

spawn("caffeinate", ["-ims", "-w", String(process.pid)], { stdio: "ignore" }).on("error", () => undefined);

const model = await StubModel.start();
const server = await IsolatedServer.start({ modelUrl: model.url });
const chrome = await launchChrome(1280, 900, 20_000);
const cdp = await Cdp.connect(chrome.wsUrl, 10_000);
const page = await openPage(cdp);

let closing: Promise<void> | undefined;
const closeAll = (): Promise<void> => {
  closing ??= (async () => {
    cdp.close();
    chrome.stop();
    await server.close();
    model.close();
  })();
  return closing;
};

let slept = 0;
const provesNothing = (): void => {
  console.log(`\nTHE MACHINE SLEPT for ${Math.round(slept / 1000)} seconds during this run, so the run proves nothing. Run it again with the machine awake.`);
  process.exit(SLEPT_EXIT);
};

// A sleeping machine stops every process but not the clock, so each wait in here would report a failure the product never had.
let ticked = Date.now();
const clockWatch = setInterval(() => {
  const gap = Date.now() - ticked;
  ticked += gap;
  if (gap < SLEPT_MS) return;
  slept = gap;
  clearInterval(clockWatch);
  void closeAll().finally(provesNothing);
}, 1000);

const run = promisify(execFile);
const sidecar = join(server.config, "sidecar");
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("CLAUDE")));

const api = async <T>(path: string, init?: RequestInit): Promise<Answer<T>> => {
  const answer = await fetch(`${server.loopback}${path}`, {
    ...init,
    headers: { "content-type": "application/json", origin: server.loopback },
  });
  const body = (await answer.json().catch(() => undefined)) as T;
  return { ok: answer.ok, status: answer.status, body };
};

const sessions = async (): Promise<Session[]> => (await api<Session[]>("/api/sessions")).body;
const channel = async (): Promise<Channel> => (await api<Channel>(`/api/tasks/${SLUG}/channel`)).body;
const clear = (key: string): Promise<Answer<Moved>> => api<Moved>(`/api/sessions/${key}/clear`, { method: "POST" });
const stop = (key: string): Promise<Answer<{ key?: string; stopping?: boolean }>> =>
  api(`/api/sessions/${key}/kill`, { method: "POST" });
const command = (key: string, name: string, args = ""): Promise<Answer<{ session?: string }>> =>
  api(`/api/sessions/${key}/command`, { method: "POST", body: JSON.stringify({ name, args }) });
const dockOn = (key: string, typed?: string): Promise<Answer<unknown>> =>
  api("/api/dock/session", { method: "POST", body: JSON.stringify({ project: "cela", key, cols: 120, rows: 30, ...(typed ? { typed } : {}) }) });

const tabsOn = async (key: string): Promise<number> =>
  (await api<{ key?: string }[]>("/api/dock")).body.filter((one) => one.key === key).length;

const closeTabs = async (): Promise<void> => {
  for (const { id } of (await api<{ id: string }[]>("/api/dock")).body) await api(`/api/dock/${id}/close`, { method: "POST" });
};

const say = async (text: string): Promise<Reach | undefined> =>
  (await api<{ reach?: Reach }>(`/api/tasks/${SLUG}/channel`, { method: "POST", body: JSON.stringify({ text }) })).body.reach;

const moves = (): Moved[] => {
  try {
    return readFileSync(join(sidecar, "moves.jsonl"), "utf8")
      .trim()
      .split("\n")
      .filter(Boolean)
      .map((one) => JSON.parse(one) as Moved);
  } catch {
    return [];
  }
};

const latest = (key: string): string => moves().reduce((now, { from, to }) => (from === now ? to : now), key);

const hopsFrom = (key: string): string[] => {
  const hops = [key];
  for (const { from, to } of moves()) if (from === hops.at(-1)) hops.push(to);
  return hops;
};

const isLive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

const running = (): Running[] =>
  readdirSync(join(server.config, "sessions"))
    .filter((name) => name.endsWith(".json"))
    .map((name) => JSON.parse(readFileSync(join(server.config, "sessions", name), "utf8")) as { pid: number; sessionId: string; status?: string })
    .filter(({ pid }) => isLive(pid))
    .map(({ pid, sessionId, status }) => ({ pid, key: sessionId.slice(0, 8), id: sessionId, status }));

const transcripts = (): { name: string; text: string }[] => {
  const projects = join(server.config, "projects");
  return readdirSync(projects).flatMap((project) =>
    readdirSync(join(projects, project))
      .filter((name) => name.endsWith(".jsonl"))
      .map((name) => ({ name, text: readFileSync(join(projects, project, name), "utf8") })),
  );
};

const transcriptOf = (key: string): string => transcripts().find(({ name }) => name.startsWith(key))?.text ?? "";

const clearsRun = (title: string): number =>
  transcripts()
    .filter(({ text }) => text.includes(title))
    .reduce((count, { text }) => count + text.split("<command-name>/clear</command-name>").length - 1, 0);

const queued = (key: string): number => transcriptOf(key).split('"operation":"enqueue"').length - 1;

const isFramed = (text: string): boolean => text.includes('"Another Claude session sent a message:\\n[[sidecar');

const freeze = async (pid: number, ms: number): Promise<void> => {
  process.kill(pid, "SIGSTOP");
  await sleep(ms);
  process.kill(pid, "SIGCONT");
};

const inboxOf = (key: string): number | undefined => {
  const folder = join(server.config, "sessions");
  const names = readdirSync(folder);
  for (const name of names.filter((one) => one.endsWith(".json"))) {
    try {
      const { pid, sessionId, messagingSocketPath } = JSON.parse(readFileSync(join(folder, name), "utf8")) as RegistryRow;
      const hasToken = names.some((one) => one.startsWith(`${pid}.`) && one.endsWith(".key"));
      if (sessionId.startsWith(key) && messagingSocketPath && hasToken && isLive(pid)) return pid;
    } catch {
      continue;
    }
  }
  return undefined;
};

const frozenAtInbox = async (key: string, ms: number): Promise<Promise<void>> => {
  for (const end = Date.now() + 60_000; Date.now() < end; await sleep(5)) {
    const pid = inboxOf(key);
    if (pid) return freeze(pid, ms);
  }
  throw new Error(`${key} never opened its inbox`);
};

const asleepNow = async (key: string): Promise<void> => {
  await stop(key);
  check("it stops", await until(async () => !running().length, 30_000), JSON.stringify(running()));
  await until(async () => (await channel()).members.find((row) => row.key === key)?.presence === "offline", 30_000);
};

const landedOn = (word: string): string[] =>
  readFileSync(join(sidecar, "events.jsonl"), "utf8")
    .split("\n")
    .filter((line) => line.includes('"message.landed"') && line.includes(word))
    .map((line) => (JSON.parse(line) as { data: { key: string } }).data.key);

const begin = async (title: string, flags: string[] = []): Promise<string> => {
  const started = await run(server.claude, ["--bg", ...flags, "--name", title, "--", "Reply with the single word ok."], {
    cwd: server.cwd,
    env: { ...env, NOTES_ARTIFACTS: join(server.home, "artifacts") },
    timeout: 60_000,
  });
  const [first] = started.stdout.replace(/\x1b\[[0-9;]*m/g, "").match(/\b[0-9a-f]{8}\b/) ?? [];
  if (!first) throw new Error(`claude --bg printed no key: ${started.stdout}`);
  return first;
};

const launch = async (title: string, flags: string[] = []): Promise<string> => {
  const first = await begin(title, flags);
  const isIdle = async (): Promise<boolean> => (await sessions()).find((one) => one.key === first)?.status === "idle";
  if (!(await until(async () => transcriptOf(first).includes('"type":"assistant"') && (await isIdle()), 60_000)))
    throw new Error(`${first} never answered`);
  return first;
};

const idOf = (key: string): string => transcripts().find(({ name }) => name.startsWith(key))?.name.replace(".jsonl", "") ?? key;

const start = async (subject: string): Promise<Conversation> => {
  const title = `[Cela] IC ${SLUG} ${subject}`;
  const first = await launch(title);
  if (!(await until(async () => (await channel()).members.some((one) => one.key === first), 30_000)))
    throw new Error(`${first} never joined #${SLUG}`);
  const face = (await channel()).members.find((one) => one.key === first)?.agent?.name;
  return { first, title, ...(face ? { face } : {}) };
};

const linesAfter = (lines: Line[], last?: string): string[] =>
  lines
    .slice(last ? lines.findIndex((one) => one.id === last) + 1 : 0)
    .filter((one) => one.kind !== "post")
    .map((one) => `${one.kind}:${one.key ?? one.keys?.join(",") ?? ""}`);

const lastLine = async (): Promise<string | undefined> => (await channel()).lines.at(-1)?.id;

const expectOne = async (name: string, { conversation, since, lines }: Expected): Promise<string> => {
  const { first, title, face } = conversation;
  const live = latest(first);
  const processes = running();
  const now = await channel();
  const rows = (await sessions()).filter((one) => one.name === title);
  const members = now.members.filter((one) => one.title === title);
  const said = linesAfter(now.lines, since);
  check(
    `${name}: one process, on the key every old key resolves to`,
    processes.length === 1 && processes[0]?.key === live,
    `${processes.map((one) => `${one.pid} on ${one.key}`).join(", ")}, resolves to ${live}`,
  );
  check(`${name}: one key`, rows.length === 1 && rows[0]?.key === live, `rows ${rows.map((one) => one.key).join(", ")}`);
  check(`${name}: one member`, members.length === 1 && members[0]?.key === live, members.map((one) => one.key).join(", "));
  check(`${name}: one name`, !!face && members.every((one) => one.agent?.name === face), `${face} and ${members.map((one) => one.agent?.name).join(", ")}`);
  check(`${name}: no one left`, !now.removed.some((one) => one.title === title), now.removed.map((one) => one.key).join(", "));
  check(`${name}: the channel says only ${lines.join(" ") || "nothing"}`, said.join(" ") === lines.join(" "), said.join(" ") || "nothing");
  return live;
};

const stoppedClean = async (name: string, key: string): Promise<void> => {
  const since = await lastLine();
  const answer = await stop(key);
  check(`${name}: the stop answers`, answer.ok, JSON.stringify(answer.body));
  check(`${name}: it stops`, await until(async () => !running().length, 20_000), JSON.stringify(running()));
  await sleep(QUIET_MS);
  const said = linesAfter((await channel()).lines, since);
  check(`${name}: a stop says only offline:${key}`, said.join(" ") === `offline:${key}`, said.join(" ") || "nothing");
};

const stoppedThenWoken = async (name: string, one: Conversation, live: string): Promise<void> => {
  await stoppedClean(name, live);
  const asleep = await lastLine();
  const back = await say(`@${one.first} Reply with the single word ok.`);
  check(`${name}: an @ wakes it on its key`, back?.notified.includes(live) === true && !back.missed.length, JSON.stringify(back));
  await expectOne(`${name}, woken`, { conversation: one, since: asleep, lines: [`online:${live}`] });
};

const jobRows = async (): Promise<{ id: string; pid?: number }[]> => {
  const { stdout } = await run(server.claude, ["agents", "--json", "--all"], { cwd: server.cwd, env });
  return JSON.parse(stdout) as { id: string; pid?: number }[];
};

const stopAll = async (): Promise<void> => {
  for (const { id, pid } of await jobRows())
    if (pid) await run(server.claude, ["stop", id], { cwd: server.cwd, env }).catch(() => undefined);
  await until(async () => !running().length, 20_000);
  await until(async () => !(await channel()).members.some((one) => one.presence === "online"), 30_000);
};

const readFromCli = async (): Promise<void> => {
  await run(join(server.root, "bin", "sidecar"), ["task", SLUG, "channel"], {
    cwd: server.cwd,
    env: {
      ...env,
      HOME: server.home,
      CLAUDE_BIN: server.claude,
      CLAUDE_CONFIG_DIR: server.config,
      NOTES_ARTIFACTS: join(server.home, "artifacts"),
      SIDECAR_URL: server.loopback,
    },
  });
};

const removeJob = async (job: string): Promise<void> => {
  await run(server.claude, ["rm", job], { cwd: server.cwd, env });
  const isHeld = async (): Promise<boolean> => (await jobRows()).some(({ id }) => id === job);
  check("no job holds it", await until(async () => !(await isHeld()), 15_000), JSON.stringify(await jobRows()));
  await sleep(CACHE_MS);
  await sessions();
  await sleep(QUIET_MS);
};

const log = (): string => readFileSync(join(server.home, "server.log"), "utf8");

const branched = async (name: string, one: Conversation, since?: string): Promise<void> => {
  await sleep(QUIET_MS);
  const live = latest(one.first);
  check(`${name}: the server followed it`, live !== one.first && hopsFrom(one.first).length === 2, hopsFrom(one.first).join(" > "));
  await readFromCli();
  await expectOne(name, { conversation: one, since, lines: [`branch:${live}`] });
  check(`${name}: what it knew stays`, transcriptOf(live).includes("Reply with the single word ok."));
  const next = await command(one.first, "cost");
  check(`${name}: a command on the old key reaches it`, next.body?.session === live, JSON.stringify(next.body));
  const word = `${one.first}word`;
  const reach = await say(`@${one.first} ${word} Reply with the single word ok.`);
  check(`${name}: an @ to the old key reaches it`, reach?.notified.includes(live) === true && !reach.asleep.length, JSON.stringify(reach));
  check(`${name}: and lands there`, await until(async () => landedOn(word).includes(live), 15_000), landedOn(word).join(", "));
  check(`${name}: nothing woke`, running().length === 1, JSON.stringify(running()));
  await stoppedThenWoken(name, one, live);
};

const duringRestart = async (key: string, move: () => Promise<unknown>): Promise<void> => {
  const release = model.hold();
  await command(key, "compact");
  check("the queue is held", await until(async () => model.held() > 0, 20_000));
  await move();
  await server.down();
  release();
  check("it moved while the server was down", await until(async () => running()[0]?.key !== key, 30_000), JSON.stringify(running()));
  await sleep(QUIET_MS);
  await server.up();
  await sleep(QUIET_MS);
};

const stayedApart = async (one: Conversation, other: Conversation, since?: string): Promise<void> => {
  const now = await channel();
  const nameOf = (key: string): string | undefined => now.members.find((row) => row.key === key)?.agent?.name;
  const rows = await sessions();
  check("nothing merged", !hopsFrom(one.first)[1] && !hopsFrom(other.first)[1], hopsFrom(one.first).join(" > "));
  check("one process, on that key", running().length === 1 && running()[0]?.key === other.first, JSON.stringify(running()));
  check("that key has its own name", nameOf(other.first) === other.face, `${other.face} and ${nameOf(other.first)}`);
  check("the old key keeps its own name", nameOf(one.first) === one.face, `${one.face} and ${nameOf(one.first)}`);
  check("that key has its own title", rows.find((row) => row.key === other.first)?.name === other.title, rows.find((row) => row.key === other.first)?.name);
  check("the old key keeps its own title", rows.find((row) => row.key === one.first)?.name === one.title, rows.find((row) => row.key === one.first)?.name);
  check("one member each", now.members.filter((row) => row.title === one.title || row.title === other.title).length === 2, now.members.map((row) => `${row.key} ${row.title}`).join(", "));
  const said = linesAfter(now.lines, since).sort().join(" ");
  check("the old key goes offline and that key comes online", said === `offline:${one.first} online:${other.first}`, said);
};

const scenario = async (name: string, subject: string, steps: (one: Conversation) => Promise<void>): Promise<void> => {
  if (only && !name.includes(only)) return;
  console.log(`\n${name}`);
  await start(subject)
    .then(steps)
    .catch((error: unknown) => check(`${name}: ran to the end`, false, String(error)));
  await stopAll();
};

mkdirSync(join(server.home, "artifacts"), { recursive: true });
writeFileSync(
  join(server.home, "artifacts", `${SLUG}.md`),
  `<!-- artifact\nslug:    ${SLUG}\ntitle:   Lifecycle check\nkind:    permanent\nupdated: 2026-11-02\nproject: cela\nstate:   running\n-->\n# Lifecycle check\n`,
);

const RULE_OPENS = "The sidecar is installed";
const RULE_ENDS = "renders under the paragraph that names it";
const ROLE = "LIFECYCLE ROLE";

const timesIn = (text: string, word: string): number => text.split(word).length - 1;

const lastAsked = (since: number): { system: string; messages: string } | undefined => {
  const asked = model.requests().slice(since).map((one) => JSON.parse(one) as { system?: unknown; messages?: unknown });
  const main = asked.filter((one) => JSON.stringify(one.system ?? "").includes(ROLE)).at(-1);
  return main && { system: JSON.stringify(main.system ?? ""), messages: JSON.stringify(main.messages ?? "") };
};

const oneCopy = async (name: string, since: number, ask: () => Promise<unknown>): Promise<string> => {
  await ask();
  check(`${name}: the session asked the model`, await until(async () => !!lastAsked(since), 30_000));
  const asked = lastAsked(since);
  check(`${name}: not in the system prompt`, !asked?.system.includes(RULE_OPENS));
  check(`${name}: one whole copy in its messages`, asked ? timesIn(asked.messages, RULE_OPENS) === 1 && timesIn(asked.messages, RULE_ENDS) === 1 : false, asked && `${timesIn(asked.messages, RULE_OPENS)} and ${timesIn(asked.messages, RULE_ENDS)}`);
  return asked?.messages ?? "";
};

try {
  await scenario("two clears while a /compact holds the queue", "compact", async (one) => {
    const since = await lastLine();
    const row = `document.querySelector('[data-conversation="${one.first}"]')`;
    const inMenu = (word: string): string =>
      `[...document.querySelectorAll('[data-region="org-conversation-menu"] button')].find((one) => one.textContent.trim() === ${JSON.stringify(word)})`;
    const openMenu = (): Promise<unknown> =>
      page.run(`${row}.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 200, clientY: 200 }))`);
    const toasts = (): Promise<string> => page.run(`document.querySelector('[data-region="toaster"]')?.textContent ?? ''`);
    await page.send("Page.navigate", { url: `${server.url}/c/${one.first}` });
    check("the page shows its row", await until(() => page.run(`!!${row}`), 30_000));

    const release = model.hold();
    await command(one.first, "compact");
    check("the compact is in flight", await until(async () => model.held() > 0, 20_000));
    await openMenu();
    check("the menu offers Clear context", await until(() => page.run(`!!${inMenu("Clear context")}`)));
    await page.run(`${inMenu("Clear context")}.click()`);
    check("a toast shows the clear pending", await until(async () => (await toasts()).includes("Clearing")), await toasts());
    await sleep(3000);
    check("and stays past a toast's dwell", (await toasts()).includes("Clearing"), await toasts());
    await openMenu();
    check("the menu shows it pending and takes no click", await until(() => page.run(`${inMenu("Clearing context")}?.disabled === true`)));
    await page.run(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
    const second = clear(one.first);
    await sleep(1000);
    check("nothing moved under the compact", !moves().length, JSON.stringify(moves()));
    release();
    const answered = await second;
    await sleep(QUIET_MS);
    check("the second clear returns the first move", !!answered.body.to && answered.body.to === latest(one.first), `${answered.body.to}, resolves to ${latest(one.first)}`);
    check("the pending toast goes when the move lands", !(await toasts()).includes("Clearing") && (await toasts()).includes("Cleared"), await toasts());
    check("one command", clearsRun(one.title) === 1, `${clearsRun(one.title)} /clear ran`);
    const live = await expectOne("two clears", { conversation: one, since, lines: [`clear:${latest(one.first)}`] });
    await stoppedClean("two clears", live);
  });

  await scenario("two clears while a turn runs", "turn", async (one) => {
    const since = await lastLine();
    const release = model.hold();
    await say(`@${one.first} Reply with the single word ok.`);
    check("the turn is in flight", await until(async () => model.held() > 0, 20_000));
    const [first, second] = await Promise.all([clear(one.first), sleep(150).then(() => clear(one.first))]);
    release();
    check("the second clear returns the first move", !!first.body.to && first.body.to === second.body.to, `${first.body.to} and ${second.body.to}`);
    await sleep(QUIET_MS);
    check("one command", clearsRun(one.title) === 1, `${clearsRun(one.title)} /clear ran`);
    await expectOne("under a turn", { conversation: one, since, lines: [`clear:${latest(one.first)}`] });
  });

  await scenario("a clear typed on top of a sidecar clear", "typed", async (one) => {
    const since = await lastLine();
    const release = model.hold();
    await say(`@${one.first} Reply with the single word ok.`);
    check("the turn is in flight", await until(async () => model.held() > 0, 20_000));
    const before = queued(one.first);
    const dock = await dockOn(one.first, "/clear");
    check("the dock types it", dock.ok, String(dock.status));
    check("the typed clear waits in the queue", await until(async () => queued(one.first) > before, 20_000), String(queued(one.first)));
    const moved = await clear(one.first);
    release();
    await sleep(QUIET_MS);
    const hops = hopsFrom(one.first);
    const live = latest(one.first);
    check("both ran, and each hop is recorded", hops.length === 3 && clearsRun(one.title) >= 1, `${clearsRun(one.title)} /clear rows, hops ${hops.join(" > ")}`);
    check("the move lands on the last key", moved.body.to === live, `${moved.body.to}, resolves to ${live}`);
    await expectOne("typed on top", { conversation: one, since, lines: [`clear:${live}`] });
    const word = "plum";
    const reach = await say(`@${hops[1] ?? one.first} ${word} Reply with the single word ok.`);
    check("an @ to the middle key reaches the live process", reach?.notified.includes(live) === true && !reach.missed.length, JSON.stringify(reach));
    check("and lands there", await until(async () => landedOn(word).includes(live), 15_000), landedOn(word).join(", "));
    check("no second process", running().length === 1, JSON.stringify(running()));
  });

  await scenario("a clear typed right after a sidecar clear landed", "after", async (one) => {
    const since = await lastLine();
    const moved = await clear(one.first);
    await command(moved.body.to, "clear");
    await sleep(QUIET_MS * 2);
    check("two clears, two hops", hopsFrom(one.first).length === 3, hopsFrom(one.first).join(" > "));
    const live = latest(one.first);
    await expectOne("typed after", { conversation: one, since, lines: [`clear:${live}`, `clear:${live}`] });
  });

  await scenario("a clear, then an @ to the old key", "old-key", async (one) => {
    const since = await lastLine();
    const moved = await clear(one.first);
    check("the clear moved", !!moved.body.to && moved.body.to !== one.first, JSON.stringify(moved.body));
    await sleep(QUIET_MS);
    await readFromCli();
    await expectOne("after the clear and a read from an agent's CLI", { conversation: one, since, lines: [`clear:${moved.body.to}`] });
    const again = await clear(one.first);
    await sleep(QUIET_MS);
    check("a clear on the old key answers the move and sends nothing", again.body.to === moved.body.to && clearsRun(one.title) === 1, `${again.body.to}, ${clearsRun(one.title)} /clear ran`);
    const word = "quince";
    const reach = await say(`@${one.first} ${word} Reply with the single word ok.`);
    check("the @ reaches the live process", reach?.notified.includes(moved.body.to) === true && !reach.asleep.length, JSON.stringify(reach));
    check("and lands there", await until(async () => landedOn(word).includes(moved.body.to), 15_000), landedOn(word).join(", "));
    check("nothing woke", running().length === 1, JSON.stringify(running()));
    await stoppedClean("after the clear", moved.body.to);
  });

  await scenario("a stop, then an @", "stopped", async (one) => {
    await stop(one.first);
    check("it is offline", await until(async () => !running().length, 20_000), JSON.stringify(running()));
    const since = await lastLine();
    const word = "medlar";
    const reach = await say(`@${one.first} ${word} Reply with the single word ok.`);
    check("the @ wakes it", reach?.notified.includes(one.first) === true && !reach.missed.length, JSON.stringify(reach));
    check("and lands there", await until(async () => landedOn(word).includes(one.first), 30_000), landedOn(word).join(", "));
    await expectOne("woken", { conversation: one, since, lines: [`online:${one.first}`] });
  });

  await scenario("a clear, then a stop, then an @ that wakes the old conversation's new key", "cleared-stopped", async (one) => {
    const moved = await clear(one.first);
    await sleep(QUIET_MS);
    const word = "loquat";
    await say(`@${moved.body.to} ${word} Reply with the single word ok.`);
    await until(async () => transcriptOf(moved.body.to).includes('"type":"assistant"'), 20_000);
    await stoppedClean("cleared with a turn", moved.body.to);
    const since = await lastLine();
    const reach = await say(`@${one.first} Reply with the single word ok.`);
    check("the @ to the old key wakes where it went", reach?.notified.includes(moved.body.to) === true && !reach.missed.length, JSON.stringify(reach));
    await expectOne("woken after a clear", { conversation: one, since, lines: [`online:${moved.body.to}`] });
  });

  await scenario("a clear, a stop, then an @ to a job whose session holds only the clear", "empty", async (one) => {
    const moved = await clear(one.first);
    await sleep(QUIET_MS);
    await stoppedClean("a cleared job", moved.body.to);
    check("its session holds no turn", !transcriptOf(moved.body.to).includes('"type":"assistant"'));
    const since = await lastLine();
    const word = "damson";
    const reach = await say(`@${moved.body.to} ${word} Reply with the single word ok.`);
    check("the @ wakes it through respawn", reach?.notified.includes(moved.body.to) === true && !reach.missed.length, JSON.stringify(reach));
    check("and lands there", await until(async () => landedOn(word).includes(moved.body.to), 30_000), landedOn(word).join(", "));
    check("and it answers", await until(async () => transcriptOf(moved.body.to).includes('"type":"assistant"'), 20_000));
    await expectOne("a cleared job woken", { conversation: one, since, lines: [`online:${moved.body.to}`] });
  });

  await scenario("a clear, a stop, then Resume on that job, then an @ to the old key", "empty-resume", async (one) => {
    const moved = await clear(one.first);
    await sleep(QUIET_MS);
    await stoppedClean("a cleared job", moved.body.to);
    const since = await lastLine();
    const resume = await api<{ presence?: string }>(`/api/sessions/${moved.body.to}/resume`, { method: "POST" });
    check("Resume brings it back", resume.body?.presence === "online", `${resume.status} ${JSON.stringify(resume.body)}`);
    await sleep(QUIET_MS);
    await expectOne("a cleared job resumed", { conversation: one, since, lines: [`online:${moved.body.to}`] });
    const word = "sloe";
    const reach = await say(`@${one.first} ${word} Reply with the single word ok.`);
    check("the @ to the old key reaches it", reach?.notified.includes(moved.body.to) === true && !reach.missed.length, JSON.stringify(reach));
    check("and lands there", await until(async () => landedOn(word).includes(moved.body.to), 15_000), landedOn(word).join(", "));
  });

  await scenario("a clear, a stop, then an @ to a key no job holds and with no turn in it", "no-job", async (one) => {
    const moved = await clear(one.first);
    await sleep(QUIET_MS);
    await stop(moved.body.to);
    check("it is offline", await until(async () => !running().length, 20_000), JSON.stringify(running()));
    await removeJob(one.first);
    const since = await lastLine();
    const reach = await say(`@${moved.body.to} Reply with the single word ok.`);
    check("the post reports the miss", reach?.missed.includes(moved.body.to) === true && !reach.notified.length, JSON.stringify(reach));
    const resume = await api<{ message?: string }>(`/api/sessions/${moved.body.to}/resume`, { method: "POST" });
    check("a resume refuses it and says why", resume.status === 409 && !!resume.body?.message?.includes("no job holds it"), `${resume.status} ${resume.body?.message ?? ""}`);
    await sleep(QUIET_MS);
    check("nothing woke", !running().length, JSON.stringify(running()));
    check("no command ran to start it", !log().includes("could not resume"), log().split("\n").find((line) => line.includes("could not resume")) ?? "");
    const said = linesAfter((await channel()).lines, since);
    check("no line about it", !said.length, said.join(" "));
  });

  await scenario("a stop, then an @ to a key no job holds with a turn in it", "no-job-turn", async (one) => {
    await stop(one.first);
    check("it is offline", await until(async () => !running().length, 20_000), JSON.stringify(running()));
    await removeJob(one.first);
    const since = await lastLine();
    const word = "bullace";
    const reach = await say(`@${one.first} ${word} Reply with the single word ok.`);
    check("the @ wakes it through --resume", reach?.notified.includes(one.first) === true && !reach.missed.length, JSON.stringify(reach));
    check("and lands there", await until(async () => landedOn(word).includes(one.first), 30_000), landedOn(word).join(", "));
    await expectOne("resumed with no job", { conversation: one, since, lines: [`online:${one.first}`] });
  });

  await scenario("a clear, then undo", "undo", async (one) => {
    const since = await lastLine();
    const moved = await clear(one.first);
    await sleep(QUIET_MS);
    const back = await api<Moved>(`/api/sessions/${moved.body.to}/unclear`, { method: "POST", body: JSON.stringify({ back: one.first }) });
    check("the undo moves back", back.body.to === one.first, JSON.stringify(back.body));
    await sleep(QUIET_MS);
    const live = await expectOne("undone", { conversation: one, since, lines: [] });
    check("the first key holds it again", live === one.first, live);
  });

  await scenario("a move: /branch from the sidecar, then a command and an @", "branch", async (one) => {
    const since = await lastLine();
    await command(one.first, "branch");
    await branched("branched", one, since);
    const before = await lastLine();
    const was = latest(one.first);
    await command(was, "branch");
    await until(async () => running()[0]?.key !== was, 20_000);
    await sleep(QUIET_MS);
    await expectOne("branched again", { conversation: one, since: before, lines: [`branch:${latest(one.first)}`] });
  });

  await scenario("a move: /branch typed in the terminal", "typed-branch", async (one) => {
    const since = await lastLine();
    const dock = await dockOn(one.first, "/branch");
    check("the dock types it", dock.ok, String(dock.status));
    await until(async () => running()[0]?.key !== one.first, 20_000);
    await branched("typed branch", one, since);
    await closeTabs();
  });

  await scenario("a stop with a dock tab attached", "dock-tab", async (one) => {
    const dock = await dockOn(one.first);
    check("the dock attaches it", dock.ok && (await until(async () => (await tabsOn(one.first)) === 1)), String(dock.status));
    await sleep(QUIET_MS);
    await stoppedClean("dock tab", one.first);
    await sleep(CACHE_MS);
    check("dock tab: nothing brings it back", !running().length, JSON.stringify(running()));
    check("dock tab: the tab lets go", !(await tabsOn(one.first)), String(await tabsOn(one.first)));
    const asleep = await lastLine();
    const back = await say(`@${one.first} Reply with the single word ok.`);
    check("dock tab: an @ wakes it on its key", back?.notified.includes(one.first) === true && !back.missed.length, JSON.stringify(back));
    await expectOne("dock tab, woken", { conversation: one, since: asleep, lines: [`online:${one.first}`] });
    await closeTabs();
  });

  await scenario("a stop with the dock following in a page", "dock-page", async (one) => {
    await page.openDocked(server.url, `/c/${one.first}`);
    check("the page's dock attaches it", await until(async () => (await tabsOn(one.first)) === 1, FRESH_ATTACH_MS));
    await sleep(QUIET_MS);
    await stoppedClean("dock page", one.first);
    await sleep(CACHE_MS);
    check("dock page: nothing brings it back", !running().length, JSON.stringify(running()));
    const asleep = await lastLine();
    await page.run(`localStorage.setItem('sc:dock-open', 'false')`);
    await page.send("Page.navigate", { url: "about:blank" });
    await closeTabs();
    const back = await say(`@${one.first} Reply with the single word ok.`);
    check("dock page: an @ wakes it on its key", back?.notified.includes(one.first) === true && !back.missed.length, JSON.stringify(back));
    await expectOne("dock page, woken", { conversation: one, since: asleep, lines: [`online:${one.first}`] });
  });

  await scenario("a stop and a wake: a stop on a key a move left", "old-stop", async (one) => {
    await command(one.first, "branch");
    check("old key stop: the move lands", await until(async () => hopsFrom(one.first).length === 2, 30_000), hopsFrom(one.first).join(" > "));
    const live = latest(one.first);
    await sleep(QUIET_MS);
    const since = await lastLine();
    const answer = await stop(one.first);
    check("old key stop: it answers for the key it moved to", answer.ok && answer.body.key === live, JSON.stringify(answer.body));
    check("old key stop: the process ends", await until(async () => !running().length, 30_000), JSON.stringify(running()));
    await sleep(QUIET_MS);
    const said = linesAfter((await channel()).lines, since).join(" ");
    check(`old key stop: the channel says only offline:${live}`, said === `offline:${live}`, said);
  });

  await scenario("a stop and a wake: a stop slower than the limit", "slow-stop", async (one) => {
    const since = await lastLine();
    const slow = join(server.home, "slow-stop");
    writeFileSync(slow, "");
    const answer = await stop(one.first);
    rmSync(slow);
    check("slow stop: it says still stopping, with no refusal", answer.ok && answer.body.stopping === true, JSON.stringify(answer.body));
    check("slow stop: the process has not ended yet", running().length === 1, JSON.stringify(running()));
    check("slow stop: the process ends", await until(async () => !running().length, 30_000), JSON.stringify(running()));
    const isWritten = (lines: Line[]): boolean => linesAfter(lines, since).join(" ") === `offline:${one.first}`;
    check("slow stop: the channel writes its offline line", await until(async () => isWritten((await channel()).lines), 30_000));
    await sleep(QUIET_MS);
    check("slow stop: and only that line", isWritten((await channel()).lines), linesAfter((await channel()).lines, since).join(" "));
  });

  await scenario("a stop and a wake: an @ wakes a process whose mod is slower than the old limit", "slow-mod", async (one) => {
    await asleepNow(one.first);
    const word = "hazel";
    const posting = say(`@${one.first} ${word} Reply with the single word ok.`);
    const thawed = await frozenAtInbox(one.first, FROZEN_MS);
    const reach = await posting;
    await thawed;
    check("slow mod: the post reaches it", reach?.notified.includes(one.first) === true, JSON.stringify(reach));
    check("slow mod: it lands as a sidecar message", await until(async () => landedOn(word).includes(one.first), 30_000), landedOn(word).join(", "));
    await sleep(QUIET_MS);
    check("slow mod: no raw frame reached Claude", !isFramed(transcriptOf(one.first)));
  });

  await scenario("a stop and a wake: a second post during a wake", "second-post", async (one) => {
    await asleepNow(one.first);
    const [first, second] = ["rowan", "linden"];
    const waking = say(`@${one.first} ${first} Reply with the single word ok.`);
    const thawed = await frozenAtInbox(one.first, FROZEN_MS);
    const posting = say(`@${one.first} ${second} Reply with the single word ok.`);
    const [woke, followed] = await Promise.all([waking, posting]);
    await thawed;
    check("second post: both reach it", woke?.notified.includes(one.first) === true && followed?.notified.includes(one.first) === true, JSON.stringify([woke, followed]));
    check("second post: both land as sidecar messages", await until(async () => landedOn(first).length > 0 && landedOn(second).length > 0, 30_000), `${landedOn(first).length} and ${landedOn(second).length}`);
    await sleep(QUIET_MS);
    check("second post: no raw frame reached Claude", !isFramed(transcriptOf(one.first)));
  });

  await scenario("a stop and a wake: a mod that does not report in time is a miss", "no-mod", async (one) => {
    await asleepNow(one.first);
    const posting = say(`@${one.first} Reply with the single word ok.`);
    const thawed = await frozenAtInbox(one.first, MOD_LIMIT_MS + FROZEN_MS);
    const reach = await posting;
    check("no mod: the post reports a miss", reach?.missed.includes(one.first) === true && !reach.notified.length, JSON.stringify(reach));
    await thawed;
    await sleep(QUIET_MS);
    check("no mod: no raw frame reached Claude", !isFramed(transcriptOf(one.first)));
    const word = "tamarack";
    const after = await say(`@${one.first} ${word} Reply with the single word ok.`);
    check("no mod: a later post reaches it", after?.notified.includes(one.first) === true, JSON.stringify(after));
    check("no mod: and lands", await until(async () => landedOn(word).includes(one.first), 30_000), landedOn(word).join(", "));
  });

  await scenario("a stop and a wake: a process that starts while the server is down", "started-down", async (one) => {
    await asleepNow(one.first);
    await server.down();
    const key = await begin(`[Cela] IC ${SLUG} started-down-second`);
    check("started down: it answers with no server", await until(async () => transcriptOf(key).includes('"type":"assistant"'), 60_000));
    await server.up();
    check("started down: it joins", await until(async () => (await channel()).members.some((row) => row.key === key), 30_000));
    check("started down: its report comes once the server is back", await until(async () => existsSync(join(sidecar, "commands", `${key}.json`)), 40_000));
    const word = "juniper";
    const reach = await say(`@${key} ${word} Reply with the single word ok.`);
    check("started down: a post reaches it", reach?.notified.includes(key) === true, JSON.stringify(reach));
    check("started down: and lands", await until(async () => landedOn(word).includes(key), 30_000), landedOn(word).join(", "));
  });

  await scenario("a move during a restart: /branch", "restart-branch", async (one) => {
    const since = await lastLine();
    await duringRestart(one.first, () => command(one.first, "branch"));
    await branched("restart branch", one, since);
  });

  await scenario("a move during a restart: a plain /branch", "restart-plain", async (one) => {
    await stop(one.first);
    await until(async () => !running().length, 20_000);
    const plain = await launch(`lifecycle restart ${one.first}`);
    await duringRestart(plain, () => command(plain, "branch"));
    const live = latest(plain);
    check("restart plain: a plain /branch is followed", live !== plain && running()[0]?.key === live, `${hopsFrom(plain).join(" > ")}, ${JSON.stringify(running())}`);
    check("restart plain: a command on the old key reaches it", (await command(plain, "cost")).body?.session === live);
  });

  await scenario("a move during a restart: /clear", "restart-clear", async (one) => {
    const since = await lastLine();
    await duringRestart(one.first, () => command(one.first, "clear"));
    const live = latest(one.first);
    check("restart clear: the server followed it", live !== one.first && hopsFrom(one.first).length === 2, hopsFrom(one.first).join(" > "));
    await expectOne("restart clear", { conversation: one, since, lines: [`clear:${live}`] });
    check("restart clear: a command on the old key reaches it", (await command(one.first, "cost")).body?.session === live);
    check("restart clear: no note, since its report could not land", !transcriptOf(live).includes("cleared this conversation's context"));
    const back = await api<Moved>(`/api/sessions/${live}/unclear`, { method: "POST", body: JSON.stringify({ back: one.first }) });
    check("restart clear: the undo moves back", back.body.to === one.first, JSON.stringify(back.body));
    await sleep(QUIET_MS);
    check("restart clear: the first key holds it again", (await expectOne("restart clear undone", { conversation: one, since, lines: [] })) === one.first);
  });

  await scenario("a move during a restart: /resume onto a key with its own identity", "restart-resume", async (one) => {
    const other = await start("restart-onto");
    await stop(other.first);
    check("the other one is offline", await until(async () => running().length === 1, 20_000), JSON.stringify(running()));
    await until(async () => (await channel()).members.find((row) => row.key === other.first)?.presence === "offline", 30_000);
    const since = await lastLine();
    await duringRestart(one.first, () => command(one.first, "resume", idOf(other.first)));
    await stayedApart(one, other, since);
    const word = "alder";
    const reach = await say(`@${other.first} ${word} Reply with the single word ok.`);
    check("an @ to that key reaches it", reach?.notified.includes(other.first) === true && !reach.asleep.length, JSON.stringify(reach));
    check("and lands there", await until(async () => landedOn(word).includes(other.first), 15_000), landedOn(word).join(", "));
  });

  await scenario("a move: /resume onto a key with its own identity", "resume-from", async (one) => {
    const other = await start("resume-onto");
    await stop(other.first);
    check("the other one is offline", await until(async () => running().length === 1, 20_000), JSON.stringify(running()));
    await until(async () => (await channel()).members.find((row) => row.key === other.first)?.presence === "offline", 30_000);
    const since = await lastLine();
    await command(one.first, "resume", idOf(other.first));
    await until(async () => running()[0]?.key === other.first, 20_000);
    await sleep(QUIET_MS);
    await stayedApart(one, other, since);
    const word = "rowan";
    const reach = await say(`@${other.first} ${word} Reply with the single word ok.`);
    check("an @ to that key reaches it", reach?.notified.includes(other.first) === true && !reach.asleep.length, JSON.stringify(reach));
    check("and lands there", await until(async () => landedOn(word).includes(other.first), 15_000), landedOn(word).join(", "));
    const old = await say(`@${one.first} Reply with the single word ok.`);
    check("an @ to the old key reports the miss, since its job runs that key now", old?.missed.includes(one.first) === true, JSON.stringify(old));
    await sleep(QUIET_MS);
    check("and no fork started", running().length === 1, JSON.stringify(running()));
    await stop(other.first);
    check("a stop on that key stops the process", await until(async () => !running().length, 20_000), JSON.stringify(running()));
  });

  await scenario("a move: /resume onto a conversation with no identity, and onto an id that does not exist", "resume-plain", async (one) => {
    const plain = await launch(`lifecycle plain ${one.first}`);
    await run(server.claude, ["stop", plain], { cwd: server.cwd, env });
    check("the plain one is offline", await until(async () => running().length === 1, 20_000), JSON.stringify(running()));
    const since = await lastLine();
    await command(one.first, "resume", "00000000-1111-4222-8333-444444444444");
    await sleep(QUIET_MS);
    check("an id that does not exist moves nothing", !hopsFrom(one.first)[1] && running()[0]?.key === one.first, JSON.stringify(running()));
    await command(one.first, "resume", idOf(plain));
    await until(async () => running()[0]?.key === plain, 20_000);
    await sleep(QUIET_MS);
    check("the agent moved there", latest(one.first) === plain, hopsFrom(one.first).join(" > "));
    await expectOne("onto a plain conversation", { conversation: one, since, lines: [`move:${plain}`] });
    const word = "tansy";
    const reach = await say(`@${one.first} ${word} Reply with the single word ok.`);
    check("an @ to the old key reaches it", reach?.notified.includes(plain) === true && !reach.asleep.length, JSON.stringify(reach));
    check("and lands there", await until(async () => landedOn(word).includes(plain), 15_000), landedOn(word).join(", "));
  });

  await scenario("a move: plain conversations stay two rows, and a plain /branch is followed", "plain-mover", async (one) => {
    await stop(one.first);
    await until(async () => !running().length, 20_000);
    const titles = [`lifecycle mover ${one.first}`, `lifecycle target ${one.first}`] as const;
    const mover = await launch(titles[0]);
    const target = await launch(titles[1]);
    await run(server.claude, ["stop", target], { cwd: server.cwd, env });
    await until(async () => running().length === 1, 20_000);
    await sleep(QUIET_MS);
    await command(mover, "resume", idOf(target));
    await until(async () => running()[0]?.key === target, 20_000);
    await sleep(QUIET_MS);
    const rows = await sessions();
    check("nothing merged", !hopsFrom(mover)[1], hopsFrom(mover).join(" > "));
    check("both rows stay", rows.some((row) => row.key === mover) && rows.some((row) => row.key === target), rows.map((row) => row.key).join(", "));
    check("the target has its own title", rows.find((row) => row.key === target)?.name === titles[1], rows.find((row) => row.key === target)?.name);
    await command(target, "branch");
    await until(async () => running()[0]?.key !== target, 20_000);
    await sleep(QUIET_MS);
    const live = latest(target);
    check("a plain /branch is followed", live !== target && running()[0]?.key === live, `${hopsFrom(target).join(" > ")}, ${JSON.stringify(running())}`);
    check("a command on the old key reaches it", (await command(target, "cost")).body?.session === live);
  });

  const cliContext = { server, page, slug: SLUG, quietMs: QUIET_MS, scenario, api, clear, stop, running, latest, hopsFrom, idOf, launch, begin, transcriptOf, lastLine, expectOne };
  const rig = LifecycleCli.rigOf(cliContext);
  await LifecycleCli.run(cliContext, rig);
  await LifecycleLane.run(cliContext, rig);

  await scenario("the rule: a role session gets one copy at its start, after a clear, a compact and a wake", "rule", async (one) => {
    check("a plain session has it in its messages", transcriptOf(one.first).includes(RULE_OPENS));
    await stop(one.first);
    await until(async () => !running().length, 20_000);
    mkdirSync(join(server.config, "agents"), { recursive: true });
    writeFileSync(join(server.config, "agents", "lifecycle-role.md"), `---\nname: lifecycle-role\ndescription: a role\n---\n${ROLE}\n`);
    const nudge = async (key: string): Promise<void> => {
      await api(`/api/sessions/${key}/message`, { method: "POST", body: JSON.stringify({ text: `Reply with ok ${Date.now()}.` }) });
    };

    model.callNext({ name: "Bash", input: { command: "command -v sidecar", description: "find the CLI" } });
    let since = model.requests().length;
    let key = "";
    const started = await oneCopy("at the start", since, async () => {
      key = await launch("[Cela] DL lifecycle role", ["--agent", "lifecycle-role", "--allowedTools", "Bash(command -v sidecar)"]);
    });
    const [, found = ""] = /"tool_result".{0,200}?"content":"?(.{0,300})/.exec(started) ?? [];
    check("the bare sidecar resolves to this plugin inside a --bg --agent session", found.startsWith(join(server.root, "bin", "sidecar")), found);

    since = model.requests().length;
    const moved = await clear(key);
    key = moved.body.to;
    await oneCopy("after a real /clear", since, () => nudge(key));

    since = model.requests().length;
    await command(key, "compact");
    check("the compact ran", await until(async () => transcriptOf(key).includes('"isCompactSummary":true'), 30_000));
    await sleep(QUIET_MS);
    since = model.requests().length;
    await oneCopy("after a real /compact", since, () => nudge(key));

    await stop(key);
    await until(async () => !running().length, 20_000);
    since = model.requests().length;
    await oneCopy("after a wake", since, () => nudge(key));

    await stop(key);
    await until(async () => !running().length, 20_000);
    const file = join(server.config, "projects", readdirSync(join(server.config, "projects")).find((one) => existsSync(join(server.config, "projects", one, `${idOf(key)}.jsonl`))) ?? "", `${idOf(key)}.jsonl`);
    writeFileSync(file, readFileSync(file, "utf8").split("\n").filter((row) => !row.includes(RULE_OPENS)).join("\n"));
    since = model.requests().length;
    await oneCopy("a conversation from before the hook, at its next wake", since, () => nudge(key));
  });

  const framed = transcripts().filter(({ text }) => isFramed(text));
  check("no message reached Claude before the mod could read it", !framed.length, framed.map(({ name }) => name.slice(0, 8)).join(", "));
  const lost = log().split("\n").filter((line) => line.includes("kept its old key"));
  check("no report found its process gone", !lost.length, lost.join("; "));
} finally {
  clearInterval(clockWatch);
  await closeAll();
}
if (slept) provesNothing();
Report.finish();
