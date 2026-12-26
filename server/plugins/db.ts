import { sweepEvery } from "~~/lib/sidecar/paths.ts";
import { db } from "~~/server/db";
import * as Events from "~~/server/db/events.ts";

const FORGET_MS = 24 * 60 * 60_000;

const forget = (): void => {
  try {
    Events.forget();
  } catch (error) {
    console.error("[events] could not delete the old ones", error);
  }
};

export default defineNitroPlugin((nitro) => {
  db();
  forget();
  nitro.hooks.hook("close", sweepEvery(FORGET_MS, forget));
});
