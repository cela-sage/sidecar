import type { EngineInterface } from "claude-code";

import { answerEffort } from "../model/effort";
import { Usage } from "../usage";

const USAGE = new Set(["usage", "cost", "stats"]);
const CHANGELOG = "https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md";
const KEYBINDINGS = {
  $schema: "https://www.schemastore.org/claude-code-keybindings.json",
  $docs: "https://code.claude.com/docs/en/keybindings",
  bindings: [],
};

export interface AnswerCall {
  api: string;
  name: string;
  args: string;
}

async function side($: EngineInterface, question: string): Promise<string> {
  const reply = await $.model.fork({
    prompt: `A side question, which leaves the task in hand as it is. Answer it in a few sentences.\n\n${question}`,
  });
  return reply.isAnswered ? reply.text : `No answer: ${reply.reason}`;
}

async function usage($: EngineInterface): Promise<string> {
  return Usage.printed(await $.session.usage(), await $.clock.now());
}

async function status($: EngineInterface): Promise<string> {
  const { version } = await $.session.version();
  const { email, kind } = await $.session.identity();
  return [
    `Version: ${version}`,
    `Model: ${await $.session.model()}`,
    `Account: ${email ?? kind}`,
    `Folder: ${await $.session.cwd()}`,
    `Session: ${await $.session.id()}`,
  ].join("\n");
}

async function configFolder($: EngineInterface): Promise<string> {
  return (await $.env.get("CLAUDE_CONFIG_DIR")) ?? `${await $.env.get("HOME")}/.claude`;
}

async function releaseNotes($: EngineInterface): Promise<string> {
  const { version } = await $.session.version();
  const notes = await $.fs.read(`${await configFolder($)}/cache/changelog.md`).catch(() => "");
  const sections = notes.split(/^## /m).slice(1);
  const shown = sections.find((section) => section.startsWith(`${version}\n`)) ?? sections[0];
  return shown ? `${shown.trim()}\n\nEvery version: ${CHANGELOG}` : `Every version: ${CHANGELOG}`;
}

async function memory($: EngineInterface): Promise<string> {
  const { context } = await $.session.usage({ breakdown: "summary" });
  const files = context.breakdown?.memoryFiles ?? [];
  return files.length
    ? files.map(({ type, path }) => `${type}: ${path}`).join("\n")
    : `No memory files are loaded. Yours would be ${await configFolder($)}/CLAUDE.md`;
}

async function keybindings($: EngineInterface): Promise<string> {
  const path = `${await configFolder($)}/keybindings.json`;
  if (!(await $.fs.exists(path))) await $.fs.write(path, `${JSON.stringify(KEYBINDINGS, undefined, 2)}\n`);
  return `Keyboard shortcuts: ${path}\nThey drive the terminal, so they do not change Sidecar's own keys.`;
}

async function skills($: EngineInterface): Promise<string> {
  const { context } = await $.session.usage({ breakdown: "summary" });
  const listed = context.breakdown?.skills?.skillFrontmatter ?? [];
  return listed.length
    ? listed.map(({ name, source, tokens }) => `${name} (${source}, ${tokens} tokens)`).join("\n")
    : `No skills found. Create them in ${await configFolder($)}/skills/`;
}

async function fast($: EngineInterface): Promise<string> {
  const isOn = await $.settings.read({ key: "fastMode" });
  return isOn ? "Fast mode is on. /fast off turns it off." : "Fast mode is off. /fast on turns it on.";
}

async function autocompact($: EngineInterface): Promise<string> {
  const window = await $.settings.read({ key: "autoCompactWindow" });
  const { context } = await $.session.usage({ breakdown: "summary" });
  return Usage.autocompact({ context, window: typeof window === "number" ? window : undefined });
}

async function goal($: EngineInterface, api: string): Promise<string> {
  const id = await $.session.id();
  const reply = await $.http.fetch(`${api}/api/sessions/${id.slice(0, 8)}/goal`);
  const parsed: unknown = JSON.parse(reply.text);
  const condition = parsed && typeof parsed === "object" && "condition" in parsed ? parsed.condition : undefined;
  return condition ? `Goal active: ${String(condition)}` : "No goal set. Usage: /goal <condition>";
}

// Function declarations, because the mod validator follows $ past an import into nothing else.
export function answerOf($: EngineInterface, { api, name, args }: AnswerCall): Promise<string | undefined> | undefined {
  if (name === "effort") return answerEffort($, args);
  if (name === "btw" && args) return side($, args);
  if (name === "add-dir" && !args) return Promise.resolve("Usage: /add-dir <path>");
  if (name === "fast" && !args) return fast($);
  if (name === "goal" && !args) return goal($, api);
  if (name === "autocompact" && !args) return autocompact($);
  if (name === "status") return status($);
  if (name === "release-notes") return releaseNotes($);
  if (name === "memory") return memory($);
  if (name === "keybindings") return keybindings($);
  if (name === "skills") return skills($);
  return USAGE.has(name) ? usage($) : undefined;
}
