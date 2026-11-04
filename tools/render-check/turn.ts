import { execFileSync } from "node:child_process";
import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { createServer, type ServerResponse } from "node:http";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { BgSession } from "./bg-session.ts";
import { Cdp } from "./cdp.ts";
import { launchChrome } from "./chrome.ts";
import { IsolatedServer } from "./isolated-server.ts";
import { openPage, Report, until } from "./live-page.ts";

const { check } = Report;

type Step =
  | { kind: "tool"; name: string; input: object; output: number }
  | { kind: "text"; pieces: number; output: number; gapMs?: number };

interface Asked {
  model?: string;
  stream?: boolean;
  tools?: unknown[];
  messages?: unknown[];
}

const PIECE = "word ".repeat(40);
const queue: Step[] = [];

const sse = async (res: ServerResponse, events: [string, object][], gapMs = 0): Promise<void> => {
  res.writeHead(200, { "content-type": "text/event-stream" });
  for (const [type, body] of events) {
    if (res.destroyed) return;
    res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...body })}\n\n`);
    if (gapMs && type === "content_block_delta") await sleep(gapMs);
  }
  res.end();
};

let sent = 0;
const opening = (model: string): object => {
  sent += 1;
  return {
    message: {
      id: `msg_turn_${sent}`,
      type: "message",
      role: "assistant",
      model,
      content: [],
      stop_reason: null,
      stop_sequence: null,
      usage: { input_tokens: 100, output_tokens: 3, cache_read_input_tokens: 500, cache_creation_input_tokens: 50 },
    },
  };
};

const texted = (res: ServerResponse, model: string, { pieces, output, gapMs = 0 }: Extract<Step, { kind: "text" }>) =>
  sse(
    res,
    [
      ["message_start", opening(model)],
      ["content_block_start", { index: 0, content_block: { type: "text", text: "" } }],
      ...Array.from({ length: pieces }, (): [string, object] => [
        "content_block_delta",
        { index: 0, delta: { type: "text_delta", text: PIECE } },
      ]),
      ["content_block_stop", { index: 0 }],
      ["message_delta", { delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: output } }],
      ["message_stop", {}],
    ],
    gapMs,
  );

const called = (res: ServerResponse, model: string, { name, input, output }: Extract<Step, { kind: "tool" }>) =>
  sse(res, [
    ["message_start", opening(model)],
    ["content_block_start", { index: 0, content_block: { type: "tool_use", id: `toolu_${sent}`, name, input: {} } }],
    ["content_block_delta", { index: 0, delta: { type: "input_json_delta", partial_json: JSON.stringify(input) } }],
    ["content_block_stop", { index: 0 }],
    ["message_delta", { delta: { stop_reason: "tool_use", stop_sequence: null }, usage: { output_tokens: output } }],
    ["message_stop", {}],
  ]);

const model = createServer((req, res) => {
  const chunks: Buffer[] = [];
  req.on("data", (one: Buffer) => chunks.push(one));
  req.on("end", () => {
    const path = req.url ?? "";
    const json = (status: number, body: object): void => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(body));
    };
    if (path.includes("count_tokens")) return json(200, { input_tokens: 1 });
    if (!path.startsWith("/v1/messages")) return json(404, {});
    const body = JSON.parse(Buffer.concat(chunks).toString() || "{}") as Asked;
    const name = body.model ?? "claude-opus-4-6";
    if (!body.stream || !body.tools?.length)
      return json(200, {
        id: "msg_side",
        type: "message",
        role: "assistant",
        model: name,
        content: [{ type: "text", text: "ok" }],
        stop_reason: "end_turn",
        stop_sequence: null,
        usage: { input_tokens: 1, output_tokens: 1 },
      });
    const first = JSON.stringify(body.messages?.at(0) ?? "");
    if (first.includes("SLOWAGENT")) return void texted(res, name, { kind: "text", pieces: 300, output: 900, gapMs: 200 });
    if (first.includes("AGENTWORK")) return void texted(res, name, { kind: "text", pieces: 6, output: 300, gapMs: 200 });
    const next = queue.shift() ?? { kind: "text", pieces: 1, output: 7 };
    return void (next.kind === "tool" ? called(res, name, next) : texted(res, name, next));
  });
});
await new Promise<void>((done) => model.listen(0, "localhost", done));

const real = await IsolatedServer.start({
  modelUrl: `http://localhost:${(model.address() as { port: number }).port}`,
});
const chrome = await launchChrome(1280, 1000, 20_000);
const cdp = await Cdp.connect(chrome.wsUrl, 10_000);

const settingsFile = join(real.config, "settings.json");
const settings = JSON.parse(readFileSync(settingsFile, "utf8")) as { permissions?: { allow?: string[] } };
settings.permissions = { ...settings.permissions, allow: ["Bash", "Agent", "TaskCreate", "TaskUpdate"] };
writeFileSync(settingsFile, JSON.stringify(settings));

const git = (...args: string[]): void => void execFileSync("git", args, { cwd: real.cwd, stdio: "ignore" });
git("init", "-q", "-b", "turn-branch");
git("-c", "user.name=check", "-c", "user.email=check@example.com", "commit", "-q", "--allow-empty", "-m", "start");

const REQUEST = "https://github.com/acme/widgets/pull/12";
const gh = join(real.home, "bin", "gh");
writeFileSync(gh, `#!/bin/sh\necho ${REQUEST}\n`);
chmodSync(gh, 0o755);

const tool = (name: string, input: object, output = 5): Step => ({ kind: "tool", name, input, output });

try {
  const one = await BgSession.start(real, "[Cela] IC turn");
  const own = await openPage(cdp);
  await own.openDocked(real.url, `/c/${one.key}`);
  await until(() => own.run<boolean>(`document.readyState === "complete"`));
  const base = `${real.loopback}/api/sessions/${one.key}`;

  const worked = (): Promise<string[]> =>
    own.run<string[]>(`[...document.querySelectorAll('[data-region="turn-worked"] .line')].map((one) => one.textContent)`);
  const workedTip = (): Promise<string> =>
    own.run<string>(`[...document.querySelectorAll('[data-region="turn-worked"] .tip')].at(-1)?.textContent ?? ""`);
  const marks = (): Promise<string[]> =>
    own.run<string[]>(`[...document.querySelectorAll('[data-region="turn-bar"] .mark')].map((one) => one.textContent.trim())`);
  const board = (): Promise<{ head: string; meta: string; items: string[]; more: string; isDoing: boolean } | undefined> =>
    own.run(`(() => {
      const root = document.querySelector('[data-region="turn-board"]');
      if (!root) return undefined;
      return {
        head: root.querySelector('.head').textContent,
        meta: root.querySelector('.meta')?.textContent ?? '',
        items: [...root.querySelectorAll('.subject')].map((one) => one.textContent),
        more: root.querySelector('.more')?.textContent.trim() ?? '',
        isDoing: !!root.querySelector('.line .doing'),
      };
    })()`);
  const press = (selector: string): Promise<unknown> => own.run(`document.querySelector(${JSON.stringify(selector)})?.click()`);
  const isIdle = async (): Promise<boolean> => (await one.status()) === "idle";
  const newWorked = async (count: number): Promise<boolean> => until(async () => (await worked()).length >= count, 30_000);
  const reload = async (): Promise<void> => {
    await own.run(`location.reload()`);
    await sleep(800);
    await until(() => own.run<boolean>(`document.readyState === "complete"`));
    await until(async () => (await worked()).length > 0, 15_000);
  };

  console.log("--- a turn with no board");
  check("the first reply has its line", await newWorked(1), JSON.stringify(await worked()));
  queue.push({ kind: "text", pieces: 20, output: 480, gapMs: 200 });
  await one.say("a plain turn");
  check(
    "the working line says its time",
    await until(async () => /^\d+ s/.test(await own.run<string>(`document.querySelector('.busy-meta')?.textContent ?? ''`)), 10_000),
    await own.run<string>(`document.querySelector('.busy-meta')?.textContent ?? ''`),
  );
  check(
    "and the estimate as the step runs",
    await until(async () => /↓ (<1k|\d+k)$/.test(await own.run<string>(`document.querySelector('.busy-meta')?.textContent ?? ''`)), 10_000),
    await own.run<string>(`document.querySelector('.busy-meta')?.textContent ?? ''`),
  );
  check("the bar has no count with no board", !(await marks()).some((one) => /^\d+\/\d+$/.test(one)), JSON.stringify(await marks()));
  check("a turn ended is told under the reply", await newWorked(2));
  const plain = (await worked()).at(-1) ?? "";
  check("with the exact output tokens", /^Worked \d+ s · ↓ 480$/.test(plain), plain);
  const plainTip = await workedTip();
  check("the tooltip has new input and cache reads", plainTip.startsWith("New input 150 · Cache reads 500"), plainTip);
  check("and no split with no agents", !plainTip.includes("This conversation"), plainTip);
  check(
    "my message says when I sent it",
    /^\d\d:\d\d$/.test(await own.run<string>(`[...document.querySelectorAll('.you .typed')].at(-1)?.textContent.trim() ?? ''`)),
    await own.run<string>(`[...document.querySelectorAll('.you .typed')].at(-1)?.textContent.trim() ?? ''`),
  );
  await reload();
  check("a reload tells the same line", (await worked()).at(-1) === plain, (await worked()).at(-1));

  console.log("--- the board");
  queue.push(
    ...Array.from({ length: 7 }, (_, at) =>
      tool("TaskCreate", { subject: `[AI] Item ${at + 1}`, description: `Item ${at + 1}`, activeForm: `Doing item ${at + 1}` }),
    ),
    tool("TaskUpdate", { taskId: "1", status: "in_progress" }),
    tool("TaskUpdate", { taskId: "2", status: "completed" }),
    { kind: "text", pieces: 60, output: 900, gapMs: 200 },
  );
  await one.say("keep a board");
  check("the board rises above the prompt", await until(async () => (await board())?.head === "Doing item 1", 30_000), JSON.stringify(await board()));
  const running = await board();
  check("its first line is what Claude is on", running?.isDoing === true, running?.head);
  check("with four more open", running?.items.length === 4, JSON.stringify(running?.items));
  check("then what is left and done", running?.more === "+1 pending, 1 completed", running?.more);
  check("the first line says its time and tokens", await until(async () => /\d+ s · ↓ \S+/.test((await board())?.meta ?? ""), 10_000), (await board())?.meta);
  check("the bar has the count", (await marks()).includes("1/7"), JSON.stringify(await marks()));
  check("the working line leaves its time to the board", !(await own.run<boolean>(`!!document.querySelector('.busy-meta')`)));

  await press('[data-region="turn-board"] .more');
  check("every item opens with what is done", (await board())?.items.length === 6, JSON.stringify((await board())?.items));
  check("and it says Show less", (await board())?.more === "Show less");
  check("the done one is last", (await board())?.items.at(-1) === "[AI] Item 2", (await board())?.items.at(-1));
  await press('[data-region="turn-board"] .more');
  check("Show less goes back", (await board())?.items.length === 4);

  await press('[data-region="turn-board"] .line');
  check("the line folds it", await until(async () => !(await board())?.items.length, 2000));
  await own.run(`location.reload()`);
  await sleep(800);
  await until(() => own.run<boolean>(`!!document.querySelector('[data-region="turn-board"]')`), 15_000);
  check("the fold is remembered", !(await board())?.items.length);
  await own.run(`[...document.querySelectorAll('[data-region="turn-bar"] button.mark')].find((one) => /^\\d+\\/\\d+$/.test(one.textContent.trim()))?.click()`);
  check("the count opens it", await until(async () => !!(await board())?.items.length, 2000));

  check("the turn ends", await until(isIdle, 30_000));
  check("the first line says what is open", await until(async () => (await board())?.head === "6 open · 1 done", 10_000), (await board())?.head);
  check("with its mark gone", (await board())?.isDoing === false);
  check("and the first five open", (await board())?.items.length === 5, JSON.stringify((await board())?.items));
  await until(async () => (await worked()).length >= 3, 10_000);
  check("the line under the reply counts the tool steps", /↓ 9\d\d$/.test((await worked()).at(-1) ?? ""), (await worked()).at(-1));

  queue.push(
    ...[1, 3, 4, 5, 6, 7].map((id) => tool("TaskUpdate", { taskId: String(id), status: "completed" })),
    { kind: "text", pieces: 1, output: 9 },
  );
  await one.say("finish the board");
  check("the board goes when all is done", await until(async () => !(await board()), 30_000));
  check("and the count with it", await until(async () => !(await marks()).some((one) => /^\d+\/\d+$/.test(one)), 5000), JSON.stringify(await marks()));

  console.log("--- sub agents");
  await until(isIdle, 30_000);
  const before = (await worked()).length;
  queue.push(
    tool("Agent", { description: "Read the logs", prompt: "AGENTWORK", subagent_type: "general-purpose" }),
    { kind: "text", pieces: 2, output: 200 },
  );
  await one.say("use an agent");
  check("the turn says it has an agent", await newWorked(before + 1), JSON.stringify((await worked()).at(-1)));
  check(
    "the headline sums the agent's tokens when it ends",
    await until(async () => (await worked()).some((one) => /^Worked \d+ s · ↓ 505 with 1 agent$/.test(one)), 20_000),
    JSON.stringify((await worked()).slice(-2)),
  );
  const agentTip = await own.run<string>(
    `[...document.querySelectorAll('[data-region="turn-worked"]')].find((one) => one.textContent.includes('with 1 agent'))?.querySelector('.tip').textContent ?? ""`,
  );
  check("the tooltip splits them", agentTip.startsWith("This conversation ↓ 205 · 1 agent ↓ 300\n"), agentTip);
  check("and its cost is in dollars", /· \$\d+\.\d\d$/.test(agentTip), agentTip);

  console.log("--- in the background");
  queue.push(
    tool("Bash", { command: "sleep 120", description: "Hold a shell", run_in_background: true }),
    tool("Agent", { description: "Keep reading", prompt: "SLOWAGENT", subagent_type: "general-purpose", run_in_background: true }),
    { kind: "text", pieces: 1, output: 11 },
  );
  await one.say("run things in the background");
  check("the bar says what runs", await until(async () => (await marks()).includes("1 agent · 1 shell"), 30_000), JSON.stringify(await marks()));
  const job = (await (await fetch(`${base}/turn`)).json()) as { running: { id: string; kind: string; name: string; tokens?: number; canStop: boolean }[] };
  console.log(`  running ${JSON.stringify(job.running)}`);
  await press('[data-region="turn-bar"] [data-live="true"]');
  const panel = `document.querySelector('[role="dialog"][aria-label="In the background"]')`;
  check("it opens the list", await until(() => own.run<boolean>(`!!${panel}`), 3000));
  const rows = (): Promise<string[]> => own.run<string[]>(`[...${panel}.querySelectorAll('.name')].map((one) => one.textContent)`);
  check("with the agent's type and task", (await rows()).includes("general-purpose · Keep reading"), JSON.stringify(await rows()));
  check("and the shell's command", (await rows()).includes("sleep 120"), JSON.stringify(await rows()));
  check("its time and tokens", await until(() => own.run<boolean>(`[...${panel}.querySelectorAll('.row-meta')].some((one) => /↓ \\S+$/.test(one.textContent))`), 15_000));
  check("it says where what ended is", (await own.run<string>(`${panel}.textContent`)).includes("What ended is in /tasks and /workflows."));
  await own.run(`[...document.querySelector('#__nuxt').__vue_app__.config.globalProperties.$pinia._s.values()].find((one) => 'isFolded' in one && 'width' in one).width = 900`);
  check("a narrow window has the count", await until(async () => (await marks()).includes("2 running"), 3000), JSON.stringify(await marks()));
  check("and no branch", !(await marks()).some((one) => one.includes("turn-branch")), JSON.stringify(await marks()));
  await own.run(`[...document.querySelector('#__nuxt').__vue_app__.config.globalProperties.$pinia._s.values()].find((one) => 'isFolded' in one && 'width' in one).width = 1280`);
  await own.run(`[...${panel}.querySelectorAll('.row')].find((one) => one.textContent.includes('sleep 120'))?.querySelector('button').click()`);
  check("Stop stops the shell", await until(async () => (await marks()).includes("1 agent"), 15_000), JSON.stringify(await marks()));
  await own.run(`[...${panel}.querySelectorAll('.row')].find((one) => one.textContent.includes('Keep reading'))?.querySelector('button').click()`);
  check("Stop stops the agent", await until(async () => !(await marks()).some((one) => /agent|shell/.test(one)), 15_000), JSON.stringify(await marks()));

  console.log("--- a stopped turn");
  await sleep(4000);
  await until(isIdle, 30_000);
  await own.run(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);
  queue.push({ kind: "text", pieces: 100, output: 2000, gapMs: 100 });
  await one.say("stop me");
  await until(() => own.run<boolean>(`!!document.querySelector('[aria-label="Stop"]')`), 15_000);
  await sleep(4000);
  const pressedAt = Date.now();
  await press('[aria-label="Stop"]');
  check(
    "it reads Stopped after",
    await until(async () => /^Stopped after/.test((await worked()).at(-1) ?? ""), 20_000),
    JSON.stringify((await worked()).at(-1)),
  );
  const stopped = (await worked()).at(-1) ?? "";
  check("with about how many tokens", /^Stopped after \d+ s · about ↓ (<1k|\d+k)$/.test(stopped), stopped);
  check("and its cost says about", /about \$\d/.test(await workedTip()) || !/\$/.test(await workedTip()), await workedTip());
  const rowsNow = (await (await fetch(`${base}/worked`)).json()) as { until: number; isStopped: boolean; ms: number }[];
  console.log(`  the last row is ${(rowsNow.at(-1)?.until ?? 0) - pressedAt} ms after the press`);
  check("the time is within two seconds of the press", Math.abs((rowsNow.at(-1)?.until ?? 0) - pressedAt) < 2000, String((rowsNow.at(-1)?.until ?? 0) - pressedAt));
  await reload();
  check("a reload tells the same stopped line", (await worked()).at(-1) === stopped, (await worked()).at(-1));

  console.log("--- the branch and the request");
  await until(isIdle, 30_000);
  check("the bar has the branch", (await marks()).includes("turn-branch"), JSON.stringify(await marks()));
  queue.push(tool("Bash", { command: "gh pr create --title widgets --body none", description: "Open the request" }), {
    kind: "text",
    pieces: 1,
    output: 9,
  });
  await one.say("open a request");
  check("the request joins the branch", await until(async () => (await marks()).includes("turn-branch · #12"), 30_000), JSON.stringify(await marks()));
  await own.run(`window.opened = []; window.open = (url) => { window.opened.push(url); return null; }`);
  await own.run(`[...document.querySelectorAll('[data-region="turn-bar"] button.mark')].find((one) => one.textContent.includes('#12'))?.click()`);
  check("pressing it opens the request", (await own.run<string[]>(`window.opened`)).includes(REQUEST));

  console.log("--- wrong input");
  const refused = await fetch(`${base}/turn`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ live: "no" }) });
  check("a wrong report is not heard", ((await refused.json()) as { heard: boolean }).heard === false);
  const badKey = await fetch(`${real.loopback}/api/sessions/nope/turn`);
  check("an unknown key reads empty", JSON.stringify(await badKey.json()) === '{"board":[],"running":[]}');
} finally {
  model.closeAllConnections();
  model.close();
  cdp.close();
  chrome.stop();
  await real.close();
}
Report.finish();
