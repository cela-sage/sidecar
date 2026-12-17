import { Projects } from "~~/server/utils/project";

export default defineNitroPlugin(() => {
  Projects.adoptFolders();
});
