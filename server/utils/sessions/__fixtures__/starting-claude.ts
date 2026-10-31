#!/usr/bin/env -S node --experimental-strip-types
import { appendFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const args = process.argv.slice(2);
const { START_LOG = "", START_HOME = "", START_PID = "" } = process.env;

if (args[0] !== "--bg") {
  console.log("[]");
} else {
  appendFileSync(START_LOG, `${JSON.stringify({ args, cwd: process.cwd() })}\n`);
  if (START_HOME) {
    const name = args[args.indexOf("--name") + 1];
    const entry = { pid: Number(START_PID), sessionId: "aabbccdd-1111-2222-3333-444444444444", name, cwd: process.cwd() };
    writeFileSync(join(START_HOME, "sessions", "aabbccdd.json"), JSON.stringify({ ...entry, updatedAt: Date.now() }));
  }
  console.log("backgrounded aabbccdd");
}
