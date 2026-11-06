import { execFile } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import type { Channel, Confirmed } from "../../../shared/types/channel.ts";
import type { HistoryEntry } from "../../../shared/types/history.ts";
import { BgSession } from "../support/claude/session.ts";
import { Cdp } from "../support/browser/cdp.ts";
import { launchChrome } from "../support/browser/chrome.ts";
import { IsolatedServer } from "../support/server/isolated.ts";
import { openPage, Report, until } from "../support/browser/page.ts";
import { StubModel } from "../support/claude/stub-model.ts";

const { check } = Report;
const SLUG = "conv";
const run = promisify(execFile);

const model = await StubModel.start();
const real = await IsolatedServer.start({ modelUrl: model.url, mode: "default" });
const chrome = await launchChrome(1280, 1000, 20_000);
const cdp = await Cdp.connect(chrome.wsUrl, 10_000);

try {
  const artifact = join(real.home, "artifacts", `${SLUG}.md`);
  mkdirSync(join(real.home, "artifacts"), { recursive: true });
  writeFileSync(
    artifact,
    `<!-- artifact\nslug:    ${SLUG}\ntitle:   Conversation\nkind:    permanent\nupdated: 2026-11-04\nproject: cela\nstate:   running\n-->\n# Conversation\n`,
  );
  const pip = await BgSession.start(real, `[Cela] IC ${SLUG} pip`);
  const rex = await BgSession.start(real, `[Cela] IC ${SLUG} rex`);
  const peer = await BgSession.start(real, `[Cela] IC ${SLUG} peer`);
  const ivy = await BgSession.start(real, `[Cela] IC ${SLUG} ivy`);
  const kay = await BgSession.start(real, `[Cela] IC ${SLUG} kay`);
  const lead = await BgSession.start(real, `[Cela] DL ${SLUG} lead`);

  const clean = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !/^(CLAUDE|SIDECAR|NITRO|NOTES_)/.test(name)),
  );
  const cli = async (as: { key: string }, args: string[]): Promise<{ code: number; out: string }> => {
    const done = await run(join(real.root, "bin", "sidecar"), ["task", SLUG, ...args], {
      cwd: real.cwd,
      env: {
        ...clean,
        HOME: real.home,
        PATH: `${join(real.home, "bin")}:${process.env.PATH}`,
        CLAUDE_BIN: real.claude,
        CLAUDE_CONFIG_DIR: real.config,
        NOTES_ARTIFACTS: join(real.home, "artifacts"),
        SIDECAR_URL: real.loopback,
        NODE_NO_WARNINGS: "1",
        CLAUDE_CODE_SESSION_ID: `${as.key}-0000-4000-8000-000000000000`,
      },
    }).then(
      ({ stdout, stderr }) => ({ code: 0, out: `${stdout}${stderr}` }),
      (error: { code?: number; stdout?: string; stderr?: string }) => ({
        code: error.code ?? 1,
        out: `${error.stdout ?? ""}${error.stderr ?? ""}`,
      }),
    );
    return done;
  };
  const idOf = (out: string): string => /posted ([0-9a-f]{8}) in/.exec(out)?.[1] ?? "";
  const get = async <T>(path: string): Promise<T> => (await fetch(`${real.loopback}${path}`)).json() as Promise<T>;
  const presenceOf = async (key: string): Promise<string | undefined> =>
    (await get<{ key: string; presence?: string }[]>("/api/sessions")).find((one) => one.key === key)?.presence;
  const press = async (key: string, origin?: string): Promise<{ status: number; body: Confirmed | undefined }> => {
    const sent = await fetch(`${real.loopback}/api/tasks/${SLUG}/offline`, {
      method: "POST",
      headers: { "content-type": "application/json", ...(origin ? { origin } : {}) },
      body: JSON.stringify({ key }),
    });
    return { status: sent.status, body: sent.ok ? ((await sent.json()) as Confirmed) : undefined };
  };

  console.log("--- who may confirm, and what it takes");
  await cli(pip, ["post", "working on it"]);
  const early = await cli(lead, ["confirm", pip.key]);
  check(
    "a last post that is no finished report is refused",
    early.code === 2 && early.out.includes("not a finished report"),
    early.out,
  );
  const said = await cli(pip, ["post", "all done, the work is in", "--finished"]);
  const earlierReport = idOf(said.out);
  check("an agent marks its report finished", said.code === 0, said.out);
  const own = await cli(pip, ["confirm", pip.key]);
  check("an agent cannot confirm itself", own.code === 2 && own.out.includes("own Domain Lead"), own.out);
  const sibling = await cli(peer, ["confirm", pip.key]);
  check("nor a peer", sibling.code === 2 && sibling.out.includes("own Domain Lead"), sibling.out);
  check("and the one asked is still online", (await presenceOf(pip.key)) === "online");

  console.log("--- nothing open means nothing open");
  const release = model.hold();
  await pip.say("one more thing");
  check("it is working", await until(async () => (await pip.status()) === "busy", 30_000));
  const busy = await cli(lead, ["confirm", pip.key]);
  check("a turn in flight refuses it and says so", busy.code === 2 && busy.out.includes("A turn is running"), busy.out);
  check("and nothing was stopped", (await presenceOf(pip.key)) === "online");
  release();
  check("it answers", await until(async () => (await pip.status()) === "idle", 30_000));
  const lastReport = idOf((await cli(pip, ["post", "that is all, really", "--finished"])).out);

  console.log("--- the Finished line in the page");
  const page = await openPage(cdp);
  const js = (value: unknown): string => JSON.stringify(value);
  const store = (id: string): string =>
    `document.querySelector('#__nuxt').__vue_app__.config.globalProperties.$pinia._s.get(${js(id)})`;
  const finishedOf = (post: string): string =>
    `document.querySelector('article.post[data-post="${post}"] [data-region="channel-finished"]')`;
  const buttonOf = (post: string, label: string): string =>
    `[...(${finishedOf(post)}?.querySelectorAll("button") ?? [])].find((one) => one.textContent.trim() === ${js(label)})`;
  await page.send("Page.navigate", { url: `${real.url}/` });
  await until(() =>
    page.run<boolean>(`document.readyState === "complete" && !!document.querySelector('#__nuxt')?.__vue_app__`),
  );
  await page.run(`${store("channel")}.land({ slug: ${js(SLUG)} })`);
  check(
    "the last report has a Finished line",
    await until(() => page.run<boolean>(`!!${finishedOf(lastReport)}`), 30_000),
  );
  check("with Take offline beside it", await page.run<boolean>(`!!${buttonOf(lastReport, "Take offline")}`));
  check(
    "an older finished report has the line and no press",
    await page.run<boolean>(`${finishedOf(earlierReport)}?.textContent.trim() === "Finished"`),
  );

  console.log("--- the Domain Lead's verb");
  const done = await cli(lead, ["confirm", pip.key]);
  check("the Domain Lead's confirm is accepted", done.code === 0 && done.out.includes("last turn"), done.out);
  check(
    "the agent goes offline when its last turn ends",
    await until(async () => (await presenceOf(pip.key)) === "offline", 90_000),
    JSON.stringify(await get(`/api/tasks/${SLUG}/offline`)),
  );
  check("it was told this is its last turn", /this is your last turn/.test(pip.transcript()));
  check(
    "the page reads Finished and Offline, with no press left",
    await until(
      () =>
        page.run<boolean>(
          `${finishedOf(lastReport)}?.textContent.includes("Finished and Offline") === true && !${buttonOf(lastReport, "Take offline")}`,
        ),
      30_000,
    ),
    await page.run<string>(`${finishedOf(lastReport)}?.textContent ?? ""`),
  );
  const lineOf = async (): Promise<boolean> =>
    (await get<Channel>(`/api/tasks/${SLUG}/channel`)).lines.some(
      (one) => one.kind === "offline" && one.confirmed === true && one.keys.includes(pip.key),
    );
  check(
    "the channel has the offline line, marked confirmed",
    await until(lineOf, 20_000),
    JSON.stringify((await get<Channel>(`/api/tasks/${SLUG}/channel`)).lines.filter((one) => one.kind === "offline")),
  );
  const entriesOf = async (): Promise<HistoryEntry[]> =>
    (await get<{ entries: HistoryEntry[] }>(`/api/tasks/${SLUG}/history`)).entries;
  check(
    "the history has its own line",
    await until(async () => (await entriesOf()).some((one) => one.kind === "offline"), 20_000),
    JSON.stringify((await entriesOf()).map((one) => one.kind)),
  );
  check(
    "offline is not finished: the workstream's state did not move",
    /state:\s+running/.test(readFileSync(artifact, "utf8")),
  );

  console.log("--- the user's press");
  const rexReport = idOf((await cli(rex, ["post", "my part is done", "--finished"])).out);
  const foreign = await press(rex.key);
  check("a POST that does not come from the page is refused", foreign.status === 403, String(foreign.status));
  check(
    "the page shows Take offline on its report",
    await until(() => page.run<boolean>(`!!${buttonOf(rexReport, "Take offline")}`), 30_000),
  );
  await page.run(`${buttonOf(rexReport, "Take offline")}.click()`);
  check(
    "the press says it is going offline",
    await until(
      () => page.run<boolean>(`/Going offline|Finished and Offline/.test(${finishedOf(rexReport)}?.textContent ?? "")`),
      30_000,
    ),
    await page.run<string>(`${finishedOf(rexReport)}?.textContent ?? ""`),
  );
  check("and the agent goes offline", await until(async () => (await presenceOf(rex.key)) === "offline", 90_000));
  check(
    "the page reads Finished and Offline",
    await until(
      () => page.run<boolean>(`${finishedOf(rexReport)}?.textContent.includes("Finished and Offline") === true`),
      30_000,
    ),
  );
  check("the lead was never asked to go anywhere", (await presenceOf(lead.key)) === "online");

  console.log("--- the check mark on a finished report");
  const ivyReport = idOf((await cli(ivy, ["post", "ivy is done", "--finished"])).out);
  const reacted = await fetch(`${real.loopback}/api/tasks/${SLUG}/react`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: real.url },
    body: JSON.stringify({ post: ivyReport, emoji: "✅" }),
  });
  check("the reaction is accepted", reacted.ok, String(reacted.status));
  check(
    "and takes the agent offline",
    await until(async () => (await presenceOf(ivy.key)) === "offline", 90_000),
    JSON.stringify(await get(`/api/tasks/${SLUG}/offline`)),
  );

  console.log("--- the card for a finished report raised to the user");
  const kayReport = idOf((await cli(kay, ["post", "@boss kay is done", "--finished"])).out);
  const card = `document.querySelector('[data-card="raise:${kayReport}"]')`;
  const cardButton = `[...(${card}?.querySelectorAll("button") ?? [])].find((one) => one.textContent.trim() === "Take offline")`;
  check(
    "the stack has a Finished card with Take offline",
    await until(() => page.run<boolean>(`!!${cardButton}`), 30_000),
  );
  check("tagged Finished", await page.run<boolean>(`${card}?.textContent.includes("Finished") === true`));
  await page.run(`${cardButton}.click()`);
  check(
    "pressed, it says Going offline",
    await until(() => page.run<boolean>(`/Going offline/.test(${card}?.textContent ?? "") || !${card}`), 30_000),
    await page.run<string>(`${card}?.textContent ?? "gone"`),
  );
  check("the agent goes offline", await until(async () => (await presenceOf(kay.key)) === "offline", 90_000));
  check(
    "and the card goes",
    await until(() => page.run<boolean>(`!${card}`), 30_000),
    await page.run<string>(`${card}?.textContent ?? "gone"`),
  );
} finally {
  cdp.close();
  chrome.stop();
  await real.close();
  model.close();
}
Report.finish();
