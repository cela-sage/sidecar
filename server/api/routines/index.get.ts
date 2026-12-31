import { Coming } from "~~/server/utils/routine";
import type { ComingUp } from "~~/shared/types/routine";

export default defineEventHandler((): ComingUp => Coming.all());
