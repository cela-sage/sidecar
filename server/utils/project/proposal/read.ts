import { execFile } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";
import { partition } from "es-toolkit";
import { isDir, listDir, readTextSafe } from "../../../../lib/file.ts";
import { ChannelStore } from "../../channel/store.ts";
import { Agent } from "../../model/agent.ts";
import { RuleDraft } from "../../rule/draft.ts";
import { TaskFiles } from "../../workstream/file.ts";

const run = promisify(execFile);

const FILE_CHARS = 12_000;
const LOG_COMMITS = 30;
const INSIDE_MOST = 8;
const NAMES_MOST = 100;
const GIT_MS = 5_000;
const READ_MS = 90_000;
const MANIFESTS = ["package.json", "Cargo.toml", "pyproject.toml", "go.mod", "Package.swift"];
const DOCS = /^(readme(\..+)?|claude\.md)$/i;
const NOTES = /\.(md|txt)$/i;
const SYSTEM =
  "You read one folder or one workstream of a software project for someone deciding how the work on that project divides. Answer in plain text and nothing else. The first line says what the folder is in at most eight words, the way a colleague would: what it does and what it is built with. Then at most six lines, each one sentence of at most fifteen words, on what it holds, who uses it and what kind of work happens in it. No preamble, no heading, no bullet marks. Use only what the files say.";

export interface FolderSource {
  name: string;
  text: string;
  /** Its path in the folder, which what git or a channel says does not have. */
  file?: string;
}

export interface FolderDigest {
  digest: string;
  notes: string;
}

// Git answers for the whole repository from any folder in it, so the path keeps the history to this one.
const logOf = async (folder: string): Promise<FolderSource[]> => {
  const args = ["-C", folder, "log", "--oneline", `-${LOG_COMMITS}`, "--", "."];
  const done = await run("git", args, { timeout: GIT_MS }).catch(() => undefined);
  const text = done?.stdout.trim() ?? "";
  return text ? [{ name: "Its last commits", text }] : [];
};

const fileSource = (folder: string, file: string): FolderSource[] => {
  const text = readTextSafe(join(folder, file));
  return text?.trim() ? [{ file, name: file, text: text.slice(0, FILE_CHARS) }] : [];
};

const manifestsIn = (folder: string): string[] => {
  const names = listDir(folder);
  return MANIFESTS.filter((name) => names.includes(name));
};

const docsIn = (folder: string): string[] => {
  const docs = listDir(folder).filter((name) => DOCS.test(name));
  const [forClaude, others] = partition(docs, (name) => /claude/i.test(name));
  return [...others, ...forClaude];
};

// A folder that does not say what it is gets read by what lies in it, its own notes first.
const insideOf = (folder: string): FolderSource[] => {
  const names = listDir(folder).filter((name) => !name.startsWith("."));
  const inner = names
    .filter((name) => isDir(join(folder, name)))
    .flatMap((name) => {
      const path = join(folder, name);
      return [...docsIn(path), ...manifestsIn(path)].map((file) => join(name, file));
    });
  const files = [...names.filter((name) => NOTES.test(name)), ...inner].slice(0, INSIDE_MOST);
  const list = names.slice(0, NAMES_MOST).join("\n");
  return [
    ...(list ? [{ name: "The names of what is in it", text: list }] : []),
    ...files.flatMap((file) => fileSource(folder, file)),
  ];
};

const sourcesOf = async (folder: string): Promise<FolderSource[]> => {
  const docs = docsIn(folder);
  return [
    ...(await logOf(folder)),
    ...manifestsIn(folder).flatMap((file) => fileSource(folder, file)),
    ...(docs.length ? docs.flatMap((file) => fileSource(folder, file)) : insideOf(folder)),
  ];
};

const channelOf = (slug: string): FolderSource[] => {
  const posts = ChannelStore.read(slug).flatMap((one) => (one.kind === "post" ? [one.text] : []));
  const text = posts.join("\n\n").slice(-FILE_CHARS);
  return text.trim() ? [{ name: `#${slug}`, text }] : [];
};

const workstreamSources = (slug: string, channels: string[]): FolderSource[] => {
  const text = readTextSafe(TaskFiles.pathOf(slug));
  return [
    ...(text?.trim() ? [{ file: `${slug}.md`, name: `${slug}.md`, text: text.slice(0, FILE_CHARS) }] : []),
    ...channels.flatMap(channelOf),
  ];
};

const readmeOf = (folder: string): string[] => {
  const name = listDir(folder).find((one) => /^readme(\..+)?$/i.test(one));
  const text = name ? readTextSafe(join(folder, name)) : undefined;
  return name && text ? [`# ${join(folder, name)}\n\n${text.slice(0, FILE_CHARS)}`] : [];
};

const filesOf = (folders: string[]): string[] =>
  folders.flatMap((path) => [...RuleDraft.sourceOf(path), ...readmeOf(path)]);

const digestOf = async (sources: FolderSource[], signal: AbortSignal): Promise<FolderDigest> => {
  const reply = await Agent.opus({
    effort: "medium",
    prompt: sources.map(({ name, text }) => `# ${name}\n\n${text}`).join("\n\n"),
    signal,
    system: SYSTEM,
    timeoutMs: READ_MS,
  });
  const [digest = "", ...notes] = reply.trim().split("\n");
  return { digest: digest.trim(), notes: notes.join("\n").trim() };
};

export const FolderReader = { digestOf, filesOf, sourcesOf, workstreamSources };
