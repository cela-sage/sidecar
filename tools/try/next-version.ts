import { once } from "node:events";
import { createServer, type ServerResponse } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";
import z from "zod";
import type { AppRelease } from "../../shared/types/update.ts";

export interface OfferedVersion {
  version: string;
  /** Where the copy finds it. */
  site: string;
  stop: () => void;
}

const CHUNK = Buffer.alloc(1024 ** 2);
const CHUNKS = 238;
const PACE_MS = 60;

const Address = z.object({ port: z.number() });

const after = (version: string): string => {
  const [major = "0", minor = "0", patch = "0"] = version.split(".");
  return [major, minor, Number(patch) + 1].join(".");
};

const send = async (reply: ServerResponse): Promise<void> => {
  reply.writeHead(200, { "content-length": CHUNKS * CHUNK.length, "content-type": "application/zip" });
  for (let sent = 0; sent < CHUNKS && !reply.destroyed; sent += 1) {
    reply.write(CHUNK);
    await sleep(PACE_MS);
  }
  reply.end();
};

/** Offers a test copy a made-up version after its own, as big as a real one and slow enough to cancel. */
const offer = async (current: string): Promise<OfferedVersion> => {
  const version = after(current);
  const site = createServer((request, reply) => {
    if (!request.url?.endsWith(".json")) return void send(reply);
    const updateTo: AppRelease = {
      pub_date: new Date().toISOString(),
      sha256: "",
      size: CHUNKS * CHUNK.length,
      url: `${url}/Sidecar-${version}.zip`,
      version,
    };
    reply.setHeader("content-type", "application/json");
    reply.end(JSON.stringify({ currentRelease: version, releases: [{ updateTo, version }] }));
  }).listen(0, "localhost");
  await once(site, "listening");
  const url = `http://localhost:${Address.parse(site.address()).port}`;
  const stop = (): void => {
    site.close();
    site.closeAllConnections();
  };
  return { site: url, stop, version };
};

export const NextVersion = { offer };
