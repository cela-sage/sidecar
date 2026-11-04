import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { createServer, type Server as Http } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { Sidecar } from "../lib/sidecar/paths.ts";

const HOME = mkdtempSync(join(tmpdir(), "sidecar-server-"));
const SERVER = join(dirname(dirname(fileURLToPath(import.meta.url))), ".output", "server", "index.mjs");

const freePort = (): Promise<number> =>
  new Promise((done) => {
    const probe = createServer();
    probe.listen(0, "localhost", () => {
      const address = probe.address();
      probe.close(() => done(typeof address === "object" && address ? address.port : 0));
    });
  });

const PORT = await freePort();
process.env.CLAUDE_CONFIG_DIR = HOME;
process.env.SIDECAR_URL = `http://localhost:${PORT}`;
const { Server } = await import("./server.ts");

const held = (): boolean => existsSync(join(Sidecar.home(), "server.held"));

let stranger: Http | undefined;
let busy: ChildProcess | undefined;

before(() => {
  process.env.CLAUDE_CONFIG_DIR = HOME;
});
after(() => {
  stranger?.close();
  busy?.kill();
  rmSync(HOME, { recursive: true, force: true });
});

test("a port held by something that is not the sidecar stays, and the hold on the sidecar is let go", async () => {
  stranger = createServer((_, reply) => reply.end(JSON.stringify({ name: "Other" })));
  await new Promise<void>((done) => stranger?.listen(PORT, "localhost", done));
  try {
    assert.equal(await Server.stop(), 1);
    assert.equal(held(), false);
    assert.equal((await fetch(`http://localhost:${PORT}/manifest.webmanifest`)).ok, true);
  } finally {
    await new Promise((done) => stranger?.close(done));
    stranger = undefined;
  }
});

test("a sidecar too busy to answer is still the sidecar, and stopping it works", async () => {
  busy = spawn(
    process.execPath,
    ["-e", `require("node:net").createServer(() => {}).listen(${PORT}, "localhost", () => console.log("up"))`, SERVER],
    { stdio: ["ignore", "pipe", "ignore"] },
  );
  await new Promise((done) => busy?.stdout?.once("data", done));
  const gone = new Promise((done) => busy?.once("exit", done));
  assert.equal(await Server.stop(), 0);
  assert.equal(held(), true);
  await gone;
});
