import { home } from "./home.ts";
import assert from "node:assert/strict";
import { chmodSync, existsSync, mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { before, describe, mock, test } from "node:test";

// The first reads what a Nuxt build writes, the second is built for one machine, and the third imports a package's
// TypeScript, which Node won't run.
mock.module(new URL("../server/utils/log/setup.ts", import.meta.url).href, { namedExports: { SetupLog: {} } });
mock.module("node-pty", { namedExports: { spawn: undefined } });
mock.module(new URL("../server/utils/markdown/render.ts", import.meta.url).href, {
  namedExports: { bodyOf: undefined },
});

const { readTextSafe } = await import("../lib/file.ts");
const { Git } = await import("../lib/git.ts");
const { SidecarLinks } = await import("../lib/sidecar/links.ts");
const { Uninstall } = await import("../lib/sidecar/uninstall.ts");
const { folderSlug } = await import("../server/utils/conversation/list/paths.ts");
const { Seating } = await import("../server/utils/team/seating.ts");
const { UninstallAgents } = await import("../server/utils/uninstall/agents.ts");
const { UninstallLast } = await import("../server/utils/uninstall/end.ts");
const { UninstallSteps } = await import("../server/utils/uninstall/index.ts");
const { WorktreeBook } = await import("../server/utils/worktree/book.ts");

const at = (...path: string[]): string => join(home, ...path);

const put = (path: string, text = "kept"): string => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
  return path;
};

const AGENT = "a9e27000";
const MINE = "31e70000";
const ID = "-0000-4000-8000-000000000000";
const maps = at("code", "maps");
const myTree = at("code", "maps-mine");
const sidecar = at(".claude", "sidecar");
const scratch = at(".claude", "jobs", AGENT, "tmp");

const jobOf = (key: string): string => at(".claude", "jobs", key, "state.json");
const chatOf = (key: string, folder: string): string =>
  at(".claude", "projects", folderSlug(folder), `${key}${ID}.jsonl`);
const treeOf = (name: string): string => join(maps, ".claude", "worktrees", name);

const repository = async (dir: string): Promise<void> => {
  mkdirSync(dir, { recursive: true });
  await Git.read(dir, "init", "-b", "main");
  await commit(dir, "first.md");
};

const commit = async (dir: string, name: string): Promise<void> => {
  put(join(dir, name));
  await Git.read(dir, "add", name);
  await Git.read(dir, "commit", "-m", name);
};

const seedRepository = async (): Promise<void> => {
  put(at(".gitconfig"), "[user]\nname = Ada\nemail = ada@example.com\n");
  put(join(maps, ".gitignore"), ".claude\n");
  await Git.read(maps, "init", "-b", "main");
  await commit(maps, "map.md");
  await Git.read(maps, "worktree", "add", "-b", "mine", myTree);
  put(join(myTree, "unsaved.md"));
};

const seedAgent = async (): Promise<void> => {
  put(jobOf(AGENT), JSON.stringify({ sessionId: `${AGENT}${ID}` }));
  Seating.sit(AGENT, { project: "maps", role: "IC" });
  await Git.read(maps, "worktree", "add", "-b", "route", join(scratch, "route"));
  await commit(join(scratch, "route"), "route.md");
  symlinkSync(maps, join(scratch, "maps"));
  symlinkSync(myTree, join(scratch, "maps-mine"));
  for (const name of ["clean", "changed", "loose"]) {
    await Git.read(maps, "worktree", "add", "-b", name, treeOf(name));
    await WorktreeBook.note({ key: AGENT, root: treeOf(name) });
  }
  put(join(treeOf("changed"), "unsaved.md"));
  await Git.read(treeOf("loose"), "checkout", "--detach");
  await commit(treeOf("loose"), "loose.md");
};

const seedClaude = (): void => {
  chmodSync(put(at("bin", "claude"), "#!/bin/sh\necho '[]'\n"), 0o755);
  put(jobOf(MINE), JSON.stringify({ sessionId: `${MINE}${ID}` }));
  put(chatOf(AGENT, maps));
  put(chatOf(MINE, maps));
  put(chatOf(MINE, at(".claude", "sidecar-backups")));
  put(chatOf(MINE, join(sidecar, "projects", "maps")));
  const trusted = [maps, join(sidecar, "projects")].map((dir) => [dir, { hasTrustDialogAccepted: true }]);
  put(at(".claude.json"), JSON.stringify({ projects: Object.fromEntries(trusted), theme: "dark" }));
};

before(async () => {
  await seedRepository();
  await seedAgent();
  seedClaude();
});

test("only the user can start it, with their Touch ID", async () => {
  await assert.rejects(async () => UninstallSteps.plan({ session: AGENT }), /in their own terminal/);
  await assert.rejects(UninstallSteps.ask({ isAppKept: true, session: AGENT }), /in their own terminal/);
  await assert.rejects(UninstallSteps.agent({ key: AGENT, pass: "made up" }), /Touch ID/);
  await assert.rejects(UninstallSteps.end({ pass: "made up" }), /Touch ID/);
  assert.ok(existsSync(jobOf(AGENT)));
});

test("a Sidecar on trial leaves the real one alone", async () => {
  await assert.rejects(UninstallSteps.ask({ isAppKept: false, session: "" }), /trial/);
});

test("a conversation of the user's own is not taken for an agent", async () => {
  await assert.rejects(UninstallAgents.remove(MINE), /not one of Sidecar's agents/);
  assert.ok(existsSync(jobOf(MINE)));
});

describe("work saved nowhere else", () => {
  const history = join("sidecar", "versions", "0b5e55ed", "tree");

  test("is told by folder, and Sidecar's own histories are not", async () => {
    for (const dir of [at(".claude", history), join(scratch, "try", history), join(scratch, "idea")])
      await repository(dir);
    assert.deepEqual(await UninstallAgents.unsaved(), []);
    assert.deepEqual(await UninstallAgents.unsaved(AGENT), [`${AGENT}: 1 unpushed commit in idea`]);
  });

  test("is told as a number for an agent with many such folders", async () => {
    for (const name of ["one", "two", "three"]) await repository(join(scratch, name));
    assert.deepEqual(await UninstallAgents.unsaved(AGENT), [`${AGENT}: unsaved work in 4 folders`]);
  });
});

describe("once Sidecar's agents and chats are gone", () => {
  let worktrees: string[] = [];

  before(async () => {
    await UninstallAgents.remove(AGENT);
    ({ worktrees } = await UninstallLast.run());
  });

  test("nothing of theirs is left", () => {
    const gone = [jobOf(AGENT), scratch, chatOf(AGENT, maps), chatOf(MINE, join(sidecar, "projects", "maps"))];
    assert.deepEqual([...gone, treeOf("clean")].filter(existsSync), []);
  });

  test("the user's own conversations and the chats of the backups stay", () => {
    const kept = [jobOf(MINE), chatOf(MINE, maps), chatOf(MINE, at(".claude", "sidecar-backups"))];
    assert.deepEqual(kept.filter(existsSync), kept);
  });

  test("the user's code stays, also where an agent's scratch linked to it", async () => {
    assert.ok(existsSync(join(maps, "map.md")));
    assert.ok(existsSync(join(myTree, "unsaved.md")));
    assert.ok(await Git.holds(maps, "cat-file", "-e", "route:route.md"));
    assert.ok(!(await Git.read(maps, "worktree", "list")).includes(scratch));
  });

  test("a worktree with work saved nowhere else stays, and is told", () => {
    assert.ok(existsSync(join(treeOf("changed"), "unsaved.md")));
    assert.ok(existsSync(join(treeOf("loose"), "loose.md")));
    assert.deepEqual(worktrees.toSorted(), [
      "~/code/maps/.claude/worktrees/changed",
      "~/code/maps/.claude/worktrees/loose",
    ]);
  });

  test("the folders the user trusts and the rest of Claude Code's settings stay", () => {
    assert.deepEqual(JSON.parse(readTextSafe(at(".claude.json")) ?? ""), {
      projects: { [maps]: { hasTrustDialogAccepted: true } },
      theme: "dark",
    });
  });
});

const command = at(".local", "bin", "sidecar");
const plugin = at(".claude", "skills", "sidecar");

test("of the user's Library only Sidecar's own files go", () => {
  const preferences = at("Library", "Preferences");
  const own = put(join(preferences, "local.sidecar.desktop.plist"));
  for (const name of ["com.apple.sidecar.display.plist", "local.sidecar.desktopper.plist"])
    put(join(preferences, name));
  put(at(".claude", "sidecar-backups", "sidecar.db"));
  assert.deepEqual(Uninstall.files(), [at(".claude", "sidecar"), at("Library", "Application Support", "Sidecar"), own]);
});

test("the plugin link and the command go, and the checkout behind the link stays", () => {
  const checkout = at("code", "sidecar");
  mkdirSync(checkout, { recursive: true });
  SidecarLinks.lay(checkout);
  assert.ok(existsSync(command) && existsSync(plugin));
  SidecarLinks.remove();
  assert.deepEqual([existsSync(command), existsSync(plugin), existsSync(checkout)], [false, false, true]);
});

test("a command and a skill of the user's own with that name stay", () => {
  put(command, "#!/bin/sh\necho mine\n");
  put(join(plugin, "SKILL.md"));
  SidecarLinks.remove();
  assert.ok(existsSync(command) && existsSync(join(plugin, "SKILL.md")));
});
