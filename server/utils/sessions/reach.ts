import { writeFileSync } from "node:fs";
import type { FileContent, FileSave } from "../../../shared/types/files.ts";
import { isInside } from "../../../lib/files.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import { reviewEdited } from "../review/edited.ts";
import { originalOf } from "../review/ledger.ts";
import { cwdOf } from "../tree/index.ts";
import { filesOf, hashOf, readDisk, refusalOf } from "./files.ts";
import { Mentioned } from "./mentioned.ts";

const isInWorkspace = ({ key, path }: FileReach.At): boolean => {
  const root = cwdOf(key);
  return (!!root && isInside(root, path)) || filesOf({ key }).files.some((file) => file.path === path);
};

// What the conversation touched or what sits under its working directory, never an arbitrary file nor the sidecar's own.
const isReachable = (at: FileReach.At): boolean => {
  return !Sidecar.isPrivate(at.path) && isInWorkspace(at);
};

const isReadable = (at: FileReach.At): boolean => {
  if (Sidecar.isPrivate(at.path)) return false;
  return isInWorkspace(at) || Mentioned.has(at) || originalOf(at).kind !== "untracked";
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

const saveContent = ({ key, path, text, base }: FileReach.Save): FileSave => {
  if (!isReachable({ key, path })) return { saved: false, reason: "not-touched" };
  const reply = writeOver({ path, text, base });
  if (reply.saved) reviewEdited.emit(key);
  return reply;
};

export const FileReach = { contentOf, isReachable, isReadable, saveContent };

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
