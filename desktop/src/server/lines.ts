import { get, type IncomingMessage } from "node:http";
import { createInterface } from "node:readline";
import { setTimeout as sleep } from "node:timers/promises";
import type { ZodType } from "zod";
import { Json } from "../../../lib/json.ts";
import { SidecarServer } from "../../../lib/server/address.ts";

const RETRY_MS = 2000;

export interface FollowOptions<T> {
  onLine: (line: T) => void;
  path: string;
  schema: ZodType<T>;
}

const opened = (path: string): Promise<IncomingMessage> =>
  new Promise((done, failed) => {
    get(`${SidecarServer.loopback}${path}`, done).on("error", failed);
  });

const hear = async <T>({ onLine, path, schema }: FollowOptions<T>): Promise<void> => {
  for await (const text of createInterface({ input: await opened(path) })) {
    const line = Json.parse(schema, text);
    if (line) onLine(line);
  }
};

/** Hears what the server says at a path for as long as the app runs, also with its window closed, and finds a restarted server again. */
const follow = async <T>(options: FollowOptions<T>): Promise<never> => {
  for (;;) {
    await hear(options).catch(() => undefined);
    await sleep(RETRY_MS);
  }
};

export const ServerLines = { follow };
