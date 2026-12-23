import { ProjectProposals } from "~~/server/utils/project/proposal";

export default defineEventHandler((event): void => {
  ProjectProposals.stop(getRouterParam(event, "id") ?? "");
  setResponseStatus(event, 204);
});
