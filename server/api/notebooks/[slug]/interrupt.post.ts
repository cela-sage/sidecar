import { Notebooks } from "~~/server/utils/notebook";

export default defineEventHandler(async (event): Promise<void> =>
  Notebooks.runs.interrupt(await Notebooks.pathOf(event)),
);
