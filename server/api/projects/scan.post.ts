import { ProjectScan } from "~~/server/utils/project-scan";
import type { FolderScan } from "~~/shared/types/project-proposal";

export default defineEventHandler(async (event): Promise<FolderScan[]> => {
  const asked = await readValidatedBody(event, (raw) => ProjectScan.Asked.parse(raw));
  return ProjectScan.of(asked);
});
