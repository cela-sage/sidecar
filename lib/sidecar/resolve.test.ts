import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { ArtifactLists } from "./lists.ts";
import { Resolve } from "./resolve.ts";

const tmp = realpathSync(mkdtempSync(join(tmpdir(), "sidecar-resolve-")));
const artifacts = join(tmp, "artifacts");
process.env.CLAUDE_CONFIG_DIR = join(tmp, "config");
process.env.NOTES_ARTIFACTS = artifacts;
const SESSION = "a1b2c3d4";

const world = ({ recorded, files }: { recorded: string[]; files: string[] }): void => {
  rmSync(tmp, { recursive: true, force: true });
  for (const name of files) {
    mkdirSync(dirname(join(artifacts, name)), { recursive: true });
    writeFileSync(join(artifacts, name), "");
  }
  for (const slug of recorded) ArtifactLists.record(slug, SESSION);
};

test("an exact slug beats a prefix hit in the recorded pool", () => {
  world({ recorded: ["x-specimen"], files: ["x-specimen.html", "x.md"] });
  assert.equal(Resolve.path("x", SESSION), join(artifacts, "x.md"));
});

test("the recorded pool still comes first when only a prefix matches", () => {
  world({ recorded: ["y-recorded"], files: ["y-recorded.html", "y-other.md"] });
  assert.equal(Resolve.path("y", SESSION), join(artifacts, "y-recorded.html"));
});
