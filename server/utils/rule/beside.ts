import { basename, join } from "node:path";
import { readTextSafe } from "../../../lib/file.ts";
import type { RuleAddress } from "../../../lib/rule/store.ts";
import { configRoot, Sidecar } from "../../../lib/sidecar/paths.ts";
import type { RuleFile } from "../../../shared/types/project.ts";
import type { Project } from "../../../shared/types/workstream/state.ts";
import { GlobalConfig } from "../claude/global-config.ts";
import { Roles } from "../conversation/process/role.ts";

const yours = (): string[] => (GlobalConfig.isOn() ? [join(configRoot(), "CLAUDE.md")] : []);

const seatOf = ({ team }: Pick<RuleAddress, "team">): RuleFile => {
  const path = Roles.fileOf(team ? "IC" : "DL") ?? "";
  return { name: `The ${team ? "Individual Contributor" : "Domain Lead"} role`, path };
};

/** What an agent at this level loads beside Sidecar's rules: yours where it gets your global config, its seat's, and on a team each folder's own. */
const of = ({ folders }: Project, address: Pick<RuleAddress, "team">): RuleFile[] => {
  const inFolders = folders.map((one): RuleFile => ({
    name: `${basename(one)}/CLAUDE.md`,
    path: join(one, "CLAUDE.md"),
  }));
  const own = yours().map((path): RuleFile => ({ name: "Your CLAUDE.md", path }));
  const files = [...own, seatOf(address), ...(address.team ? inFolders : [])];
  return files.filter(({ path }) => path && readTextSafe(path)?.trim());
};

/** The characters every agent carries before any rule of a project. */
const chars = (): number => {
  let total = 0;
  for (const path of [...yours(), Roles.fileOf("DL"), join(Sidecar.root(), "rules", "sidecar.md")])
    total += path ? (readTextSafe(path)?.length ?? 0) : 0;
  return total;
};

export const RuleBeside = { chars, of };
