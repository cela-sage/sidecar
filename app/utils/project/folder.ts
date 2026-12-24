import type { FolderScan } from "~~/shared/types/project";

export type FolderIssue = "gone" | "taken";

const issueOf = ({ exists, heldBy }: FolderScan): FolderIssue | undefined => {
  if (!exists) return "gone";
  return heldBy ? "taken" : undefined;
};

const noteOf = ({ exists, heldBy }: FolderScan): string | undefined => {
  if (!exists) return "This folder is gone. It may have moved.";
  return heldBy ? `Already in ${heldBy.name}, and a folder belongs to one project.` : undefined;
};

export const DraftFolders = { issueOf, noteOf };
