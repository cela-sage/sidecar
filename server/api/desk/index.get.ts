import { Desk } from "~~/server/utils/desk";
import { TaskFiles } from "~~/server/utils/workstream/file";
import type { DeskTriage } from "~~/shared/types/desk";

export default defineEventHandler((): DeskTriage => ({ asks: Desk.asks(TaskFiles.all()) }));
