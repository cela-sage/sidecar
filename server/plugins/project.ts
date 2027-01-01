import { ProjectLeadLooks } from "~~/server/utils/look/project-lead";
import { Projects } from "~~/server/utils/project";
import { MissingFolders } from "~~/server/utils/project/folder/missing";
import { FolderAsks } from "~~/server/utils/project/folder/trust";

export default defineNitroPlugin((nitro) => {
  Projects.adoptFolders();
  ProjectLeadLooks.settle();
  nitro.hooks.hook("close", MissingFolders.sweep.start());
  nitro.hooks.hook("close", FolderAsks.start());
});
