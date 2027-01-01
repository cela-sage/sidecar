import { renameSync, rmSync, symlinkSync } from "node:fs";
import { dirname, join } from "node:path";
import { BuildQueue } from "./build-queue.ts";
import { DesignCheckout } from "./design-checkout.ts";
import { NuxtBuild } from "./nuxt-build.ts";
import { Sidecar } from "./paths.ts";
import { Git } from "../git.ts";

export interface HeadBuildOptions {
  root: string;
  output: string;
  log: string;
}

export interface HeadCopyOptions {
  root: string;
  copy: string;
  commit: string;
}

const copyHead = async ({ root, copy, commit }: HeadCopyOptions): Promise<void> => {
  rmSync(copy, { recursive: true, force: true });
  await Git.unpack({ commit, root, to: copy });
};

// A copy holds only what git tracks, and the two node_modules are the ignored folders a build reads; it draws the icons.
const linkPackages = ({ root, copy }: Omit<HeadCopyOptions, "commit">): void => {
  for (const folder of [".", "desktop"])
    symlinkSync(join(root, folder, "node_modules"), join(copy, folder, "node_modules"));
};

// A restart builds what is committed, so another team's unsaved edits in the checkout never go live, and its own .nuxt never waits on them.
const run = async ({ root, output, log }: HeadBuildOptions): Promise<string | undefined> => {
  const head = await Git.read(root, "log", "-1", "--format=%H %h %s");
  const [commit = "", short = "", ...subject] = head.trim().split(" ");
  const copy = join(Sidecar.home(), "head-build");
  console.info(`building ${short} ${subject.join(" ")}, the commit at HEAD`);
  const design = DesignCheckout.pick(root);
  if (design.note) console.info(design.note);
  const env = { SIDECAR_COMMIT: short };
  // The alias reads the checkout's working tree, so one bad save there would otherwise fail every restart.
  const fromInstalled = (): Promise<boolean> => {
    const checkoutLog = join(dirname(log), "build-design-checkout.log");
    renameSync(log, checkoutLog);
    console.info(
      `the build from the design checkout ${design.folder} failed, its log is ${checkoutLog}, so it builds again from the installed package`,
    );
    return NuxtBuild.compile({ root: copy, output, log, env: { ...env, ...DesignCheckout.installedEnv } });
  };
  try {
    await copyHead({ root, copy, commit });
    linkPackages({ root, copy });
    const built = await BuildQueue.slot({
      who: "pnpm server:restart",
      root,
      first: true,
      run: async () =>
        (await NuxtBuild.compile({ root: copy, output, log, env })) || (!!design.checkout && (await fromInstalled())),
    });
    return built ? undefined : `the build failed; the log is ${log}`;
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
};

export const HeadBuild = { copy: copyHead, run };
