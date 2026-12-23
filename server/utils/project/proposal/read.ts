import { execFile } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { isDir, readTextSafe } from "../../../../lib/file.ts";
import { ChannelStore } from "../../channel/store.ts";
import { Agent } from "../../model/agent.ts";
import { RuleDraft } from "../../rule/draft.ts";
import { TaskFiles } from "../../workstream/file.ts";

const run = promisify(execFile);

const FILE_CHARS = 12_000;
const LOG_COMMITS = 30;
const GIT_MS = 5_000;
const HAIKU_MS = 90_000;
const MANIFESTS = ["package.json", "Cargo.toml", "pyproject.toml", "go.mod", "Package.swift"];
const DOCS = /^(readme(\..+)?|claude\.md)$/i;
const SYSTEM =
  "You read one folder or one workstream of a software project for someone deciding how the work on that project divides. Answer in plain text and nothing else. The first line says what the folder is in at most eight words, the way a colleague would: what it does and what it is built with. Then at most six short lines on what it holds, who uses it and what kind of work happens in it. No preamble, no heading, no bullet marks. Use only what the files say.";

export interface FolderSource {
  file: string;
  text: string;
}

export interface FolderDigest {
  digest: string;
  notes: string;
}

const logOf = async (folder: string): Promise<FolderSource[]> => {
  const args = ["-C", folder, "log", "--oneline", `-${LOG_COMMITS}`];
  const done = await run("git", args, { timeout: GIT_MS }).catch(() => undefined);
  const text = done?.stdout.trim() ?? "";
  return text ? [{ file: "git log", text }] : [];
};

const fileSource = (folder: string, file: string): FolderSource[] => {
  const text = readTextSafe(join(folder, file));
  return text?.trim() ? [{ file, text: text.slice(0, FILE_CHARS) }] : [];
};

const sourcesOf = async (folder: string): Promise<FolderSource[]> => {
  const names = readdirSync(folder);
  const manifests = MANIFESTS.filter((name) => names.includes(name));
  const docs = names
    .filter((name) => DOCS.test(name))
    .sort((a, b) => Number(/claude/i.test(a)) - Number(/claude/i.test(b)));
  return [...(await logOf(folder)), ...[...manifests, ...docs].flatMap((file) => fileSource(folder, file))];
};

const channelOf = (slug: string): FolderSource[] => {
  const posts = ChannelStore.read(slug).flatMap((one) => (one.kind === "post" ? [one.text] : []));
  const text = posts.join("\n\n").slice(-FILE_CHARS);
  return text.trim() ? [{ file: `#${slug}`, text }] : [];
};

const workstreamSources = (slug: string, channels: string[]): FolderSource[] => {
  const text = readTextSafe(TaskFiles.pathOf(slug));
  return [
    ...(text?.trim() ? [{ file: `${slug}.md`, text: text.slice(0, FILE_CHARS) }] : []),
    ...channels.flatMap(channelOf),
  ];
};

const readmeOf = (folder: string): string[] => {
  const name = (isDir(folder) ? readdirSync(folder) : []).find((one) => /^readme(\..+)?$/i.test(one));
  const text = name ? readTextSafe(join(folder, name)) : undefined;
  return name && text ? [`# ${join(folder, name)}\n\n${text.slice(0, FILE_CHARS)}`] : [];
};

const filesOf = (folders: string[]): string[] =>
  folders.flatMap((path) => [...RuleDraft.sourceOf(path), ...readmeOf(path)]);

const digestOf = async (sources: FolderSource[], signal: AbortSignal): Promise<FolderDigest> => {
  const reply = await Agent.haiku({
    effort: "medium",
    prompt: sources.map(({ file, text }) => `# ${file}\n\n${text}`).join("\n\n"),
    signal,
    system: SYSTEM,
    timeoutMs: HAIKU_MS,
  });
  const [digest = "", ...notes] = reply.trim().split("\n");
  return { digest: digest.trim(), notes: notes.join("\n").trim() };
};

export const FolderReader = { digestOf, filesOf, sourcesOf, workstreamSources };
