import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { Projects } from "./projects.ts";

test("projects come from the config with ~ expanded, and there are none when it holds no well formed list", () => {
  const dir = mkdtempSync(join(tmpdir(), "projects-"));
  process.env.CLAUDE_CONFIG_DIR = dir;
  try {
    mkdirSync(join(dir, "sidecar"), { recursive: true });
    const configure = (projects: unknown) =>
      writeFileSync(join(dir, "sidecar", "config.json"), JSON.stringify({ projects }));

    assert.deepEqual(Projects.list(), []);

    configure([{ key: "acme", name: "Acme", token: "AC", folder: "~/acme", image: "~/acme/logo.png" }]);
    assert.deepEqual(Projects.list(), [
      {
        key: "acme",
        name: "Acme",
        token: "AC",
        folder: join(homedir(), "acme"),
        image: join(homedir(), "acme/logo.png"),
      },
    ]);

    configure([{ key: "acme", name: "", token: "AC", folder: "~/acme" }]);
    assert.deepEqual(Projects.list(), []);
    configure([]);
    assert.deepEqual(Projects.list(), []);
  } finally {
    delete process.env.CLAUDE_CONFIG_DIR;
    rmSync(dir, { recursive: true, force: true });
  }
});
