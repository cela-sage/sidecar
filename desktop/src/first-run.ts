import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { app } from "electron";
import { Desktop } from "../../lib/desktop.ts";
import { LaunchAgent, type LaunchJob } from "../../lib/sidecar/launch-agent.ts";
import { Sidecar, configRoot } from "../../lib/sidecar/paths.ts";

export interface Bundle {
  app: string;
  plugin: string;
  server: string;
  port: string;
}

const SHIM_MARK = "# written by Sidecar";

const pluginLink = (): string => join(configRoot(), "skills", "sidecar");

const linkedTo = (link: string): string | undefined =>
  lstatSync(link, { throwIfNoEntry: false })?.isSymbolicLink() ? readlinkSync(link) : undefined;

// A link into a checkout is someone working on Sidecar, so only a missing link or one into an app moves.
const linkPlugin = ({ plugin }: Bundle): void => {
  const link = pluginLink();
  const target = linkedTo(link);
  const isHeld = !!lstatSync(link, { throwIfNoEntry: false });
  if (target === plugin || (isHeld && !(target && Desktop.isInApp(target)))) return;
  rmSync(link, { force: true });
  mkdirSync(dirname(link), { recursive: true });
  symlinkSync(plugin, link);
};

const linkCli = (): void => {
  const shim = join(homedir(), ".local", "bin", "sidecar");
  const wanted = `#!/bin/sh\n${SHIM_MARK}\nexec "${join(pluginLink(), "bin", "sidecar")}" "$@"\n`;
  const had = existsSync(shim) ? readFileSync(shim, "utf8") : undefined;
  if (had === wanted || (had && !had.includes(SHIM_MARK))) return;
  mkdirSync(dirname(shim), { recursive: true });
  writeFileSync(shim, wanted, { mode: 0o755 });
};

// The version makes the job another one after an update, so launchd ends the old server and starts the one the new app holds.
const ownJob = ({ app: bundle, plugin, server, port }: Bundle): LaunchJob => ({
  program: Desktop.serverProgram(bundle, server),
  root: plugin,
  env: {
    NITRO_HOST: "localhost",
    NITRO_PORT: port,
    SIDECAR_OWNER_CHECK: join(dirname(server), "..", "native", "Sidecar"),
    SIDECAR_ROOT: plugin,
    SIDECAR_VERSION: app.getVersion(),
  },
  log: join(Sidecar.home(), "server.log"),
});

// A checkout's server is left alone, except that it runs on the app's launcher, which goes missing once the app moves.
const installServer = async (bundle: Bundle): Promise<void> => {
  const job = LaunchAgent.installed();
  if (!job || Desktop.isInApp(job.root)) return void (await LaunchAgent.install(ownJob(bundle)));
  const [launcher = "", entry = ""] = [job.program.at(0), job.program.at(-1)];
  if (existsSync(launcher)) return;
  await LaunchAgent.install({ ...job, program: Desktop.serverProgram(bundle.app, entry) });
};

const install = async (bundle: Bundle): Promise<void> => {
  if (!app.isPackaged) return;
  linkPlugin(bundle);
  linkCli();
  await installServer(bundle).catch((error: unknown) => console.error("[first-run] the LaunchAgent", error));
};

const isInstalled = ({ plugin }: Pick<Bundle, "plugin">): boolean =>
  app.isPackaged && linkedTo(pluginLink()) === plugin;

export const FirstRun = { install, isInstalled };
