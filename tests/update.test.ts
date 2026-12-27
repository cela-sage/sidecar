import { home } from "./home.ts";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { once } from "node:events";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { mock, test } from "node:test";
import { fileURLToPath } from "node:url";
import { Desktop } from "../lib/desktop.ts";
import { Pace } from "../lib/pace.ts";
import type { LaunchJob } from "../lib/sidecar/launch-agent.ts";
import type { UpdateStepKind } from "../shared/types/update.ts";
import { Update } from "../shared/utils/update.ts";
import { electron } from "./electron.ts";

const ZIP = Buffer.alloc(64 * 1024, "sidecar");
const zipOf = (version: string): string => join(home, ".claude", "sidecar", "update", `Sidecar-${version}.zip`);

const opened: string[] = [];
const flaws: ("broken" | "damaged")[] = [];
let feed = "";

const site = createServer((request, reply) => {
  if (!request.url?.endsWith(".zip")) return reply.writeHead(feed ? 200 : 503).end(feed);
  const flaw = flaws.shift();
  if (!flaw) return reply.end(ZIP);
  if (flaw === "damaged") return reply.end(ZIP.subarray(1));
  return reply.writeHead(200, { "content-length": ZIP.length }).write(ZIP.subarray(1), () => reply.destroy());
});

await once(site.listen(0, "127.0.0.1"), "listening");
const address = site.address();
assert.ok(address && typeof address === "object");
const origin = `http://127.0.0.1:${address.port}`;
Object.assign(process.env, { SIDECAR_UPDATE_AGAIN_MS: "50", SIDECAR_UPDATE_SITE: origin });
const WebPages = { openInChrome: (url: string) => opened.push(url) };
mock.module("../desktop/src/web.ts", { namedExports: { WebPages } });

const { FirstRun } = await import("../desktop/src/first-run.ts");
const { Quitting } = await import("../desktop/src/quit.ts");
const { Updates } = await import("../desktop/src/update.ts");
const { LaunchAgent } = await import("../lib/sidecar/launch-agent.ts");
Quitting.guard();
Updates.start({ isInstalled: true });

const comes = (done: () => boolean): Promise<boolean> => Pace.until(done, { every: 2, within: 2000 });
const step = (): UpdateStepKind | undefined => electron.update?.step.kind;
const look = (): Promise<unknown> => electron.ask("update:look");

const release = (version: string): Promise<unknown> => {
  const updateTo = { pub_date: "2026-12-27", sha256: "0", size: ZIP.length, url: `${origin}/${version}.zip`, version };
  feed = JSON.stringify({ currentRelease: version, releases: [{ updateTo, version }] });
  return look();
};

test("only a later version is an update", () => {
  assert.ok(Update.isNewer("0.100.0", "0.99.9"));
  assert.ok(!Update.isNewer("0.100.0", "0.100.0"));
  assert.ok(!Update.isNewer("0.99.9", "0.100.0"));
});

test("a site that is down, garbled or behind leaves Sidecar as it is", async () => {
  await assert.rejects(look);
  feed = "<html>";
  await assert.rejects(look);
  feed = JSON.stringify({ currentRelease: "1.1.0", releases: [{ updateTo: { version: "1.1.0" }, version: "1.1.0" }] });
  await assert.rejects(look);
  await release("0.9.0");
  assert.equal(step(), "current");
});

test("an update is offered only once the whole of it is here", async () => {
  mkdirSync(dirname(zipOf("1.1.0")), { recursive: true });
  writeFileSync(zipOf("1.1.0"), ZIP.subarray(1));
  flaws.push("broken", "damaged");
  await release("1.1.0");
  assert.ok(await comes(() => step() === "broken" && flaws.length === 1));
  assert.ok(await comes(() => step() === "broken" && flaws.length === 0));
  assert.ok(!existsSync(zipOf("1.1.0")));
  assert.ok(await comes(() => step() === "ready"));
  assert.deepEqual(readFileSync(zipOf("1.1.0")), ZIP);
});

test("an update macOS refuses leaves Sidecar open, and the next one still arrives", async () => {
  electron.press("update:press", "restart");
  assert.equal(step(), "installing");
  electron.autoUpdater.emit("error", new Error("the signature is not valid"));
  assert.equal(step(), "failed");
  assert.ok(electron.isOpen);
  electron.press("update:press", "by-hand");
  assert.deepEqual(opened, [`${origin}/download`]);
  await release("1.2.0");
  assert.ok(await comes(() => step() === "ready"));
});

test("Restart hands macOS the file and closes with no question", async () => {
  electron.feed = undefined;
  electron.press("update:press", "restart");
  assert.ok(await comes(() => !!electron.feed));
  const { name, url } = JSON.parse(readFileSync(fileURLToPath(electron.feed ?? ""), "utf8"));
  assert.equal(name, "1.2.0");
  assert.deepEqual(readFileSync(fileURLToPath(url)), ZIP);
  electron.autoUpdater.emit("update-downloaded");
  assert.ok(!electron.isOpen);
});

const bundle = join(home, "Applications", "Sidecar.app");
const inApp = join(bundle, "Contents", "Resources");
const entry = join(inApp, "server", "index.mjs");
const opens = async (version: string): Promise<LaunchJob | undefined> => {
  electron.version = version;
  await FirstRun.install({ app: bundle, plugin: join(inApp, "plugin"), port: "4747", server: entry });
  return LaunchAgent.installed();
};

test("the new version's server takes over from the old one's", async () => {
  await opens("1.1.0");
  const job = await opens("1.2.0");
  assert.equal(job?.env.SIDECAR_VERSION, "1.2.0");
  assert.deepEqual(job?.program, Desktop.serverProgram(bundle, entry));
  const [stop, , start] = readFileSync(join(home, "launchctl.log"), "utf8").trim().split("\n").slice(-3);
  assert.match(stop ?? "", /^bootout /);
  assert.match(start ?? "", /^bootstrap /);
});

test("a checkout's server is left alone, and gets the app's launcher once its own is gone", async () => {
  const launcher = join(home, "launcher");
  const root = join(home, "checkout");
  const checkout = { env: { NITRO_PORT: "4747" }, log: join(home, "log"), root };
  const own = { ...checkout, program: [launcher, "node", join(root, "server.mjs")] };
  writeFileSync(launcher, "");
  await LaunchAgent.install(own);
  assert.deepEqual(await opens("1.2.0"), own);
  const moved = { ...own, program: [join(home, "gone"), "node", join(root, "server.mjs")] };
  await LaunchAgent.install(moved);
  assert.deepEqual(await opens("1.2.0"), {
    ...moved,
    program: Desktop.serverProgram(bundle, join(root, "server.mjs")),
  });
});
