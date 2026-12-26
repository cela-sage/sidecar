import { Projects } from "~~/server/utils/project";
import { MissingFolders } from "~~/server/utils/project/missing";

export default defineNitroPlugin((nitro) => {
  Projects.adoptFolders();
  nitro.hooks.hook("close", MissingFolders.sweep.start());
});
