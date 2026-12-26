import { basename, join } from "node:path";
import { readTextSafe } from "../../../lib/file.ts";
import type { RuleAddress } from "../../../lib/rule/store.ts";
import { configRoot } from "../../../lib/sidecar/paths.ts";
import type { RuleFile } from "../../../shared/types/project.ts";
import type { Project } from "../../../shared/types/workstream/state.ts";
import { Roles } from "../conversation/process/role.ts";

const yours = (): string => join(configRoot(), "CLAUDE.md");

const seatOf = ({ team }: Pick<RuleAddress, "team">): RuleFile => {
  const path = Roles.fileOf(team ? "IC" : "DL") ?? "";
  return { name: `The ${team ? "Individual Contributor" : "Domain Lead"} role`, path };
};

/** What an agent at this level loads beside Sidecar's rules: yours, its seat's, and on a team each folder's own. */
const of = ({ folders }: Project, address: Pick<RuleAddress, "team">): RuleFile[] => {
  const inFolders = folders.map((one): RuleFile => ({
    name: `${basename(one)}/CLAUDE.md`,
    path: join(one, "CLAUDE.md"),
  }));
  const files = [{ name: "Your CLAUDE.md", path: yours() }, seatOf(address), ...(address.team ? inFolders : [])];
  return files.filter(({ path }) => path && readTextSafe(path)?.trim());
};

export const RuleBeside = { of };
