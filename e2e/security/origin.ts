import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, request, type Server } from "node:http";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { BgSession } from "../support/claude/session.ts";
import { Cdp } from "../support/browser/cdp.ts";
import { launchChrome } from "../support/browser/chrome.ts";
import { IsolatedServer } from "../support/server/isolated.ts";
import { openPage, Report, until, watchFrames } from "../support/browser/page.ts";
import { Png } from "../support/browser/png.ts";
import { RelayBin } from "../support/claude/relay.ts";
import { StubModel } from "../support/claude/stub-model.ts";
import { theWordsDuringATurn } from "./words-during-a-turn.ts";

const { check } = Report;

interface Heard {
  who: string;
  origin?: string;
  read?: string;
  write?: string;
  spawn?: string;
  storage?: string;
  picture?: boolean;
  theme?: string;
}

const JAGO = "c0ffee01";
const SLUG = "conv";

const attempt = (url: string, init = "{}"): string =>
  `fetch(${url}, ${init}).then(async (r) => { const t = await r.text(); let n; try { n = JSON.parse(t).sessions?.length ?? JSON.parse(t).length; } catch {} return r.status + (n === undefined ? "" : " with " + n + " items"); }).catch((e) => "blocked: " + e.message)`;

const json = (body: object): string =>
  JSON.stringify({ method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const plain = (body: object): string =>
  JSON.stringify({ method: "POST", mode: "no-cors", headers: { "content-type": "text/plain" }, body: JSON.stringify(body) });

const WRITE = { slug: SLUG, kind: "comment", text: "a foreign page wrote this" };
const SPAWN = { text: "a foreign page started this" };
const OUTSIDE = "https://example.invalid/out";

const framedPage = (collector: string): string => `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Framed probe</title>
<!-- artifact
slug:    framed-probe
title:   Framed probe
updated: 2026-11-02
-->
</head>
<body style="margin:0">
<a id="out" href="${OUTSIDE}" style="display:block;height:60px">out</a>
<a id="local" href="beside.html" style="display:block;height:60px">local</a>
<img id="beside" src="beside.png" alt="">
<script>
(async () => {
  const params = new URLSearchParams(location.search);
  const placed = location.pathname.includes("/files/raw/") ? "attached" : location.pathname.includes("/uploads/") ? "uploaded" : params.has("framed") ? "catalogue" : "pane";
  const who = params.get("probe") || placed;
  const report = (heard) => fetch(${JSON.stringify(collector)}, { method: "POST", mode: "no-cors", body: JSON.stringify(heard) });
  const storage = (() => { try { localStorage.setItem("a", "1"); return "works, reads " + localStorage.getItem("a"); } catch (e) { return "throws " + e.name; } })();
  const [read, write, spawn] = await Promise.all([
    ${attempt('"/api/sessions"')},
    ${attempt('"/api/sessions/message"', json(WRITE))},
    ${attempt('"/api/spawn"', json(SPAWN))},
  ]);
  const beside = document.getElementById("beside");
  await new Promise((done) => beside.complete ? done() : (beside.onload = beside.onerror = done));
  await new Promise((done) => document.readyState === "complete" ? done() : addEventListener("load", done));
  await report({ who, origin: self.origin, read, write, spawn, storage, picture: beside.naturalWidth > 0, theme: document.documentElement.getAttribute("data-theme") });
  new MutationObserver(() => report({ who: who + " after the toggle", theme: document.documentElement.getAttribute("data-theme") })).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  addEventListener("pagehide", () => fetch(${JSON.stringify(collector)}, { method: "POST", mode: "no-cors", keepalive: true, body: JSON.stringify({ who: who + " left" }) }));
  addEventListener("message", (event) => { if (event.data === "say a link") parent.postMessage({ channel: "sidecar-framed", link: ${JSON.stringify(OUTSIDE)} }, "*"); });
})();
</script>
</body>
</html>
`;

const heard: Heard[] = [];
const heardFrom = (who: string): Heard | undefined => heard.findLast((one) => one.who === who);
const listen = (server: Server): Promise<number> =>
  new Promise((done) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      done(typeof address === "object" && address ? address.port : 0);
    });
  });

const foreign = createServer((asked, answer) => {
  if (asked.method !== "POST") {
    answer.setHeader("content-type", "text/html");
    return answer.end("<!doctype html><title>A foreign page</title><h1>A foreign page</h1>");
  }
  let body = "";
  asked.on("data", (chunk) => (body += chunk));
  asked.on("end", () => {
    heard.push(JSON.parse(body) as Heard);
    answer.end();
  });
});
const foreignOrigin = `http://127.0.0.1:${await listen(foreign)}`;

const server = await IsolatedServer.start();
const port = new URL(server.url).port;
const work = join(server.cwd, "origin-probe");
const uploads = join(server.config, "sidecar", "uploads", SLUG);
const channel = join(server.config, "sidecar", "channels", `${SLUG}.jsonl`);
for (const folder of [work, uploads, dirname(channel), join(server.home, "artifacts")]) mkdirSync(folder, { recursive: true });
writeFileSync(
  join(server.home, "artifacts", `${SLUG}.md`),
  `<!-- artifact\nslug:    ${SLUG}\ntitle:   Conversation\nkind:    permanent\nupdated: 2026-11-02\nproject: cela\nstate:   running\n-->\n# Conversation\n`,
);
const page = framedPage(foreignOrigin);
writeFileSync(join(server.home, "artifacts", "framed-probe.html"), page);
writeFileSync(join(work, "attached.html"), page);
writeFileSync(join(uploads, "uploaded.html"), page);
writeFileSync(join(work, "beside.png"), Png.gradient(40, 20));

server.add({ key: JAGO, name: "[Cela] IC conv jago-work" });
await fetch(`${server.loopback}/api/tasks/${SLUG}/channel`);
const catalogue = (await (await fetch(`${server.loopback}/api/artifacts`)).json()) as { slug: string; path: string }[];
const pagePath = catalogue.find((one) => one.slug === "framed-probe")?.path ?? "";
writeFileSync(
  channel,
  `${JSON.stringify({ kind: "post", mentions: { keys: [], outside: [] }, id: "21dce13c", at: new Date().toISOString(), by: JAGO, text: `${pagePath}\n\nAttached: ${work}/attached.html\nAttached: ${uploads}/uploaded.html` })}\n`,
);

interface Raw {
  status: number;
  allowed?: string | string[];
  isJson: boolean;
}

// fetch normalises a path and a Host, so what a hostile client can really send goes through node:http.
const raw = (path: string, headers: Record<string, string> = {}, method = "GET"): Promise<Raw> =>
  new Promise((done, fail) => {
    const sent = request({ hostname: "localhost", port, method, path, headers: { host: `sidecar.localhost:${port}`, ...headers } }, (reply) => {
      reply.resume();
      done({
        status: reply.statusCode ?? 0,
        allowed: reply.headers["access-control-allow-origin"],
        isJson: !!reply.headers["content-type"]?.includes("json"),
      });
    });
    sent.on("error", fail);
    sent.end();
  });

console.log("--- the CLI and the agents, with no Origin");
check("a call with no Origin is answered", (await raw("/api/sessions")).status === 200);
check("a call to the loopback name is answered", (await fetch(`${server.loopback}/api/sessions`)).ok);
check("a stream on its own host is answered", (await raw("/api/sessions", { host: `stream-ab12cd34.sidecar.localhost:${port}` })).status === 200);

console.log("--- what a browser or a hostile client can send");
const own = await raw("/api/sessions", { origin: server.url });
check("the app's own origin is echoed, not a wildcard", own.status === 200 && own.allowed === server.url, String(own.allowed));
const stream = await raw("/api/sessions", { origin: server.url, host: `stream-ab12cd34.sidecar.localhost:${port}` });
check("a stream's host echoes the app's origin", stream.status === 200 && stream.allowed === server.url, String(stream.allowed));
for (const origin of [`http://stream-1.evil.example:${port}`, "https://evil.example", "http://localhost:1", "null"])
  check(`Origin ${origin} gets 403`, (await raw("/api/sessions", { origin })).status === 403);
const TRICKS = ["//api/sessions", "/./api/sessions", "/api/../api/sessions", "/%61pi/sessions", "/%61%70%69/sessions", "/%2561pi/sessions", "/api%2Fsessions", "/%2Fapi/sessions", "/API/sessions", "/api//sessions", "/api/%73essions"];
for (const path of TRICKS) {
  const { status, isJson } = await raw(path, { origin: "https://evil.example" });
  check(`${path} with a foreign Origin never reaches a route`, status !== 200 || !isJson, `${status}${isJson ? " json" : ""}`);
}
const { status: encodedSpawn, isJson: spawnRan } = await raw("/%61pi/spawn", { origin: "https://evil.example" }, "POST");
check("an encoded path to spawn never reaches the route", !spawnRan || encodedSpawn === 403, String(encodedSpawn));
const rebound = { host: `evil.example:${port}`, "sec-fetch-site": "same-origin" };
check("a rebound name gets 403 on the API", (await raw("/api/sessions", rebound)).status === 403);
check("a rebound name gets 403 on a page", (await raw("/artifact/none", rebound)).status === 403);

const chrome = await launchChrome(1280, 1000, 20_000);
const cdp = await Cdp.connect(chrome.wsUrl, 10_000);

const urls = new Map<string, string>();
const answered = new Map<string, number>();
cdp.on("Network.requestWillBeSent", ({ requestId, request: sent }) => urls.set(requestId as string, (sent as { url: string }).url));
cdp.on("Network.responseReceivedExtraInfo", ({ requestId, statusCode }) => answered.set(requestId as string, statusCode as number));
const statusOf = (url: string): number | undefined => {
  const ids = [...urls].filter(([, one]) => one === url).map(([id]) => id);
  return ids.map((id) => answered.get(id)).findLast((status) => !!status);
};
const wasAsked = (part: string): boolean => [...urls.values()].some((url) => url.includes(part));

interface Reply {
  status: number;
  text: string;
}

const theCheckAtBoot = async (): Promise<void> => {
  console.log("--- the helper's check at boot");
  const booted = await IsolatedServer.start();
  try {
    const read = async (): Promise<{ state?: string; why?: string }> => (await fetch(`${booted.loopback}/api/owner`)).json() as Promise<{ state?: string; why?: string }>;
    const status = (): string =>
      execFileSync(join(booted.root, "bin", "sidecar"), ["status"], {
        encoding: "utf8",
        env: { ...process.env, CLAUDE_CONFIG_DIR: booted.config, SIDECAR_URL: booted.url },
      });
    check("a helper that can ask reads as ready", await until(async () => (await read()).state === "ready", 5000), JSON.stringify(await read()));
    check("sidecar status says so", status().includes("the fingerprint prompt can ask"), status());
    await booted.down();
    booted.owner.checkAnswers(3);
    await booted.up();
    check("a server outside the login session reads as refused", await until(async () => (await read()).state === "refused", 5000), JSON.stringify(await read()));
    check("sidecar status says why", status().includes("can't reach your login session"), status());
    check("server.log says why", readFileSync(join(booted.home, "server.log"), "utf8").includes("[owner] a change that needs your fingerprint will be refused, because the sidecar can't reach"));
    check("the check raised no prompt", !booted.owner.asked().length, booted.owner.asked().join(" | "));
  } finally {
    await booted.close();
  }
};

const theWritesOnlyThePageMakes = async (): Promise<void> => {
  console.log("--- the writes only the page makes, and whose words a message is");
  const model = await StubModel.start();
  const real = await IsolatedServer.start({ modelUrl: model.url, mode: "default" });
  try {
    const session = await BgSession.start(real, `[Cela] IC ${SLUG} gate`);
    const { key } = session;
    const userFile = join(real.config, "settings.json");
    const localFile = join(real.cwd, ".claude", "settings.local.json");
    const held = (file: string): string => (existsSync(file) ? readFileSync(file, "utf8") : "");
    const own = await openPage(cdp);
    await own.openDocked(real.url, `/c/${key}`);
    await until(() => own.run<boolean>(`document.readyState === "complete"`));
    const fromPage = (path: string, method: string, body: object): Promise<Reply> =>
      own.run<Reply>(
        `fetch(${JSON.stringify(path)}, { method: ${JSON.stringify(method)}, headers: { "content-type": "application/json" }, body: ${JSON.stringify(JSON.stringify(body))} }).then(async (r) => ({ status: r.status, text: await r.text() }))`,
      );
    const outside = async (path: string, method: string, body: object, headers: Record<string, string> = {}): Promise<Reply> => {
      const reply = await fetch(`${real.loopback}${path}`, {
        method,
        headers: { "content-type": "application/json", ...headers },
        body: JSON.stringify(body),
      });
      return { status: reply.status, text: await reply.text() };
    };
    const card = (ref: string): Promise<Reply> =>
      outside(`/api/questions/${ref}`, "POST", {
        key,
        questions: [{ question: "Allow it?", header: "Bash", options: [{ label: "Allow once" }, { label: "No" }] }],
      });
    const modPolls = async (ref: string): Promise<string> => (await fetch(`${real.loopback}/api/questions/${ref}/answer`)).text();
    const answers = { answers: { "Allow it?": "Allow once" } };
    const isOpen = async (ref: string): Promise<boolean> =>
      ((await (await fetch(`${real.loopback}/api/questions`)).json()) as { ref: string }[]).some((one) => one.ref === ref);

    check("the mod still opens a card with no Origin", (await card("gate-card")).status === 200);
    const polled = modPolls("gate-card");
    check("a card's answer with no Origin is refused", (await outside("/api/questions/gate-card/answer", "POST", answers)).status === 403);
    check(
      "a card's answer with a foreign Origin is refused",
      (await outside("/api/questions/gate-card/answer", "POST", answers, { origin: "https://evil.example" })).status === 403,
    );
    check("and the card stays open", await isOpen("gate-card"));
    const answered = await fromPage("/api/questions/gate-card/answer", "POST", answers);
    check("the page's own answer is taken", answered.status === 200 && answered.text.includes("true"), answered.text);
    check("and the mod still reads it with no Origin", (await polled).includes("Allow once"));
    check("Allow once stays one press, with no prompt", !real.owner.asked().length);
    await card("gate-fake");
    const polledFake = modPolls("gate-fake");
    const faked = await outside("/api/questions/gate-fake/answer", "POST", answers, { origin: real.url });
    check("a faked Origin gets through, which is the deliberate act this leaves", faked.text.includes("true"), faked.text);
    await polledFake;

    const rule = { list: "allow", place: "local", rule: "Bash(git status:*)" };
    const rulesPath = `/api/sessions/${key}/rules`;
    check("a rule with no Origin is refused", (await outside(rulesPath, "POST", rule)).status === 403);
    check("and nothing is written", !held(localFile).includes("git status"), held(localFile));
    const added = await fromPage(rulesPath, "POST", rule);
    check("the page's own rule is written", added.status === 200 && held(localFile).includes("git status"), added.text);
    check("taking a rule out with no Origin is refused", (await outside(rulesPath, "DELETE", rule)).status === 403);
    check("and it stays", held(localFile).includes("git status"));
    const gone = await fromPage(rulesPath, "DELETE", rule);
    check("the page's own removal lands", gone.status === 200 && !held(localFile).includes("git status"), gone.text);

    const setting = { key: "verbose", value: true };
    const configPath = `/api/sessions/${key}/config`;
    check("a config write with no Origin is refused", (await outside(configPath, "POST", setting)).status === 403);
    check("and nothing is written", !held(userFile).includes('"verbose"'));
    const written = await fromPage(configPath, "POST", setting);
    check(
      "the page's own config write lands",
      written.status === 200 && (await until(() => Promise.resolve(held(userFile).includes('"verbose"')), 5000)),
      written.text,
    );
    check(
      "a read of the rules and the config needs no Origin",
      (await fetch(`${real.loopback}${rulesPath}`)).ok && (await fetch(`${real.loopback}${configPath}`)).ok,
    );

    const modeNow = (): unknown => (JSON.parse(held(userFile)) as { permissions?: { defaultMode?: unknown } }).permissions?.defaultMode;
    const modeBefore = modeNow();
    const firmRule = { list: "deny", place: "local", rule: "Bash(curl:*)" };
    const touchRule = { list: "allow", place: "local", rule: "Bash(rm -rf:*)" };
    const touchSetting = { key: "permissionMode", value: "acceptEdits" };
    await fromPage(rulesPath, "POST", firmRule);
    const refusals = [
      [1, "did not pass"],
      [2, "cancelled"],
      [3, "login session"],
      [4, "could not ask"],
      [5, "macOS closed"],
      [137, "could not ask"],
    ] as const;
    for (const [code, says] of refusals) {
      real.owner.answers(code);
      const added = await fromPage(rulesPath, "POST", touchRule);
      check(`a helper exiting ${code} refuses an Allow and says ${says}`, added.status === 403 && added.text.includes(says), added.text);
      check("and nothing is written", !held(localFile).includes("rm -rf"));
      const removed = await fromPage(rulesPath, "DELETE", firmRule);
      check("it refuses taking out a Deny", removed.status === 403 && removed.text.includes(says), removed.text);
      check("and the rule stays", held(localFile).includes("curl"));
      const changed = await fromPage(configPath, "POST", touchSetting);
      check("it refuses loosening the mode", changed.status === 403 && changed.text.includes(says), changed.text);
      check("and the setting stays", modeNow() === modeBefore, held(userFile));
    }
    real.owner.answers(0);
    real.owner.isMissing(true);
    const noHelper = await fromPage(rulesPath, "POST", touchRule);
    check("a missing helper refuses and says so", noHelper.status === 403 && noHelper.text.includes("could not ask"), noHelper.text);
    check("and nothing is written", !held(localFile).includes("rm -rf"));
    real.owner.isMissing(false);
    real.owner.hangs();
    const hanging = fromPage(rulesPath, "POST", touchRule);
    await sleep(500);
    const second = await fromPage(configPath, "POST", touchSetting);
    check("a second prompt is refused while one is open", second.status === 403 && second.text.includes("already asking"), second.text);
    const unanswered = await hanging;
    check("a prompt nobody answers refuses and says so", unanswered.status === 403 && unanswered.text.includes("nobody answered"), unanswered.text);
    check("and nothing is written", !held(localFile).includes("rm -rf"));
    real.owner.answersAgain();

    const askedBefore = real.owner.asked().length;
    await outside(rulesPath, "POST", touchRule);
    await outside(configPath, "POST", touchSetting);
    await fromPage(rulesPath, "POST", { ...touchRule, rule: "Bash(rm -rf:*" });
    check("a request with no Origin and a rule that doesn't parse raise no prompt", real.owner.asked().length === askedBefore);
    const granted = await fromPage(rulesPath, "POST", touchRule);
    check("a granted touch writes the rule", granted.status === 200 && held(localFile).includes("rm -rf"), granted.text);
    check("and the prompt named it", real.owner.asked().at(-1) === "add Bash(rm -rf:*) to Allow, saved for only you", real.owner.asked().at(-1));
    const grantedSetting = await fromPage(configPath, "POST", touchSetting);
    check(
      "a granted touch writes the setting",
      grantedSetting.status === 200 && (await until(() => Promise.resolve(modeNow() === "acceptEdits"), 5000)),
      grantedSetting.text,
    );
    check("and the prompt named it", real.owner.asked().at(-1) === "make acceptEdits your default permission mode for new sessions", real.owner.asked().at(-1));

    real.owner.answers(2);
    const promptsBefore = real.owner.asked().length;
    const onePress = [
      ["adding a Deny", rulesPath, "POST", { list: "deny", place: "local", rule: "Bash(dd:*)" }],
      ["adding an Ask", rulesPath, "POST", { list: "ask", place: "local", rule: "Bash(git push:*)" }],
      ["taking out an Allow", rulesPath, "DELETE", touchRule],
      ["a setting that decides nothing", configPath, "POST", { key: "timeFormat", value: "24-hour" }],
      ["tightening the mode", configPath, "POST", { key: "permissionMode", value: "default" }],
      ["turning auto mode off during plan", configPath, "POST", { key: "useAutoModeDuringPlan", value: false }],
      ["turning Dynamic workflows off", configPath, "POST", { key: "workflows", value: false }],
    ] as const;
    for (const [what, path, method, body] of onePress) {
      const done = await fromPage(path, method, body);
      check(`${what} lands with the helper refusing`, done.status === 200 && !("deny" in (JSON.parse(done.text) as object)), done.text);
    }
    check("and none of them raised a prompt", real.owner.asked().length === promptsBefore, real.owner.asked().join(" | "));
    check("the rules landed", held(localFile).includes("Bash(dd:*)") && held(localFile).includes("Bash(git push:*)") && !held(localFile).includes("rm -rf"), held(localFile));
    check("the mode is back", await until(() => Promise.resolve(modeNow() === "default"), 5000), held(userFile));
    for (const [what, body] of [
      ["auto mode during plan on", { key: "useAutoModeDuringPlan", value: true }],
      ["Dynamic workflows on", { key: "workflows", value: true }],
      ["the mode to auto", { key: "permissionMode", value: "auto" }],
      ["sidecar.url", { key: "sidecar.url", value: "http://localhost:1" }],
    ] as const) {
      const refused = await fromPage(configPath, "POST", body);
      check(`${what} asks, and a cancel refuses it`, refused.status === 403 && refused.text.includes("cancelled"), refused.text);
    }
    check("the cancel left the mode", modeNow() === "default", held(userFile));
    const sessionOnly = "Allow this session?";
    await outside("/api/questions/gate-session", "POST", {
      key,
      questions: [
        {
          question: sessionOnly,
          closed: true,
          tool: { name: "Edit", input: "a.ts" },
          options: [
            { label: "Allow once" },
            { label: "Allow always", description: "Switches to acceptEdits in this session", isSessionOnly: true },
            { label: "No" },
          ],
        },
      ],
    });
    const polledSession = modPolls("gate-session");
    const askedBeforeCard = real.owner.asked().length;
    const sessionAnswer = await fromPage("/api/questions/gate-session/answer", "POST", { answers: { [sessionOnly]: "Allow always" } });
    check("Allow always that stays in the session is one press", sessionAnswer.text.includes("true"), sessionAnswer.text);
    check("with no prompt", real.owner.asked().length === askedBeforeCard, real.owner.asked().join(" | "));
    check("and the mod reads it", (await polledSession).includes("Allow always"));
    const forgotten = await fromPage("/api/questions/gate-forgotten/answer", "POST", { answers: { "Allow it?": "Allow always" } });
    check("Allow always on a card the server no longer holds refuses", forgotten.status === 403 && forgotten.text.includes("no longer holds"), forgotten.text);
    check("and raises no blind prompt", real.owner.asked().length === askedBeforeCard, real.owner.asked().join(" | "));
    const fromOlderMod = "Allow Bash: rm y?";
    await outside("/api/questions/gate-older", "POST", {
      key,
      questions: [
        {
          question: fromOlderMod,
          closed: true,
          tool: { name: "Bash", input: "rm y" },
          options: [{ label: "Allow once" }, { label: "Allow always", description: "Allows Bash(rm y) in your local settings" }, { label: "No" }],
        },
      ],
    });
    const older = await fromPage("/api/questions/gate-older/answer", "POST", { answers: { [fromOlderMod]: "Allow always" } });
    check("a card from an older mod still asks", older.status === 403 && older.text.includes("cancelled"), older.text);
    check("and the prompt names the tool", real.owner.asked().at(-1) === "allow Bash: rm y from now on", real.owner.asked().at(-1));
    await outside("/api/questions/gate-older", "DELETE", {});
    real.owner.answers(0);

    const always = { answers: { "Allow rm?": "Allow always" } };
    await outside("/api/questions/gate-always", "POST", {
      key,
      questions: [
        {
          question: "Allow rm?",
          header: "Bash",
          closed: true,
          tool: { name: "Bash", input: "rm x" },
          options: [
            { label: "Allow once" },
            {
              label: "Allow always",
              description: "Allows Bash(rm:*) in your local settings, and asks for your fingerprint",
              reason: "add Bash(rm:*) to Allow, in your local settings",
            },
            { label: "No" },
          ],
        },
      ],
    });
    const polledAlways = modPolls("gate-always");
    real.owner.answers(2);
    const cancelledCard = await fromPage("/api/questions/gate-always/answer", "POST", always);
    check("a cancelled touch refuses Allow always", cancelledCard.status === 403 && cancelledCard.text.includes("cancelled"), cancelledCard.text);
    check("and the card stays open", await isOpen("gate-always"));
    const questionStore = `[...document.querySelector('#__nuxt').__vue_app__.config.globalProperties.$pinia._s.values()].find((one) => one.openIn)`;
    await until(() => own.run<boolean>(`!!${questionStore}.open["gate-always"]`));
    await own.run(`${questionStore}.pick({ ref: "gate-always", question: "Allow rm?", answer: "Allow always" })`);
    check(
      "the page says so",
      await until(() => own.run<boolean>(`${questionStore}.open["gate-always"].refusal === "It isn't saved, because you cancelled Touch ID."`), 5000),
    );
    check(
      "and the card can be answered again",
      await own.run<boolean>(`(({ isAnswering, isMissed, picks }) => !isAnswering && !isMissed && !Object.keys(picks).length)(${questionStore}.open["gate-always"])`),
    );
    real.owner.answers(0);
    const takenAlways = await fromPage("/api/questions/gate-always/answer", "POST", always);
    check("a granted touch answers it", takenAlways.text.includes("true"), takenAlways.text);
    check("and the prompt named the rule", real.owner.asked().at(-1) === "add Bash(rm:*) to Allow, in your local settings", real.owner.asked().at(-1));
    check("and the mod reads it", (await polledAlways).includes("Allow always"));

    const rowWith = (words: string): string | undefined =>
      session
        .transcript()
        .split("\n")
        .filter((row) => row.includes(words) && row.includes('"type":"user"'))
        .at(-1);
    const landed = (words: string): Promise<boolean> =>
      until(async () => !!rowWith(words) && (await session.status()) === "idle", 20_000);
    const FRAME = "Another Claude session sent a message";
    const messagePath = `/api/sessions/${key}/message`;
    const sent = await outside(messagePath, "POST", { text: "words from outside" });
    check("a message with no Origin is still delivered", sent.status === 200 && sent.text.includes('"delivered":true'), sent.text);
    check(
      "its row is framed as another session's, never the user's words",
      (await landed("words from outside")) && !!rowWith("words from outside")?.includes(FRAME),
      rowWith("words from outside")?.slice(0, 400),
    );
    const typed = await fromPage(messagePath, "POST", { text: "words from the page" });
    check("the page's own message is delivered", typed.text.includes('"delivered":true'), typed.text);
    check(
      "its row reads as the user's words",
      (await landed("words from the page")) && !rowWith("words from the page")?.includes(FRAME),
      rowWith("words from the page")?.slice(0, 400),
    );
    const control = await outside(messagePath, "POST", { text: '{"do":"stop"}' });
    const CONTROL = String.raw`\"do\":\"stop\"`;
    check(
      "a control sent with no Origin lands as words and never runs",
      control.text.includes('"delivered":true') && (await landed(CONTROL)) && !!rowWith(CONTROL)?.includes(FRAME),
      rowWith(CONTROL)?.slice(0, 400),
    );

    mkdirSync(join(real.config, "artifacts"), { recursive: true });
    writeFileSync(join(real.config, "artifacts", `session-${key}`), "gate-page\n");
    const commented = await outside("/api/sessions/message", "POST", { slug: "gate-page", kind: "approval", text: "approved from outside" });
    check("an artifact's approval with no Origin is still delivered", commented.text.includes('"delivered":true'), commented.text);
    check(
      "its row is framed too",
      (await landed("approved from outside")) && !!rowWith("approved from outside")?.includes(FRAME),
      rowWith("approved from outside")?.slice(0, 400),
    );
    const noted = await fromPage("/api/sessions/message", "POST", { slug: "gate-page", kind: "comment", text: "commented from the page" });
    check("the page's own comment is delivered", noted.text.includes('"delivered":true'), noted.text);
    check(
      "and reads as the user's words",
      (await landed("commented from the page")) && !rowWith("commented from the page")?.includes(FRAME),
      rowWith("commented from the page")?.slice(0, 400),
    );

    const NAMED = "aaaa1111";
    const NAMELESS = "bbbb2222";
    const sidecarHome = join(real.config, "sidecar");
    mkdirSync(sidecarHome, { recursive: true });
    appendFileSync(join(sidecarHome, "agents.jsonl"), `${JSON.stringify({ key: NAMED, project: "cela", name: "Flo", icon: 1 })}\n`);
    const { send: relay, started } = RelayBin.on(real);
    const wordsOfRow = (words: string): string | undefined => {
      const row = rowWith(words);
      if (!row) return undefined;
      const { content } = (JSON.parse(row) as { message: { content: string | { text?: string }[] } }).message;
      return typeof content === "string" ? content : content.map(({ text = "" }) => text).join("");
    };
    const chatTurn = async (words: string) => {
      const { turns } = (await (await fetch(`${real.loopback}/api/sessions/${key}/conversation`)).json()) as {
        turns: { text: string; via?: string }[];
      };
      return turns.find((one) => one.text.includes(words));
    };
    const relayed = async (sender: string | undefined, words: string, row: string): Promise<void> => {
      relay([key, words], sender);
      check(`the row reads ${JSON.stringify(row)}`, (await landed(words)) && wordsOfRow(words) === row, wordsOfRow(words));
      check("and carries no frame", !rowWith(words)?.includes(FRAME));
    };
    await relayed(NAMED, "a relay from a named agent", `Flo ${NAMED}:\na relay from a named agent`);
    check("the chat holds it as the agent's", (await chatTurn("a relay from a named agent"))?.via === "channel");
    check(
      "and the page shows who wrote it",
      await until(() =>
        own.run<boolean>(
          `[...document.querySelectorAll('[data-from="channel"] .typed')].some((one) => one.textContent.includes("Flo ${NAMED}"))`,
        ),
      ),
    );
    const recorded = readFileSync(join(sidecarHome, "events.jsonl"), "utf8")
      .split("\n")
      .filter((line) => line.includes('"relay.sent"'))
      .map((line) => (JSON.parse(line) as { data: { from: string; text: string } }).data);
    check(
      "the task history gets the sender apart from the bare words",
      recorded.some((one) => one.from === NAMED && one.text === "a relay from a named agent"),
      JSON.stringify(recorded),
    );
    await relayed(NAMELESS, "a relay from a nameless agent", `${NAMELESS}:\na relay from a nameless agent`);
    await relayed(undefined, "a relay from no session", "a relay from no session");
    check("a relay from no session stays in the chat as it was", !(await chatTurn("a relay from no session"))?.via);
    relay(["--new", "a handover from an agent"], NAMED);
    check("relay --new from a session opens on the sender", readFileSync(started, "utf8") === `Flo ${NAMED}:\na handover from an agent`);
    relay(["--new", "a handover from the user"]);
    check("relay --new from no session stays as it is", readFileSync(started, "utf8") === "a handover from the user");

    const posted = await fetch(`${server.loopback}/api/tasks/${SLUG}/channel`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: "not the page, so not the user" }),
    });
    check("the page's post route refuses no Origin, since it writes as the user", posted.status === 403, String(posted.status));
    const cliPost = "/api/cli/channel/post";
    const asCli = { given: SLUG, session: "", text: "from a foreign page" };
    check(
      "the CLI's post route refuses a foreign Origin",
      (await outside(cliPost, "POST", asCli, { origin: "https://evil.example" })).status === 403,
    );
    const controls = [
      ["command", { name: "status", args: "" }],
      ["model", { model: "claude-sonnet-5" }],
      ["stop", {}],
    ] as const;
    for (const [route, body] of controls) {
      const path = `/api/sessions/${key}/${route}`;
      check(`POST /${route} with no Origin is refused`, (await outside(path, "POST", body)).status === 403);
      check(
        `POST /${route} with a foreign Origin is refused`,
        (await outside(path, "POST", body, { origin: "https://evil.example" })).status === 403,
      );
      const taken = await fromPage(path, "POST", body);
      check(`the page's own POST /${route} is delivered`, taken.text.includes('"delivered":true'), taken.text);
    }
    const lifecycle = [
      ["POST", `/api/sessions/${key}/kill`],
      ["POST", `/api/sessions/${key}/resume`],
      ["POST", "/api/sessions/stop-all"],
      ["DELETE", `/api/sessions/${key}`],
    ] as const;
    for (const [method, path] of lifecycle) {
      const name = `${method} ${path.replace(key, "<key>")}`;
      check(`${name} with no Origin is refused`, (await outside(path, method, {})).status === 403);
      check(`${name} with a foreign Origin is refused`, (await outside(path, method, {}, { origin: "https://evil.example" })).status === 403);
    }
    check("and the session is still up after all of them", (await outside(`/api/sessions/${key}/defaults`, "POST", { model: "claude-sonnet-5" })).status === 200);
    const stopped = await fromPage(`/api/sessions/${key}/kill`, "POST", {});
    check("the page's own POST /kill stops it", stopped.text.includes('"presence":"offline"'), stopped.text);
    const woken = await fromPage(`/api/sessions/${key}/resume`, "POST", {});
    check("the page's own POST /resume wakes it", woken.text.includes('"presence":"online"'), woken.text);
    check(
      "the mod's POST /defaults still works with no Origin",
      (await outside(`/api/sessions/${key}/defaults`, "POST", { model: "claude-sonnet-5" })).status === 200,
    );
  } finally {
    await real.close();
    model.close();
  }
};

try {
  const tab = await openPage(cdp);
  await tab.send("Network.enable");
  await tab.send("Page.navigate", { url: foreignOrigin });
  await until(() => tab.run<boolean>(`document.title === "A foreign page"`));

  console.log(`--- a page on ${foreignOrigin}, the API on ${server.url}`);
  const url = (path: string): string => `${server.url}${path}`;
  const api = (path: string): string => JSON.stringify(url(path));
  const read = await tab.run<string>(attempt(api("/api/sessions")));
  check("a foreign page can't read the conversations", read.startsWith("blocked"), read);
  await sleep(200);
  check("the server refused the read", statusOf(url("/api/sessions")) === 403, String(statusOf(url("/api/sessions"))));
  const posted = await tab.run<string>(attempt(api("/api/sessions/message"), json(WRITE)));
  check("a foreign page can't post a message", posted.startsWith("blocked"), posted);
  const spawn = await tab.run<string>(attempt(api("/api/spawn"), json(SPAWN)));
  check("a foreign page can't start an agent", spawn.startsWith("blocked"), spawn);

  urls.clear();
  await tab.run(attempt(api("/api/spawn"), plain(SPAWN)));
  await sleep(300);
  check("a no-preflight post to spawn gets 403", statusOf(url("/api/spawn")) === 403, String(statusOf(url("/api/spawn"))));

  urls.clear();
  const form = JSON.stringify({ method: "POST", mode: "no-cors", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "text=a+foreign+page" });
  await tab.run(attempt(api("/%61pi/spawn"), form));
  await sleep(300);
  check("an encoded no-preflight post to spawn gets 403", statusOf(url("/%61pi/spawn")) === 403, String(statusOf(url("/%61pi/spawn"))));

  urls.clear();
  await tab.run(`new Promise((done) => { const i = new Image(); i.onload = i.onerror = done; i.src = ${api("/api/sessions")}; })`);
  await sleep(300);
  check("a foreign picture tag, which sends no Origin, gets 403", statusOf(url("/api/sessions")) === 403, String(statusOf(url("/api/sessions"))));

  const socket = await tab.run<string>(
    `new Promise((done) => { const s = new WebSocket(${JSON.stringify(`${server.url.replace("http", "ws")}/api/dock/none`)}); s.onopen = () => done("open"); s.onerror = () => done("refused"); })`,
  );
  check("a foreign page can't open a terminal socket", socket === "refused", socket);

  console.log("--- a foreign page frames the sidecar's own pages");
  const inFrames = await watchFrames(cdp, tab);
  const frameOf = (path: string): Promise<unknown> =>
    tab.run(`(() => { const f = document.createElement("iframe"); f.src = ${api(path)}; document.body.append(f); })()`);
  await frameOf("/artifact/framed-probe?probe=foreign+artifact");
  await frameOf(`/uploads/${SLUG}/uploaded.html?probe=foreign+upload`);
  await frameOf("/");
  await sleep(3000);
  check("a foreign frame of an artifact never runs", !heardFrom("foreign artifact"), heardFrom("foreign artifact")?.read);
  check("a foreign frame of an upload never runs", !heardFrom("foreign upload"), heardFrom("foreign upload")?.read);
  const inOwnOrigin = await inFrames<string>(`self.origin === ${JSON.stringify(server.url)} ? location.pathname : ""`);
  check("no foreign frame runs in the sidecar's origin", !inOwnOrigin.some(Boolean), inOwnOrigin.filter(Boolean).join(" "));

  await tab.run(`location.href = ${api("/artifact/framed-probe?probe=foreign+tab")}`);
  await until(async () => !!heardFrom("foreign tab"), 5000);
  const tabbed = heardFrom("foreign tab");
  console.log(`note  a foreign page can still send a tab to an artifact, which runs there with origin ${tabbed?.origin ?? "none"} and reads ${tabbed?.read ?? "nothing"}`);

  console.log("--- the app, on its own host");
  await tab.send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 2400, deviceScaleFactor: 1, mobile: false });
  await tab.send("Page.navigate", { url: `${server.url}/manifest.webmanifest` });
  await sleep(300);
  await tab.run(`localStorage.setItem('cela-theme', 'dark')`);
  await tab.send("Page.navigate", { url: `${server.url}/` });
  await until(() => tab.run<boolean>(`!!document.querySelector('#__nuxt')?.__vue_app__?.config.globalProperties.$pinia`));
  await sleep(1500);
  const ownRead = await tab.run<string>(attempt('"/api/sessions"'));
  check("the app reads its conversations", ownRead.startsWith("200"), ownRead);
  const comment = json({ action: "create", anchor: { label: "Conversation", quote: "Conversation", sel: "h1", text: "Conversation" }, body: "a comment" });
  const commented = await tab.run<string>(attempt(JSON.stringify(`/api/artifacts/${SLUG}/review`), comment));
  check("a comment on a page lands from the app", commented.startsWith("200"), commented);

  const store = (id: string): string =>
    `document.querySelector('#__nuxt').__vue_app__.config.globalProperties.$pinia._s.get(${JSON.stringify(id)})`;
  await tab.run(`${store("task")}.show({ slug: ${JSON.stringify(SLUG)} })`);
  await sleep(1500);
  await tab.run(`${store("channel")}.thread = '21dce13c'`);
  const framed = await until(async () => !!heardFrom("catalogue") && !!heardFrom("attached") && !!heardFrom("uploaded"), 25_000);
  check("the three framed pages ran and reported", framed);

  for (const who of ["catalogue", "attached", "uploaded"]) {
    const one = heardFrom(who);
    console.log(`--- a page framed in a post, ${who}`);
    check(`${who}: its origin is opaque`, one?.origin === "null", one?.origin);
    check(`${who}: it can't read the conversations`, !!one?.read?.startsWith("blocked"), one?.read);
    check(`${who}: it can't post a message`, !!one?.write?.startsWith("blocked"), one?.write);
    check(`${who}: it can't start an agent`, !!one?.spawn?.startsWith("blocked"), one?.spawn);
    check(`${who}: its storage still works`, !!one?.storage?.startsWith("works"), one?.storage);
    check(`${who}: it wears the app's theme`, one?.theme === "dark", one?.theme ?? "none");
  }
  check("attached: a picture beside it is refused with the rest of the API", heardFrom("attached")?.picture === false);

  await tab.run(
    `(() => { localStorage.setItem('cela-theme', 'light'); window.dispatchEvent(new StorageEvent('storage', { key: 'cela-theme', newValue: 'light', storageArea: localStorage })); })()`,
  );
  const retheme = await until(async () => heardFrom("attached after the toggle")?.theme === "light", 5000);
  check("a framed page follows the app's toggle", retheme, heardFrom("attached after the toggle")?.theme ?? "no report");

  const frames = `[...document.querySelectorAll('[data-region="channel-thread"] figure.page-frame iframe')]`;
  urls.clear();
  await tab.run(`${frames}.forEach((one) => { one.contentWindow.postMessage("say a link", "*"); })`);
  await sleep(500);
  check("a page's scripted link, with no press, opens nothing", !wasAsked("/api/web"));

  const press = async ({ x, y }: { x: number; y: number }): Promise<void> => {
    await tab.send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
    await tab.send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
  };
  const previewed = `document.querySelector('[data-region="preview-page"] iframe')`;
  const preview = async (): Promise<{ x: number; y: number }> => {
    await tab.run(`document.querySelector('[data-region="channel-thread"] [data-region="page-frame"]').click()`);
    await until(() => tab.run<boolean>(`${previewed}?.parentElement.dataset.loaded === 'true'`), 15_000);
    await sleep(800);
    return tab.run(`(() => { const r = ${previewed}.getBoundingClientRect(); return { x: r.x + 40, y: r.y + 30 }; })()`);
  };
  const box = await preview();
  const toast = `document.body.innerText.includes("Press Open to follow this link")`;
  let told = false;
  for (let attempt = 0; attempt < 3 && !told; attempt++) {
    await tab.send("Input.dispatchMouseEvent", { type: "mouseMoved", x: box.x, y: box.y + 60 });
    await press({ x: box.x, y: box.y + 60 });
    told = await until(() => tab.run<boolean>(toast), 5000);
  }
  check("a press on a local link says to use Open", told);
  check("a press on a local link opens nothing", !wasAsked("/api/files/open"));
  await sleep(300);
  check("a press on a local link leaves the frame on its page", !heardFrom("catalogue left"));

  for (const type of ["keyDown", "keyUp"]) await tab.send("Input.dispatchKeyEvent", { type, key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await sleep(500);
  await tab.run(`document.querySelector('[data-region="channel-thread"] figure.page-frame .bar button').click()`);
  await until(async () => !!heardFrom("pane"), 15_000);
  const pane = heardFrom("pane");
  console.log("--- a page opened in the pane with its Open button");
  check("the pane's page keeps its origin", pane?.origin === server.url, pane?.origin);
  check("the pane's page keeps the API", !!pane?.read?.startsWith("200"), pane?.read);
  check("the pane's page keeps its storage", !!pane?.storage?.startsWith("works"), pane?.storage);

  await tab.run(`${store("task")}.show({ slug: ${JSON.stringify(SLUG)} })`);
  await sleep(1500);
  await tab.run(`${store("channel")}.thread = undefined`);
  await sleep(300);
  await tab.run(`${store("channel")}.thread = '21dce13c'`);
  await until(() => tab.run<boolean>(`${frames}.length > 0 && ${frames}[0].getBoundingClientRect().width > 0`), 10_000);
  await sleep(1500);
  const again = await preview();
  await tab.send("Input.dispatchMouseEvent", { type: "mouseMoved", ...again });
  await press(again);
  check("a press on a web link inside the frame opens it through the app", await until(async () => wasAsked("/api/web"), 5000));
  await theCheckAtBoot();
  await theWritesOnlyThePageMakes();
  await theWordsDuringATurn(cdp);
} finally {
  cdp.close();
  chrome.stop();
  foreign.close();
  await server.close();
  rmSync(work, { recursive: true, force: true });
}
Report.finish();
