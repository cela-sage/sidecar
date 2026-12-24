import { ProjectLogo } from "~~/server/utils/project/logo";

export default defineEventHandler(async (event): Promise<{ path?: string }> => {
  const { folders } = await readValidatedBody(event, (raw) => ProjectLogo.Asked.parse(raw));
  return { path: await ProjectLogo.near(folders) };
});
