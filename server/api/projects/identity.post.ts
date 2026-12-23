import { ProjectIdentities, type ProjectIdentity } from "~~/server/utils/project/identity";

export default defineEventHandler(async (event): Promise<ProjectIdentity> => {
  const asked = await readValidatedBody(event, (raw) => ProjectIdentities.Asked.parse(raw));
  return ProjectIdentities.ask(asked);
});
