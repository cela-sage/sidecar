import { Projects } from "~~/server/utils/project";
import type { Project } from "~~/shared/types/workstream/state";

export default defineEventHandler((): Project[] => Projects.list());
