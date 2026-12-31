import { existsSync } from "node:fs";
import { arch, homedir, release, type, userInfo } from "node:os";
import { basename, join } from "node:path";
import { compact, uniqBy } from "es-toolkit";
import { isDir, listDir } from "../../../lib/file.ts";
import { Git } from "../../../lib/git.ts";
import type { Project } from "../../../shared/types/workstream/state.ts";
import { ProjectFolders } from "../../../shared/utils/project/folders.ts";
import { When } from "../../../shared/utils/when.ts";
import { Profile } from "../person/profile.ts";
import { Projects } from "../project/index.ts";
import { RunConfigs } from "../run/configs.ts";
import { SuggestionHistory } from "./history.ts";
import type { SuggestionPlace } from "./prompt.ts";

export interface Exchange {
  command: string;
  request: string;
}

export interface SuggestionKnown extends SuggestionPlace {
  seen: string[];
  before?: Exchange;
}

interface Place {
  name: string;
  path: string;
}

const HOME_FOLDERS = ["Desktop", "Documents", "Downloads"];
const MOST_FOLDERS = 40;

const foldersIn = (folder: string): string[] =>
  listDir(folder).filter((name) => !name.startsWith(".") && isDir(join(folder, name)));

const reposIn = (folder: string): Place[] =>
  foldersIn(folder)
    .map((name) => ({ name, path: join(folder, name) }))
    .filter(({ path }) => existsSync(join(path, ".git")));

const placesOf = ({ folders, name }: Project): Place[] => [
  ...folders.map((path, at) => ({ name: at ? basename(path) : name, path })),
  ...folders.flatMap(reposIn),
];

const places = (projects: Project[]): string => {
  const home = HOME_FOLDERS.map((name) => ({ name, path: join(homedir(), name) })).filter(({ path }) => isDir(path));
  const all = uniqBy([...home, ...projects.flatMap(placesOf)], ({ path }) => path);
  return all.map(({ name, path }) => `${name} = ${path}`).join("\n");
};

const here = async (folder: string): Promise<string> => {
  const [root, branch] = await Promise.all([
    Git.ask(folder, "rev-parse", "--show-toplevel"),
    Git.ask(folder, "branch", "--show-current"),
  ]);
  const inside = foldersIn(folder).slice(0, MOST_FOLDERS);
  return compact([
    folder,
    root && `In the git repository ${root}${branch ? `, on the branch ${branch}` : ""}`,
    inside.length && `Folders in it: ${inside.join(", ")}`,
  ]).join("\n");
};

const runs = (folder: string, project?: Project): string => {
  const own = project ? RunConfigs.groupsOf(project).filter(({ source }) => source === "assistant") : [];
  const all = [...RunConfigs.near(folder), ...own.flatMap(({ configs }) => configs)];
  return all.map((one) => `${one.name}: ${one.command}, in ${one.folder}`).join("\n");
};

const last = ({ command, request }: Exchange): string =>
  `They asked: ${request}\nYou answered: ${command}\nWords that only make sense as a follow-up, such as "now go back" or "the same for all of them", change that answer.`;

const of = async ({ before, folder, seen, shell }: SuggestionKnown): Promise<string> => {
  const projects = Projects.list();
  const sections = {
    Now: When.full(),
    "This machine": `${userInfo().username}, ${shell} on ${type()} ${release()} ${arch()}`,
    "Where the terminal stands": await here(folder),
    "Places by name": places(projects),
    "What this project runs": runs(folder, ProjectFolders.holding(projects, folder)),
    "What the user always, never or rather does": Profile.read().text,
    "The exchange just before this one": before && last(before),
    "Entered in this terminal lately, each after its prompt, oldest first": SuggestionHistory.told(seen).join("\n"),
  };
  return Object.entries(sections)
    .flatMap(([title, text]) => (text ? [`## ${title}\n${text}`] : []))
    .join("\n\n");
};

export const SuggestionContext = { of };
