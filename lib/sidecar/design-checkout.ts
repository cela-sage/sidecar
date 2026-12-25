import z from "zod";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { shortSha } from "../../shared/utils/text.ts";
import { readTextSafe } from "../file.ts";
import { Json } from "../json.ts";
import { SidecarConfig } from "../config.ts";
import { expandHome } from "./paths.ts";
import { Env } from "../env.ts";

export interface DesignAlias {
  find: RegExp;
  replacement: string;
}

export interface DesignCheckoutUse {
  aliases: DesignAlias[];
  dedupe: string[];
}

export interface DesignSource {
  folder: string;
  checkout?: DesignCheckoutUse;
  note?: string;
}

const NAME = "@cela/design";

const Manifest = z.object({
  name: z.literal(NAME),
  exports: z.record(z.string(), z.string()),
  dependencies: z.record(z.string(), z.string()).default({}),
  peerDependencies: z.record(z.string(), z.string()).default({}),
});

// A bare folder alias would skip the package's exports map, so each export gets its own alias.
const aliasesOf = (folder: string, exports: Record<string, string>): DesignAlias[] =>
  Object.entries(exports).map(([key, target]) => {
    const pattern = `${NAME}${key.slice(1)}`.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace("*", "(.+)");
    return { find: new RegExp(`^${pattern}$`), replacement: join(folder, target.replace("*", "$1")) };
  });

const holds = ({ folder, commit }: { folder: string; commit: string }): boolean => {
  try {
    execFileSync("git", ["-C", folder, "merge-base", "--is-ancestor", commit, "HEAD"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
};

// A checkout that misses the pinned commit could lack what main's code imports, so a restart falls back instead of failing.
const pick = (root: string): DesignSource => {
  const installed: DesignSource = { folder: join(root, "node_modules", NAME) };
  const setting = SidecarConfig.read().designCheckout;
  if (!setting || Env.build.isDesignInstalled) return installed;
  const folder = expandHome(setting);
  const named = `designCheckout in ${SidecarConfig.file()} names ${folder}`;
  const fallback = (why: string): DesignSource => ({
    ...installed,
    note: `${named}, ${why}, so the build reads the installed ${NAME}`,
  });
  const manifest = Json.parse(Manifest, readTextSafe(join(folder, "package.json")));
  if (!manifest) return fallback(`which holds no ${NAME}`);
  const commit = /@cela\/design@[^#\s]+#([0-9a-f]{40})/.exec(readTextSafe(join(root, "pnpm-lock.yaml")) ?? "")?.[1];
  if (!commit) return fallback(`and pnpm-lock.yaml pins no commit of ${NAME} to check it against`);
  if (!holds({ folder, commit }))
    return fallback(`which does not hold ${shortSha(commit)}, the commit pnpm-lock.yaml pins`);
  return {
    folder,
    checkout: {
      aliases: aliasesOf(folder, manifest.exports),
      dedupe: Object.keys({ ...manifest.dependencies, ...manifest.peerDependencies }),
    },
    note: `the build reads ${NAME} from ${folder}, the designCheckout in ${SidecarConfig.file()}`,
  };
};

// A build that runs with this in its environment reads the installed package whatever the setting says.
const installedEnv = { SIDECAR_DESIGN_INSTALLED: "1" };

export const DesignCheckout = { pick, installedEnv };
