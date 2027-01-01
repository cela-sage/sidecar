import { ProjectLeadLooks } from "~~/server/utils/look/project-lead";
import { Projects } from "~~/server/utils/project";
import { MissingFolders } from "~~/server/utils/project/folder/missing";

export default defineNitroPlugin((nitro) => {
  Projects.adoptFolders();
  ProjectLeadLooks.settle();
  nitro.hooks.hook("close", MissingFolders.sweep.start());
});
