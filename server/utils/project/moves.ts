import { existsSync } from "node:fs";
import z from "zod";
import { type FolderMove, ProjectFolders } from "../../../shared/utils/project/folders.ts";
import { Documents } from "../../db/documents.ts";

const KIND = "folder-move";

const all = (): FolderMove[] => Documents.all(KIND, z.string()).map(({ key, value }) => ({ from: key, to: value }));

const put = ({ from, to }: FolderMove): void => Documents.put({ kind: KIND, key: from, value: to });

/** Keeps where a project's folder went, and has every earlier move that led to it lead to its new place. */
const note = (move: FolderMove): void => {
  for (const { from, to } of all()) put({ from, to: ProjectFolders.moved(to, move) });
  put(move);
  Documents.drop(KIND, move.to);
};

/** Where `path` is now, when it was in a folder that moved. */
const placeOf = (path: string): string | undefined => {
  const move = all().find(({ from }) => ProjectFolders.isWithin(path, from));
  const now = move && ProjectFolders.moved(path, move);
  return now && existsSync(now) ? now : undefined;
};

export const FolderMoves = { note, placeOf };
