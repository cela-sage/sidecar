import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { BgSession } from "../support/claude/session.ts";
import { Cdp } from "../support/browser/cdp.ts";
import { launchChrome } from "../support/browser/chrome.ts";
import { IsolatedServer } from "../support/server/isolated.ts";
import { openPage, Report, until } from "../support/browser/page.ts";
import { StubModel } from "../support/claude/stub-model.ts";

const { check } = Report;

const SLUG = "conv";
const STILL_MS = 4500;
const SETTLE_MS = 40_000;

type Want = "working" | "compacting" | "idle";

interface Reading {
  doing: boolean;
  compacting: boolean;
  line: string;
  stop: boolean;
  mark: string;
}

const model = await StubModel.start();
const real = await IsolatedServer.start({ modelUrl: model.url, mode: "default" });
const chrome = await launchChrome(1280, 1000, 20_000);
const cdp = await Cdp.connect(chrome.wsUrl, 10_000);

try {
  const settings = join(real.config, "settings.json");
  const held = JSON.parse(readFileSync(settings, "utf8")) as { permissions?: object };
  const armed = join(real.home, "stop-hook-armed");
  const hook = join(real.home, "stop-hook.sh");
  const hookLog = join(real.home, "stop-hook.log");
  writeFileSync(
    hook,
    `#!/bin/sh\necho ran >> "${hookLog}"\nif [ -f "${armed}" ]; then rm -f "${armed}"; sleep 9; printf '{"decision":"block","reason":"Say it once more."}'; fi\nexit 0\n`,
    { mode: 0o755 },
  );
  const writeSettings = (extra: object): void =>
    writeFileSync(
      settings,
      JSON.stringify({
        ...held,
        permissions: { ...held.permissions, allow: ["Bash"] },
        hooks: { Stop: [{ hooks: [{ type: "command", command: hook }] }] },
        ...extra,
      }),
    );
  writeSettings({});
  const artifacts = join(real.home, "artifacts");
  const sidecarHome = join(real.config, "sidecar");
  for (const folder of [artifacts, sidecarHome]) mkdirSync(folder, { recursive: true });
  writeFileSync(
    join(artifacts, `${SLUG}.md`),
    `<!-- artifact\nslug:    ${SLUG}\ntitle:   Conversation\nkind:    permanent\nupdated: 2026-11-04\nproject: cela\nstate:   running\n-->\n# Conversation\n`,
  );
  appendFileSync(join(sidecarHome, "agents.jsonl"), `${JSON.stringify({ key: "aaaa1111", project: "cela", name: "Flo", icon: 1 })}\n`);

  const api = (path: string, body: object = {}): Promise<Response> =>
    fetch(`${real.loopback}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: real.url },
      body: JSON.stringify(body),
    });
  const moves = (): { from: string; to: string }[] => {
    try {
      return readFileSync(join(sidecarHome, "moves.jsonl"), "utf8")
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((one) => JSON.parse(one) as { from: string; to: string });
    } catch {
      return [];
    }
  };
  const latest = (from: string): string => moves().reduce((now, hop) => (hop.from === now ? hop.to : now), from);
  const transcriptOf = (on: string): string => {
    const dir = join(real.config, "projects");
    return readdirSync(dir)
      .flatMap((slug) =>
        readdirSync(join(dir, slug))
          .filter((file) => file.startsWith(on) && file.endsWith(".jsonl"))
          .map((file) => readFileSync(join(dir, slug, file), "utf8")),
      )
      .join("");
  };

  await fetch(`${real.loopback}/api/tasks/${SLUG}/channel`);
  const session = await BgSession.start(real, `[Cela] IC ${SLUG} working`);
  let key = session.key;
  const joined = async (): Promise<boolean> =>
    ((await (await fetch(`${real.loopback}/api/tasks/${SLUG}/channel`)).json()) as { members: { key: string }[] }).members.some(
      (one) => one.key === session.key,
    );
  check("the conversation joined the channel", await until(joined, SETTLE_MS));
  const own = await openPage(cdp);

  const show = async (on: string): Promise<void> => {
    key = on;
    await own.send("Page.navigate", { url: `${real.url}/c/${on}` });
    await until(() => own.run<boolean>(`!!document.querySelector('[data-conversation="${on}"]')`), 30_000);
  };

  const read = async (on: string): Promise<Reading> => {
    const all = (await (await fetch(`${real.loopback}/api/sessions/busy`)).json()) as Record<string, { doing: boolean; compacting?: true }>;
    const page = await own
      .run<Pick<Reading, "line" | "stop" | "mark">>(
        `({
        line: [...document.querySelectorAll(".busy-line")].map((one) => one.textContent.trim()).filter((one) => !one.startsWith("Waking")).join("|"),
        stop: !!document.querySelector('[aria-label="Stop"]'),
        mark: document.querySelector('[data-conversation="${on}"] [data-mark]')?.getAttribute("data-mark") ?? "none",
      })`,
      )
      .catch(() => ({ line: "the page did not answer", stop: false, mark: "none" }));
    return { doing: !!all[on]?.doing, compacting: !!all[on]?.compacting, ...page };
  };

  const isWant = (want: Want, seen: Reading): boolean => {
    if (want === "idle") return !seen.doing && !seen.compacting && !seen.line && !seen.stop && seen.mark !== "working";
    if (want === "compacting")
      return seen.doing && seen.compacting && seen.line === "Compacting" && !seen.stop && seen.mark === "working";
    return seen.doing && !seen.compacting && !!seen.line && seen.line !== "Compacting" && seen.stop && seen.mark === "working";
  };

  const expectState = async (name: string, want: Want): Promise<void> => {
    const on = key;
    const reached = await until(async () => isWant(want, await read(on)), SETTLE_MS);
    check(`${name}: the page and the tree read ${want}`, reached, JSON.stringify(await read(on)));
    if (want !== "idle" || !reached) return;
    await sleep(STILL_MS);
    const still = await read(on);
    check(`${name}: and still ${want} past the quiet rule`, isWant(want, still), JSON.stringify(still));
  };

  const held1 = async (words: string): Promise<() => void> => {
    const release = model.hold();
    await session.say(words);
    check(`${words}: the model holds the request`, await until(async () => model.held() > 0, SETTLE_MS));
    return release;
  };

  await show(key);
  await expectState("a fresh conversation", "idle");

  console.log("--- a prompt");
  let release = await held1("a prompt");
  await expectState("a prompt, while the model works", "working");
  release();
  await expectState("a prompt, after the reply", "idle");

  console.log("--- an interrupted turn");
  release = await held1("a prompt to interrupt");
  await expectState("an interrupted turn, running", "working");
  await own.run(`document.querySelector('[aria-label="Stop"]')?.click()`);
  await expectState("an interrupted turn, after Stop", "idle");
  release();

  console.log("--- a Stop hook's forced turn");
  const hookRuns = (): number => (existsSync(hookLog) ? readFileSync(hookLog, "utf8").split("\n").length - 1 : 0);
  const hookRunsBefore = hookRuns();
  writeFileSync(armed, "");
  await session.say("a prompt the Stop hook sends back");
  await expectState("a turn a Stop hook holds, once the model answered", "working");
  await sleep(STILL_MS);
  const waiting = await read(key);
  check("the hook's wait keeps Working past the quiet rule", isWant("working", waiting), JSON.stringify(waiting));
  check("and the hook sent the model back", await until(async () => hookRuns() >= hookRunsBefore + 2, SETTLE_MS), `${hookRuns() - hookRunsBefore} runs`);
  await expectState("the forced turn, after its reply", "idle");

  console.log("--- a Run row");
  const press = (command: string): Promise<Response> => api(`/api/sessions/${key}/shell`, { command, cols: 80 });
  release = model.hold();
  await press("echo ran-one");
  check("a Run row hands the model its output", await until(async () => model.held() > 0, SETTLE_MS));
  await expectState("a Run row, while the model reads it", "working");
  release();
  await expectState("a Run row, after the reply", "idle");

  writeSettings({ respondToBashCommands: false });
  await sleep(1000);
  await press("echo ran-two");
  check("a Run row with no reply lands in the transcript", await until(async () => transcriptOf(key).includes("ran-two"), SETTLE_MS));
  await expectState("a Run row that starts no turn", "idle");

  console.log("--- /compact");
  release = model.hold();
  await api(`/api/sessions/${key}/command`, { name: "compact", args: "" });
  check("the compaction asks the model", await until(async () => model.held() > 0, SETTLE_MS));
  await expectState("a compaction, while it runs", "compacting");
  release();
  await expectState("a compaction, after it ends", "idle");

  console.log("--- /clear");
  const was = key;
  await api(`/api/sessions/${key}/clear`);
  check("the server follows the clear", await until(async () => latest(was) !== was, SETTLE_MS));
  const cleared = latest(was);
  await show(cleared);
  check("the sidecar's note about the clear landed", await until(async () => transcriptOf(cleared).includes("cleared this conversation"), SETTLE_MS));
  await expectState("a /clear", "idle");
  const busyNow = (await (await fetch(`${real.loopback}/api/sessions/busy`)).json()) as Record<string, unknown>;
  check("and the old key holds no turn", !busyNow[was], JSON.stringify(busyNow));

  console.log("--- /fork");
  await api(`/api/sessions/${key}/command`, { name: "branch", args: "" });
  check("the server follows the fork", await until(async () => latest(cleared) !== cleared, SETTLE_MS));
  await show(latest(cleared));
  await expectState("a /fork", "idle");

  console.log("--- a prompt after all of that");
  release = model.hold();
  await api(`/api/sessions/${key}/message`, { text: "after the fork" });
  check("the model holds the request", await until(async () => model.held() > 0, SETTLE_MS));
  await expectState("a prompt after a fork, while the model works", "working");
  release();
  await expectState("a prompt after a fork, after the reply", "idle");
} finally {
  cdp.close();
  chrome.stop();
  await real.close();
  model.close();
}
Report.finish();
