import { DefaultModel } from "~~/server/utils/sessions/default-model";

export default defineEventHandler(() => DefaultModel.held());
