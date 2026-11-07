import { existsSync, lstatSync, mkdirSync, readFileSync, readlinkSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, dirname, join } from "node:path";
import { app, dialog } from "electron";
import { SidecarConfig } from "../../lib/sidecar/config.ts";
import { Desktop } from "../../lib/sidecar/desktop.ts";
import { LaunchAgent } from "../../lib/sidecar/launch-agent.ts";
import { Sidecar, configRoot } from "../../lib/sidecar/paths.ts";

export interface Bundle {
  app: string;
  plugin: string;
  server: string;
  port: string;
}

const SHIM_MARK = "# written by the Sidecar app";

const isInApp = (path: string): boolean => /\.app\/Contents\/Resources\//.test(path);

// A link into a checkout is someone working on the sidecar, so only a missing link or one into an app moves.
const linkPlugin = ({ plugin }: Bundle): void => {
  const link = join(configRoot(), "skills", "sidecar");
  const held = lstatSync(link, { throwIfNoEntry: false });
  const target = held?.isSymbolicLink() ? readlinkSync(link) : undefined;
  if (target === plugin || (held && !(target && isInApp(target)))) return;
  rmSync(link, { force: true });
  mkdirSync(dirname(link), { recursive: true });
  symlinkSync(plugin, link);
};

const linkCli = (): void => {
  const shim = join(homedir(), ".local", "bin", "sidecar");
  const wanted = `#!/bin/sh\n${SHIM_MARK}\nexec "${join(configRoot(), "skills", "sidecar", "bin", "sidecar")}" "$@"\n`;
  const had = existsSync(shim) ? readFileSync(shim, "utf8") : undefined;
  if (had === wanted || (had && !had.includes(SHIM_MARK))) return;
  mkdirSync(dirname(shim), { recursive: true });
  writeFileSync(shim, wanted, { mode: 0o755 });
};

const installServer = async ({ app: bundle, plugin, server, port }: Bundle): Promise<void> => {
  const root = LaunchAgent.root();
  if (root && !isInApp(root)) return;
  await LaunchAgent.install({
    program: [Desktop.launcher.program(bundle), Desktop.binary(bundle), server],
    root: plugin,
    env: {
      ELECTRON_RUN_AS_NODE: "1",
      NITRO_HOST: "localhost",
      NITRO_PORT: port,
      SIDECAR_OWNER_CHECK: join(dirname(server), "..", "native", "Sidecar"),
      SIDECAR_ROOT: plugin,
    },
    log: join(Sidecar.home(), "server.log"),
    held: join(Sidecar.home(), "server.held"),
  });
};

const keyOf = (name: string): string =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "project";

const pickFirstProject = async (): Promise<void> => {
  if (SidecarConfig.read().projects?.length) return;
  const { canceled, filePaths } = await dialog.showOpenDialog({
    title: "Pick your first project",
    message: "Sidecar keeps a project's conversations and workstreams together. Pick the folder of your first one.",
    buttonLabel: "Use this folder",
    properties: ["openDirectory", "createDirectory"],
  });
  const [folder] = filePaths;
  if (canceled || !folder) return;
  const name = basename(folder);
  SidecarConfig.write({ projects: [{ key: keyOf(name), name, token: name, folder }] });
};

// Every launch checks what the install put down and repairs it, so the first launch is the install and a moved app heals.
const install = async (bundle: Bundle): Promise<void> => {
  if (!app.isPackaged) return;
  linkPlugin(bundle);
  linkCli();
  await installServer(bundle).catch((error: unknown) => console.error("[first-run] the LaunchAgent", error));
  await pickFirstProject();
};

export const FirstRun = { install };
