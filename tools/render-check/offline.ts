import { execFile } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import type { Channel, Confirmed } from "../../shared/types/channel.ts";
import type { HistoryEntry } from "../../shared/types/history.ts";
import { BgSession } from "./bg-session.ts";
import { IsolatedServer } from "./isolated-server.ts";
import { Report, until } from "./live-page.ts";
import { StubModel } from "./stub-model.ts";

const { check } = Report;
const SLUG = "conv";
const run = promisify(execFile);

const model = await StubModel.start();
const real = await IsolatedServer.start({ modelUrl: model.url, mode: "default" });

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
  await cli(pip, ["post", "that is all, really", "--finished"]);

  console.log("--- the Domain Lead's verb");
  const done = await cli(lead, ["confirm", pip.key]);
  check("the Domain Lead's confirm is accepted", done.code === 0 && done.out.includes("last turn"), done.out);
  check(
    "the agent goes offline when its last turn ends",
    await until(async () => (await presenceOf(pip.key)) === "offline", 90_000),
    JSON.stringify(await get(`/api/tasks/${SLUG}/offline`)),
  );
  check("it was told this is its last turn", /this is your last turn/.test(pip.transcript()));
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
  await cli(rex, ["post", "my part is done", "--finished"]);
  const foreign = await press(rex.key);
  check("a POST that does not come from the page is refused", foreign.status === 403, String(foreign.status));
  const pressed = await press(rex.key, real.url);
  check(
    "the press is accepted from the page",
    pressed.status === 200 && pressed.body?.state === "going",
    JSON.stringify(pressed),
  );
  check("and the agent goes offline", await until(async () => (await presenceOf(rex.key)) === "offline", 90_000));
  check("the lead was never asked to go anywhere", (await presenceOf(lead.key)) === "online");
} finally {
  await real.close();
  model.close();
}
Report.finish();
