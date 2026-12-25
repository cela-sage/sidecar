import { HelperStore } from "~~/server/utils/helper/store";
import type { Helper } from "~~/shared/types/helper";

export default defineEventHandler((): Helper[] => HelperStore.all());
