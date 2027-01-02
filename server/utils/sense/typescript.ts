import { existsSync } from "node:fs";
import { dirname, extname, join } from "node:path";
import z from "zod";
import { readTextSafe } from "../../../lib/file.ts";
import { Packages } from "../../../lib/package.ts";
import type { CodeMistake, CodeName, CodeSpot } from "../../../shared/types/code.ts";
import { filled } from "../../../shared/utils/filled.ts";
import type { SenseFile, SenseSpot } from "./file.ts";
import { KeptLanguages, LanguageShapes, type LanguageProgram, type LanguageServer } from "./language/index.ts";
import type { SenseReader } from "./reader.ts";

interface Tsserver<T> {
  asked: object;
  command: string;
  server: LanguageServer;
  shape: z.ZodType<T>;
}

interface Said {
  code: string;
  path: string;
}

const MEMORY_MB = 3072;
const VUE = "@vue/typescript-plugin";
const LONG_TYPE = / on type '.{60,}'\.?$/s;

const FENCED = /^\s*```\w*\n([\s\S]*?)\n```\s*([\s\S]*)$/;
const KIND = /^\((?:[a-z]+ ?)+\) /;
const TAGS = /\n*\*@[\s\S]*$/;
const INDENT = /^( {4})+/gm;
const IMPORTED = /\nimport [^\n]+$/;
const PACKAGE = /import\("[^"]*\/node_modules\/((?:@[^/"]+\/)?[^/"]+)[^"]*"\)/g;

const IDS: Record<string, string> = {
  ".cjs": "javascript",
  ".cts": "typescript",
  ".js": "javascript",
  ".jsx": "javascriptreact",
  ".mjs": "javascript",
  ".mts": "typescript",
  ".ts": "typescript",
  ".tsx": "typescriptreact",
  ".vue": "vue",
};

/** TypeScript's own server through one that speaks the protocol, with Vue's plugin, which reads a template as code. */
const PROGRAM: LanguageProgram = {
  args: () => [join(Packages.folderOf("typescript-language-server"), "lib", "cli.mjs"), "--stdio"],
  key: "typescript",
  options: () => ({
    disableAutomaticTypingAcquisition: true,
    hostInfo: "sidecar",
    maxTsServerMemory: MEMORY_MB,
    plugins: [{ languages: ["vue"], location: Packages.folderOf(VUE), name: VUE }],
    tsserver: { path: join(Packages.folderOf("typescript"), "lib", "tsserver.js"), useSyntaxServer: "never" },
  }),
};

const At = z.object({ line: z.number(), offset: z.number() });
const Component = z.object({
  props: z.array(z.object({ global: z.boolean(), name: z.string(), required: z.boolean(), type: z.string() })),
});
const Mistakes = z.array(z.object({ category: z.string(), end: At, start: At, text: z.string() }));
const Project = z.object({ configFileName: z.string().default("") });
const Uses = z.object({ refs: z.array(z.object({ file: z.string(), start: At })) });

const tsserver = async <T>({ asked, command, server, shape }: Tsserver<T>): Promise<T> =>
  (
    await server.ask({
      method: "workspace/executeCommand",
      params: { arguments: [command, asked, { lowPriority: false }], command: "typescript.tsserverRequest" },
      shape: z.object({ body: shape }),
    })
  ).body;

const isIn = (folder: string, name: string): boolean =>
  existsSync(join(folder, name)) || (dirname(folder) !== folder && isIn(dirname(folder), name));

// With its packages or the files its setup writes missing, such as in a fresh worktree, nearly every line would be a mistake.
const isSetUp = (config: string): boolean => {
  const text = readTextSafe(config);
  if (!text) return false;
  const folder = dirname(config);
  const beside = [...text.matchAll(/"(?:extends|path)"\s*:\s*"(\.[^"]+)"/g)].map(([, path = ""]) => join(folder, path));
  return isIn(folder, "node_modules") && beside.every((path) => existsSync(path) || existsSync(`${path}.json`));
};

const reads = (path: string): boolean => extname(path) in IDS;

const serverOf = async ({ path, root, text }: SenseFile): Promise<LanguageServer | undefined> => {
  const server = await KeptLanguages.at(root, PROGRAM);
  server?.open({ id: IDS[extname(path)] ?? "typescript", path, text });
  return server;
};

const mistakes = async (file: SenseFile): Promise<CodeMistake[]> => {
  const server = await serverOf(file);
  if (!server) return [];
  const asked = { file: file.path };
  const project = await tsserver({
    asked: { ...asked, needFileNameList: false },
    command: "projectInfo",
    server,
    shape: Project,
  });
  const read = (command: string): Promise<z.output<typeof Mistakes>> =>
    tsserver({ asked, command, server, shape: Mistakes });
  const found = [
    ...(await read("syntacticDiagnosticsSync")),
    ...(isSetUp(project.configFileName) ? await read("semanticDiagnosticsSync") : []),
  ];
  return found
    .filter(({ category }) => category === "error")
    .map(({ end, start, text }) => ({
      column: start.offset,
      line: start.line,
      toColumn: end.offset,
      toLine: end.line,
      words: text.replace(LONG_TYPE, "."),
    }));
};

/** What an auto-import is used for. The list of them declares each one twice, once for a script and once for a template. */
const usesOfImported = async (
  server: LanguageServer,
  { name, path }: { name: string; path: string },
): Promise<CodeSpot[]> => {
  if (!path.endsWith(".d.ts")) return [];
  const declared = [`const ${name}:`, `readonly ${name}:`];
  const asked = (readTextSafe(path) ?? "")
    .split("\n")
    .flatMap((line, at) =>
      declared.some((words) => line.trimStart().startsWith(words))
        ? { file: path, line: at + 1, offset: line.indexOf(name) + 1 }
        : [],
    );
  const found = await Promise.all(
    asked.map((one) => tsserver({ asked: one, command: "references", server, shape: Uses })),
  );
  return found.flatMap(({ refs }) =>
    refs.map(({ file, start }) => ({ column: start.offset, line: start.line, path: file })),
  );
};

/** Nuxt's list of components names the file of each, which is where one is written. */
const componentAt = ({ line, path }: CodeSpot): CodeSpot | undefined => {
  if (!path.endsWith(".d.ts")) return undefined;
  const row = readTextSafe(path)?.split("\n")[line - 1] ?? "";
  const [, file] = /import\("(\.[^"]+\.vue)"\)/.exec(row) ?? [];
  return file ? { column: 1, line: 1, path: join(dirname(path), file) } : undefined;
};

/** The type of a Vue component is a page long, or only its import, so its props stand for it. */
const shortOf = async (server: LanguageServer, { code, path }: Said): Promise<string | undefined> => {
  const plain = /^(?:any$|import )/.test(code) ? undefined : code;
  const [, name] = /^import (\w+)$/.exec(code) ?? /^(?:const )?(\w+): .*(?:DefineComponent|__VLS_)/s.exec(code) ?? [];
  if (!name || !path.endsWith(".vue")) return plain;
  const shape = Component.optional();
  const found = await tsserver({ asked: [path, name], command: "_vue:getComponentMeta", server, shape });
  if (!found) return plain;
  const props = found.props.filter((one) => !one.global);
  const rows = props.map((one) =>
    one.required ? `  ${one.name}: ${one.type};` : `  ${one.name}?: ${one.type.replace(/ \| undefined$/, "")};`,
  );
  return [`interface ${name} {`, ...rows, "}"].join("\n");
};

const name = async (file: SenseFile, { column, line }: SenseSpot): Promise<CodeName | undefined> => {
  const server = await serverOf(file);
  if (!server) return undefined;
  const params = server.at({ column, line, path: file.path });
  const said = await server.ask({ method: "textDocument/hover", params, shape: LanguageShapes.Hover });
  const [, code, words] = FENCED.exec(said?.contents.value ?? "") ?? [];
  const bare = code
    ?.replace(KIND, "")
    .replace(IMPORTED, "")
    .replace(INDENT, (spaces) => spaces.slice(spaces.length / 2))
    .replaceAll("globalThis.", "");
  const short = bare && (await shortOf(server, { code: bare, path: file.path }));
  if (!short) return undefined;
  return {
    code: short.replace(PACKAGE, 'import("$1")'),
    language: "typescript",
    ...filled({ words: words?.replace(TAGS, "").trim() }),
  };
};

const sources = async (file: SenseFile, { column, line }: SenseSpot): Promise<CodeSpot[]> => {
  const server = await serverOf(file);
  if (!server) return [];
  const params = server.at({ column, line, path: file.path });
  const found = await server.ask({ method: "textDocument/definition", params, shape: LanguageShapes.Places });
  return found.flatMap((one) => [componentAt(one) ?? [], one].flat());
};

const uses = async (file: SenseFile, { column, line, name: named }: SenseSpot): Promise<CodeSpot[]> => {
  const server = await serverOf(file);
  if (!server) return [];
  const found = await server.ask({
    method: "textDocument/references",
    params: { ...server.at({ column, line, path: file.path }), context: { includeDeclaration: false } },
    shape: LanguageShapes.Places,
  });
  const imported = await Promise.all(found.map(({ path }) => usesOfImported(server, { name: named, path })));
  return [...found, ...imported.flat()];
};

/** TypeScript, JavaScript and Vue. */
export const TypeScript: SenseReader & { reads: typeof reads } = { mistakes, name, reads, sources, uses };
