import { basename, join, relative } from "node:path";
import { readTextSafe } from "../../../lib/file.ts";
import type { RuleAddress } from "../../../lib/rule/store.ts";
import { configRoot } from "../../../lib/sidecar/paths.ts";
import type { RuleFile } from "../../../shared/types/project.ts";
import type { Project } from "../../../shared/types/workstream/state.ts";
import { Roles } from "../conversation/process/role.ts";
import { Profile } from "../person/profile.ts";
import { AboveRules } from "./above.ts";

const yours = (): string => join(configRoot(), "CLAUDE.md");

const seatOf = ({ team }: Pick<RuleAddress, "team">): RuleFile => {
  const path = Roles.fileOf(team ? "IC" : "DL") ?? "";
  return { name: `The ${team ? "Individual Contributor" : "Domain Lead"} role`, path };
};

const inFolder = (folder: string, path: string): RuleFile => ({
  name: join(basename(folder), relative(folder, path)),
  path,
});

const of = ({ folders }: Project, address: Pick<RuleAddress, "team">): RuleFile[] => {
  const above = AboveRules.files({ folders }).map(({ folder, path }) => inFolder(folder, path));
  const own = folders.map((one) => inFolder(one, join(one, "CLAUDE.md")));
  const files = [
    { name: "Your CLAUDE.md", path: yours() },
    { name: "Your sidecar.md", path: Profile.file() },
    ...above,
    ...own,
    seatOf(address),
  ];
  return files.filter(({ path }) => path && readTextSafe(path)?.trim());
};

export const RuleBeside = { of };
