import { db } from "~~/server/db";

export default defineNitroPlugin(() => {
  db();
});
