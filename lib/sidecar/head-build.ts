import { execFile } from "node:child_process";
import { mkdirSync, renameSync, rmSync, symlinkSync } from "node:fs";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import { BuildQueue } from "./build-queue.ts";
import { DesignCheckout } from "./design-checkout.ts";
import { NuxtBuild } from "./nuxt-build.ts";
import { Sidecar } from "./paths.ts";

export interface HeadBuildOptions {
  root: string;
  output: string;
  log: string;
}

const command = promisify(execFile);

interface Copy {
  root: string;
  copy: string;
  commit: string;
}

// A copy holds only what git tracks, and node_modules is the one ignored folder the build reads; the icons it draws itself.
const copyHead = async ({ root, copy, commit }: Copy): Promise<void> => {
  rmSync(copy, { recursive: true, force: true });
  mkdirSync(copy, { recursive: true });
  const tar = join(copy, "head.tar");
  await command("git", ["-C", root, "archive", "--format=tar", "-o", tar, commit]);
  await command("tar", ["-xf", tar, "-C", copy]);
  rmSync(tar);
  symlinkSync(join(root, "node_modules"), join(copy, "node_modules"));
};

// A restart builds what is committed, so another team's unsaved edits in the checkout never go live, and its own .nuxt never waits on them.
const run = async ({ root, output, log }: HeadBuildOptions): Promise<string | undefined> => {
  const { stdout } = await command("git", ["-C", root, "log", "-1", "--format=%H %h %s"]);
  const [commit = "", short = "", ...subject] = stdout.trim().split(" ");
  const copy = join(Sidecar.home(), "head-build");
  console.info(`building ${short} ${subject.join(" ")}, the commit at HEAD`);
  const design = DesignCheckout.pick(root);
  if (design.note) console.info(design.note);
  // The alias reads the checkout's working tree, so one bad save there would otherwise fail every restart.
  const fromInstalled = (): Promise<boolean> => {
    const checkoutLog = join(dirname(log), "build-design-checkout.log");
    renameSync(log, checkoutLog);
    console.info(
      `the build from the design checkout ${design.folder} failed, its log is ${checkoutLog}, so it builds again from the installed package`,
    );
    return NuxtBuild.compile({ root: copy, output, log, env: DesignCheckout.installedEnv });
  };
  try {
    await copyHead({ root, copy, commit });
    const built = await BuildQueue.slot({
      who: "pnpm server:restart",
      root,
      first: true,
      run: async () =>
        (await NuxtBuild.compile({ root: copy, output, log })) || (!!design.checkout && (await fromInstalled())),
    });
    return built ? undefined : `the build failed; the log is ${log}`;
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
};

export const HeadBuild = { run };
