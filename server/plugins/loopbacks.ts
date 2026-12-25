import { lookup } from "node:dns/promises";
import { createServer } from "node:http";
import nodeAdapter from "crossws/adapters/node";
import { Env } from "~~/lib/env.ts";

const LOOPBACKS = ["127.0.0.1", "::1"];

// Nitro listens on the one address its host resolves to, which left the other loopback on Sidecar's port free for any process.
export default defineNitroPlugin(async (nitroApp) => {
  const { host, port } = Env.server;
  if (import.meta.dev || !host || !port) return;
  const { address } = await lookup(host);
  if (!LOOPBACKS.includes(address)) return;
  for (const loopback of LOOPBACKS.filter((other) => other !== address)) {
    const server = createServer(toNodeListener(nitroApp.h3App));
    server.on("upgrade", nodeAdapter(nitroApp.h3App.websocket).handleUpgrade);
    server.once("error", (error) => {
      console.error(`[server] Sidecar could not also listen on ${loopback} port ${port}, so it exits:`, error);
      process.exit(1);
    });
    server.listen({ host: loopback, port });
    nitroApp.hooks.hook("close", () => void server.close());
  }
});
