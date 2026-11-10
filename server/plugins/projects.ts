import { Projects } from "~~/server/utils/projects";

export default defineNitroPlugin(() => {
  Projects.adoptFolders();
});
