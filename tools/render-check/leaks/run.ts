import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline";
import { IsolatedServer } from "../support/server/isolated.ts";
import { StubModel } from "../support/claude/stub-model.ts";

const model = await StubModel.start();
const server = await IsolatedServer.start({ modelUrl: model.url });
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("CLAUDE")));
spawnSync(server.claude, ["--bg", "--name", "[Cela] IC leak", "--", "Reply with ok."], {
  cwd: server.cwd,
  env,
  timeout: 60_000,
});
console.log(JSON.stringify({ home: server.home, loopback: server.loopback }));

createInterface({ input: process.stdin }).on("line", async (line) => {
  if (line === "throw") throw new Error("a check that dies");
  if (line !== "close") return;
  await server.close();
  await server.close();
  model.close();
  process.exit(0);
});
