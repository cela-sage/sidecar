import { db } from "~~/server/db";
import { OldStates } from "~~/server/utils/tasks/old-states";

export default defineNitroPlugin(() => {
  db();
  OldStates.move();
});
