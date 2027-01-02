import { home } from "./home.ts";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { before, mock, test } from "node:test";

const at = (...path: string[]): string => join(home, ...path);

const put = (path: string, text = "kept"): string => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
  return path;
};

const copy = at("copy", "claude");
const yes = at("bin", "yes");
Object.assign(process.env, { CLAUDE_CONFIG_DIR: copy, SIDECAR_OWNER_STAND_IN: yes });

// The app's folder is the same in every home, so what quits or removes one here only writes down that it was asked.
const noted = (act: string) => async (path: string) => appendFileSync(at("app.log"), `${act} ${path}\n`);
const remove = async (path: string): Promise<void> => {
  assert.ok(isInside(copy, path), `${path} is outside the test copy`);
  rmSync(path, { force: true, recursive: true });
};
mock.module(new URL("../lib/mac-app.ts", import.meta.url).href, {
  namedExports: {
    MacApp: {
      forgetPermissions: noted("forget"),
      quit: noted("quit"),
      remove,
      uninstall: noted("uninstall"),
    },
  },
});
mock.module(new URL("../server/utils/log/setup.ts", import.meta.url).href, { namedExports: { SetupLog: {} } });
mock.module("node-pty", { namedExports: { spawn: undefined } });
mock.module(new URL("../server/utils/markdown/render.ts", import.meta.url).href, {
  namedExports: { bodyOf: undefined },
});

const { isInside, readTextSafe } = await import("../lib/file.ts");
const { SidecarLinks } = await import("../lib/sidecar/links.ts");
const { Uninstall } = await import("../lib/sidecar/uninstall.ts");
const { UninstallSteps } = await import("../server/utils/uninstall/index.ts");

const installed = [
  at(".claude", "sidecar", "config.json"),
  at("Library", "Application Support", "Sidecar", "state.json"),
  at("Library", "LaunchAgents", "local.sidecar.server.plist"),
  at("Library", "Preferences", "local.sidecar.desktop.plist"),
  at(".local", "bin", "sidecar"),
  join(copy, "projects", "chat.jsonl"),
];
const session = "";

before(() => {
  for (const path of installed) put(path, "# written by Sidecar");
  put(join(copy, "sidecar", "config.json"), "{}");
  writeFileSync(yes, "#!/bin/sh\nexit 0\n", { mode: 0o755 });
  SidecarLinks.lay(at("code", "sidecar"));
});

test("a yes in a test copy removes its own folder and server, and nothing of the installed Sidecar", async () => {
  const server = spawn("sleep", ["60"]);
  const ended = new Promise((done) => server.once("exit", done));
  const { agents, goes } = UninstallSteps.plan({ session });
  assert.deepEqual(agents, []);
  assert.match(goes.join("\n"), new RegExp(relative(home, join(copy, "sidecar"))));
  const { pass } = await UninstallSteps.ask({ isAppKept: false, session });
  assert.deepEqual(await UninstallSteps.end({ pass }), { worktrees: [] });
  assert.deepEqual(await Uninstall.finish({ isAppKept: false, server: server.pid ?? 0 }), []);
  await ended;
  assert.ok(!existsSync(join(copy, "sidecar")));
  assert.deepEqual([readTextSafe(at("app.log")), readTextSafe(at("launchctl.log"))], [undefined, undefined]);
  assert.deepEqual(installed.filter(existsSync), installed);
  assert.ok(SidecarLinks.target());
});

test("a server and a terminal that name two Sidecars remove neither", () => {
  assert.throws(() => Uninstall.demandSame(at(".claude", "sidecar")), /nothing was removed/);
  assert.doesNotThrow(() => Uninstall.demandSame(join(copy, "sidecar")));
});
