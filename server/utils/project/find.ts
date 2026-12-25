import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { uniq } from "es-toolkit";
import z from "zod";
import { isDir } from "../../../lib/file.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { ProjectEdit } from "./edit.ts";
import { Projects } from "./index.ts";

const Asked = z.object({ folders: z.array(ProjectEdit.Path).max(64), text: z.string().trim().min(1).max(200) });

type Asked = z.infer<typeof Asked>;

const FILLER = new Set([
  "a",
  "add",
  "and",
  "call",
  "called",
  "directory",
  "find",
  "folder",
  "for",
  "in",
  "me",
  "my",
  "named",
  "our",
  "please",
  "repo",
  "the",
]);

const wordsOf = (text: string): string[] =>
  text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word && !FILLER.has(word));

const foldersIn = (parent: string): string[] =>
  readdirSync(parent)
    .filter((name) => !name.startsWith("."))
    .map((name) => join(parent, name))
    .filter(isDir);

/** The folders beside the ones the user already gave Sidecar, since a look anywhere else makes macOS ask for permission. */
const beside = (folders: string[]): string[] => {
  const known = [...folders, ...Projects.list().flatMap((one) => one.folders)];
  const parents = uniq(known.map(dirname)).filter(isDir);
  return parents.flatMap(foldersIn).filter((path) => !folders.includes(path));
};

const near = ({ folders, text }: Asked): string => {
  const words = wordsOf(text);
  const hits = beside(folders).filter((path) =>
    words.every((word) =>
      wordsOf(path.slice(dirname(path).length))
        .join("")
        .includes(word),
    ),
  );
  const [found] = hits.toSorted((one, other) => one.length - other.length);
  if (words.length && found) return found;
  throw new Refusal(
    `No folder like ${words.join(" ") || "that"} is beside the ones here. Pick it with Add a folder.`,
    2,
  );
};

export const ProjectFind = { Asked, beside, near };
