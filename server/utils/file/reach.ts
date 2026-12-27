import { writeFileSync } from "node:fs";
import type { FileContent, FileSave } from "../../../shared/types/file.ts";
import { isInside } from "../../../lib/file.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import { Originals } from "../attachment/original.ts";
import { reviewEdited } from "../review/edited.ts";
import { ReviewKeep } from "../review/keep/index.ts";
import { ReviewShown } from "../review/snapshot.ts";
import { shownFolderOf } from "./tree.ts";
import { filesOf, hashOf, readDisk, refusalOf } from "./touched.ts";
import { Mentioned } from "./mention.ts";

const isInWorkspace = ({ key, path }: FileReach.At): boolean => {
  const root = shownFolderOf(key);
  return (!!root && isInside(root, path)) || filesOf({ key }).files.some((file) => file.path === path);
};

// What the conversation touched or what sits under its working directory, never an arbitrary file nor Sidecar's own.
const isReachable = (at: FileReach.At): boolean => {
  return !Sidecar.isPrivate(at.path) && isInWorkspace(at);
};

const isReadable = (at: FileReach.At): boolean => {
  if (Sidecar.isPrivate(at.path)) return false;
  return Originals.has(at.path) || isInWorkspace(at) || Mentioned.has(at) || ReviewShown.isTracked(at);
};

const contentOf = ({ key, path }: FileReach.At): FileContent => {
  return isReadable({ key, path }) ? readDisk(path) : { path, reason: "not-touched" };
};

const writeOver = ({ path, text, base }: Omit<FileReach.Save, "key">): FileSave => {
  const refusal = refusalOf({ path, base });
  if (refusal) return refusal;
  writeFileSync(path, text);
  return { saved: true, hash: hashOf(text) };
};

const adopt = async ({ key, path }: FileReach.At): Promise<void> => {
  const session = ReviewKeep.sessionOf(key);
  if (session) await ReviewKeep.adopt({ session, path });
  reviewEdited.emit(key);
};

const saveContent = ({ key, path, text, base }: FileReach.Save): FileSave => {
  if (!isReachable({ key, path })) return { saved: false, reason: "not-touched" };
  const reply = writeOver({ path, text, base });
  if (reply.saved)
    void adopt({ key, path }).catch((error: unknown) =>
      console.error(`[review] a save of ${path} was not read`, error),
    );
  return reply;
};

export const FileReach = { contentOf, isReadable, saveContent };

export namespace FileReach {
  export interface At {
    key: string;
    path: string;
  }

  export interface Save extends At {
    text: string;
    base: string;
  }
}
