import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { SessionCommand } from "../types/command.ts";
import { SlashCommand } from "./slash-command.ts";

test("a slash and a name open a command, and the rest of the text is its arguments", () => {
  assert.deepEqual(SlashCommand.parse("/compact"), { name: "compact", args: "" });
  assert.deepEqual(SlashCommand.parse("  /mode:ic  new glass\nfor the nav "), {
    name: "mode:ic",
    args: "new glass\nfor the nav",
  });
  assert.equal(SlashCommand.line({ name: "style", args: "edu" }), "/style edu");
  assert.equal(SlashCommand.line({ name: "compact", args: "" }), "/compact");
});

test("a path or a slash later in the text is a message", () => {
  assert.equal(SlashCommand.parse("/Users/me/Notes"), undefined);
  assert.equal(SlashCommand.parse("//comment"), undefined);
  assert.equal(SlashCommand.parse("run /compact when it gets long"), undefined);
  assert.equal(SlashCommand.parse("/"), undefined);
});

test("the menu opens on a lone slash and closes once a space or a second slash follows", () => {
  assert.deepEqual(SlashCommand.typing("/"), { query: "" });
  assert.deepEqual(SlashCommand.typing("/mode:i"), { query: "mode:i" });
  assert.equal(SlashCommand.typing("/compact "), undefined);
  assert.equal(SlashCommand.typing("/Users/me"), undefined);
  assert.equal(SlashCommand.typing("say /compact"), undefined);
});

test("typing after the slash lists the names that start with it first, then the ones that contain it", () => {
  const list = ["batch", "decode", "compact", "context"].map((name) => ({
    name,
    description: "",
    source: "builtin" as const,
  }));
  assert.deepEqual(
    SlashCommand.matching(list, "co").map((one) => one.name),
    ["compact", "context", "decode"],
  );
  assert.deepEqual(
    SlashCommand.matching(list, "").map((one) => one.name),
    ["batch", "decode", "compact", "context"],
  );
  assert.deepEqual(SlashCommand.matching(list, "zz"), []);
});

test("a row says where its command comes from, and a builtin says nothing", () => {
  assert.equal(SlashCommand.tagOf({ source: "builtin" }), undefined);
  assert.equal(SlashCommand.tagOf({ source: "user" }), "user");
  assert.equal(SlashCommand.tagOf({ source: "mcp" }), "mcp");
  assert.equal(SlashCommand.tagOf({ source: "plugin", plugin: "mode" }), "mode");
  assert.equal(SlashCommand.tagOf({ source: "plugin" }), "plugin");
});

const row = (name: string, aliases?: string[]): SessionCommand => ({
  name,
  description: "",
  source: "builtin",
  ...(aliases ? { aliases } : {}),
});

test("the menu is Claude Code's commands then the sidecar's, which the tag tells apart", () => {
  const menu = SlashCommand.menu([row("compact")]);
  assert.deepEqual(
    menu.map((one) => one.name),
    ["compact", "spawn", "offline", "online", "invite", "uninvite"],
  );
  assert.deepEqual(
    menu.map((one) => SlashCommand.tagOf(one)),
    [undefined, "sidecar", "sidecar", "sidecar", "sidecar", "sidecar"],
  );
});

test("a name Claude Code lists or answers to stays Claude Code's", () => {
  const claude = [row("spawn"), row("usage", ["online"])];
  assert.deepEqual(
    SlashCommand.menu(claude).map((one) => one.name),
    ["spawn", "usage", "offline", "invite", "uninvite"],
  );
  assert.deepEqual(
    ["spawn", "online", "offline", "compact"].map((name) => SlashCommand.sidecarOf(claude, { name, args: "@Eva" })),
    [undefined, undefined, { name: "offline", args: "@Eva" }, undefined],
  );
});

test("no sidecar command takes a name from the builtins of the real command lists", () => {
  const file = new URL("./__fixtures__/claude-builtins.json", import.meta.url);
  const builtins: string[] = JSON.parse(readFileSync(file, "utf8"));
  assert.ok(builtins.includes("resume") && builtins.includes("clear"));
  const menu = SlashCommand.menu(builtins.map((name) => row(name)));
  assert.deepEqual(
    menu.filter((one) => one.source === "sidecar").map((one) => one.name),
    ["spawn", "offline", "online", "invite", "uninvite"],
  );
});

test("the sidecar marks which builtins draw a screen, whatever an older mod said, and leaves a plugin's alone", () => {
  const listed: SessionCommand[] = [
    { name: "logout", description: "", source: "builtin" },
    { name: "design-login", description: "", source: "builtin" },
    { name: "config", description: "", source: "builtin" },
    { name: "compact", description: "", source: "builtin", screen: "always" },
    { name: "usage", description: "", source: "builtin" },
    { name: "status", description: "", source: "plugin", plugin: "mode" },
  ];
  assert.deepEqual(
    SlashCommand.described(listed).map(({ name, screen, aliases }) => ({ name, screen, aliases })),
    [
      { name: "logout", screen: undefined, aliases: undefined },
      { name: "design-login", screen: "always", aliases: undefined },
      { name: "config", screen: undefined, aliases: ["settings"] },
      { name: "compact", screen: undefined, aliases: undefined },
      { name: "usage", screen: undefined, aliases: ["cost", "stats"] },
      { name: "status", screen: undefined, aliases: undefined },
    ],
  );
});

test("a plugin Claude Code ships counts as Claude Code's own, and anyone else's does not", () => {
  assert.equal(SlashCommand.isEngines({ source: "builtin" }), true);
  assert.equal(SlashCommand.isEngines({ source: "plugin", plugin: "cc-plugin-diff" }), true);
  assert.equal(SlashCommand.isEngines({ source: "plugin", plugin: "mode" }), false);
  assert.equal(SlashCommand.isEngines({ source: "user" }), false);
});

test("a command that draws a screen is refused as typed, and bare only when it has no arguments", () => {
  assert.equal(SlashCommand.needsTerminal({ screen: "always" }, "all"), true);
  assert.equal(SlashCommand.needsTerminal({ screen: "bare" }, ""), true);
  assert.equal(SlashCommand.needsTerminal({ screen: "bare" }, "theme=dark"), false);
  assert.equal(SlashCommand.needsTerminal({}, ""), false);
});

test("a command whose argument still opens a screen goes to the terminal with it, and one that prints with it runs", () => {
  const screenOf = (name: string): SessionCommand["screen"] =>
    SlashCommand.described([{ name, description: "", source: "builtin" }])[0]?.screen;
  for (const name of [
    "add-dir",
    "cd",
    "status",
    "export",
    "fast",
    "goal",
    "autocompact",
    "skills",
    "theme",
    "copy",
    "effort",
    "model",
    "permissions",
  ])
    assert.equal(screenOf(name), undefined);
  assert.equal(screenOf("config"), undefined);
  assert.equal(screenOf("resume"), "bare");
  for (const name of ["plugin", "mcp", "hooks", "workflows", "tasks", "bug", "feedback"])
    assert.equal(screenOf(name), undefined);
  for (const name of ["advisor", "skill-doctor", "sandbox", "auto-mode-setup", "mobile", "pro-trial-expired"])
    assert.equal(screenOf(name), "always");
});
