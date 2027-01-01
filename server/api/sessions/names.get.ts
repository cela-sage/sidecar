import { Faces } from "~~/server/utils/conversation/list/avatar";

export default defineEventHandler((): Record<string, string> => Faces.names());
