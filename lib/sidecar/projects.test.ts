import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { SidecarConfig } from "./config.ts";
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

    configure([]);
    assert.deepEqual(Projects.list(), []);
    assert.equal(Projects.problem(), undefined);
  } finally {
    delete process.env.CLAUDE_CONFIG_DIR;
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a broken config says so once in the log, and a write refuses to lose what it held", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "projects-"));
  process.env.CLAUDE_CONFIG_DIR = dir;
  const logged = t.mock.method(console, "error", () => undefined);
  try {
    mkdirSync(join(dir, "sidecar"), { recursive: true });
    const config = join(dir, "sidecar", "config.json");

    writeFileSync(config, JSON.stringify({ projects: [{ key: "acme", name: "", token: "AC", folder: "~/acme" }] }));
    assert.deepEqual(Projects.list(), []);
    assert.match(Projects.problem() ?? "", /projects list .* does not fit, 0\.name/);
    Projects.list();
    assert.equal(logged.mock.callCount(), 1);
    assert.match(String(logged.mock.calls[0]?.arguments[0]), /so there are no projects until it is fixed/);

    const half = '{ "surface": "web", "projects": [{ "key": "ac';
    writeFileSync(config, half);
    assert.deepEqual(Projects.list(), []);
    assert.match(Projects.problem() ?? "", /is not valid JSON/);
    assert.equal(logged.mock.callCount(), 2);
    assert.throws(() => SidecarConfig.write({ surface: "web" }), /so nothing was written to it/);
    assert.equal(readFileSync(config, "utf8"), half);

    writeFileSync(config, JSON.stringify({ user: "Sam" }));
    SidecarConfig.write({ surface: "web" });
    assert.deepEqual(SidecarConfig.read(), { user: "Sam", surface: "web" });
    assert.equal(SidecarConfig.user(), "Sam");
  } finally {
    delete process.env.CLAUDE_CONFIG_DIR;
    rmSync(dir, { recursive: true, force: true });
  }
});
