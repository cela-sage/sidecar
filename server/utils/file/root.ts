import { CodeKeys } from "../../../shared/utils/code.ts";
import { CodeTrees } from "../code/trees.ts";
import { shownFolderOf } from "./tree.ts";

const of = (key: string): string[] => {
  if (CodeKeys.projectOf(key)) return CodeTrees.rootsOf(key);
  const folder = shownFolderOf(key);
  return folder ? [folder] : [];
};

export const FileRoots = { of };
