import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname } from "node:path";

import ts from "typescript";
import z from "zod";

const BASELINE = "structure-suppressions.json";
const MAX_FILES = 15;
const SKIPPED = ["server/api/", "server/routes/", "app/pages/", ".claude/"];
const TWO_PART_KINDS = ["app", "server", "shared"];

const Baseline = z.record(z.string(), z.array(z.string()));
type Misses = z.infer<typeof Baseline>;

const RULES = {
  "shared-first-word": "a shared first word is a folder",
  "file-beside-folder": "a file never sits beside a folder of its own word",
  "crowded-folder": `a folder holds at most ${MAX_FILES} files`,
  "index-with-logic": "index.ts lists a domain's surface and holds no logic",
  "too-deep": "a domain goes one group deep",
};

const sources = (): string[] =>
  execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { encoding: "utf8" })
    .split("\n")
    .filter((path) => /\.(ts|tsx|mts|vue)$/.test(path) && existsSync(path))
    .filter((path) => !SKIPPED.some((prefix) => path.startsWith(prefix)));

const firstWord = (path: string): string => basename(path).split(/[-.]/)[0] ?? "";

const groupBy = (paths: string[], key: (path: string) => string): Map<string, string[]> => {
  const groups = new Map<string, string[]>();
  for (const path of paths) groups.set(key(path), [...(groups.get(key(path)) ?? []), path]);
  return groups;
};

const isListing = (node: ts.Node): boolean =>
  ts.isIdentifier(node) ||
  ts.isPropertyAccessExpression(node) ||
  (ts.isAsExpression(node) && isListing(node.expression)) ||
  (ts.isSatisfiesExpression(node) && isListing(node.expression)) ||
  (ts.isArrayLiteralExpression(node) && node.elements.every(isListing)) ||
  (ts.isObjectLiteralExpression(node) &&
    node.properties.every(
      (property) =>
        ts.isShorthandPropertyAssignment(property) ||
        (ts.isPropertyAssignment(property) && isListing(property.initializer)),
    ));

const isSurface = (statement: ts.Statement): boolean =>
  ts.isImportDeclaration(statement) ||
  ts.isExportDeclaration(statement) ||
  ts.isInterfaceDeclaration(statement) ||
  ts.isTypeAliasDeclaration(statement) ||
  (ts.isExportAssignment(statement) && isListing(statement.expression)) ||
  (ts.isModuleDeclaration(statement) &&
    !!statement.body &&
    ts.isModuleBlock(statement.body) &&
    statement.body.statements.every(isSurface)) ||
  (ts.isVariableStatement(statement) &&
    statement.declarationList.declarations.every(
      (declaration) => !!declaration.initializer && isListing(declaration.initializer),
    ));

const holdsLogic = (path: string): boolean =>
  !ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest).statements.every(isSurface);

const depthInKind = (path: string): number => {
  const folders = dirname(path).split("/");
  const kindParts = TWO_PART_KINDS.includes(folders[0] ?? "") || path.startsWith("desktop/src/") ? 2 : 1;
  return folders.length - kindParts;
};

const measure = (paths: string[]): Misses => {
  const byFolder = groupBy(paths, dirname);
  const folders = new Set(
    paths.flatMap((path) =>
      dirname(path)
        .split("/")
        .map((_, at, parts) => parts.slice(0, at + 1).join("/")),
    ),
  );
  const sharing = [...byFolder.values()].flatMap((siblings) =>
    [...groupBy(siblings, firstWord).values()].filter((group) => group.length > 1).flat(),
  );
  return {
    "shared-first-word": sharing,
    "file-beside-folder": paths.filter((path) => folders.has(`${dirname(path)}/${firstWord(path)}`)),
    "crowded-folder": [...byFolder].filter(([, files]) => files.length > MAX_FILES).map(([folder]) => folder),
    "index-with-logic": paths.filter((path) => /\/index\.m?tsx?$/.test(path) && holdsLogic(path)),
    "too-deep": paths.filter((path) => depthInKind(path) > 2),
  };
};

const readBaseline = (): Misses =>
  existsSync(BASELINE) ? Baseline.parse(JSON.parse(readFileSync(BASELINE, "utf8"))) : {};

const current = measure(sources());
const baseline = readBaseline();
const bootstrap = !existsSync(BASELINE);
let rose = false;
for (const [rule, text] of Object.entries(RULES)) {
  const misses = current[rule] ?? [];
  const allowed = new Set(baseline[rule]);
  const added = bootstrap ? [] : misses.filter((miss) => !allowed.has(miss));
  console.log(`${rule}: ${misses.length - added.length} counted${added.length ? `, ${added.length} new` : ""}`);
  for (const miss of added) console.error(`  ${miss}  (${text})`);
  rose ||= added.length > 0;
}

if (process.argv.includes("--prune")) {
  const kept = Object.fromEntries(
    Object.entries(current).map(([rule, misses]) => [
      rule,
      misses.filter((miss) => bootstrap || baseline[rule]?.includes(miss)).toSorted(),
    ]),
  );
  writeFileSync(BASELINE, `${JSON.stringify(kept, undefined, 2)}\n`);
}

if (rose) {
  console.error(`A name rule has new misses, so fix the paths above. ${BASELINE} only shrinks.`);
  process.exitCode = 1;
}
