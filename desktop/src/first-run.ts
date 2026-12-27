import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { app } from "electron";
import { Desktop } from "../../lib/desktop.ts";
import { LaunchAgent, type LaunchJob } from "../../lib/sidecar/launch-agent.ts";
import { SidecarLinks } from "../../lib/sidecar/links.ts";
import { Sidecar } from "../../lib/sidecar/paths.ts";

export interface Bundle {
  app: string;
  plugin: string;
  server: string;
  port: string;
}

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
  SidecarLinks.lay(bundle.plugin);
  await installServer(bundle).catch((error: unknown) => console.error("[first-run] the LaunchAgent", error));
};

const isInstalled = ({ plugin }: Pick<Bundle, "plugin">): boolean => app.isPackaged && SidecarLinks.target() === plugin;

export const FirstRun = { install, isInstalled };
