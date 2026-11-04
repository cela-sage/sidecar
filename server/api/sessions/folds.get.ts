import { Folds } from "~~/server/utils/sessions/folds";

export default defineEventHandler((): Record<string, string[]> => Folds.snapshot());
