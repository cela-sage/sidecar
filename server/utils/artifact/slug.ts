import { readdirSync } from "node:fs";
import { basename, dirname, extname, join, resolve as resolvePath } from "node:path";
import { isDir, isFile, listDir, readHead, readTextSafe } from "../../../lib/file.ts";
import { lines, strip } from "../../../lib/text.ts";
import { isWebRecord, listRecords, recordPath } from "../web/records.ts";
import { documentSlug } from "../../../lib/comment.ts";
import { ArtifactLists } from "../../../lib/artifact/list.ts";
import { Sidecar, expandHome } from "../../../lib/sidecar/paths.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { Stamp } from "../../../lib/artifact/stamp.ts";
import type { ArtifactTask } from "../../../shared/types/workstream/state.ts";
import { Tracked } from "../tracked.ts";

const stem = (file: string): string => basename(file, extname(file));

// The server's own precedence on a slug clash: a page, then a notebook, then a .md.
const ORDER = [".html", ".canvas", ".ipynb", ".md"];

const ranked = (dir: string, names: readonly string[]): string[] => {
  const best = new Map<string, string>();
  for (const name of names) {
    const rank = ORDER.indexOf(extname(name));
    if (rank < 0 || name.endsWith(".src.html")) continue;
    const held = best.get(stem(name));
    if (!held || rank < ORDER.indexOf(extname(held))) best.set(stem(name), name);
  }
  return [...best.values()].sort().map((name) => join(dir, name));
};

const pages = (): string[] => {
  const dir = Sidecar.artifacts();
  return isDir(dir) ? ranked(dir, readdirSync(dir)) : [];
};

const recordedDocuments = (): Map<string, string> => {
  const dir = ArtifactLists.home();
  const lists = isDir(dir) ? readdirSync(dir).filter((name) => ArtifactLists.keyOf(name)) : [];
  const entries = lists.sort().flatMap((name) => lines(readTextSafe(join(dir, name)) ?? "").map(strip));
  const documents = entries.filter((entry) => entry.startsWith("/") && entry.endsWith(".md") && isFile(entry));
  return new Map(documents.map((entry) => [documentSlug(entry), entry]));
};

const stampedIds = (): (Pick<ArtifactTask, "id" | "was"> & { path: string })[] => {
  const dir = Sidecar.artifacts();
  return listDir(dir)
    .filter((name) => name.endsWith(".md"))
    .map((name) => ({ path: join(dir, name), ...Stamp.ids(Stamp.fields(readHead(join(dir, name)))) }));
};

const isFormer = (token: string, { was = [] }: Pick<ArtifactTask, "was">): boolean =>
  was.some((one) => one.toLowerCase() === token.toLowerCase());

const ticketOf = (token: string): string | undefined => {
  if (!/^[a-z][a-z0-9]*-\d+$/i.test(token)) return undefined;
  const stamped = stampedIds();
  const held = stamped.find(({ id }) => id?.toLowerCase() === token.toLowerCase());
  return (held ?? stamped.find((one) => isFormer(token, one)))?.path;
};

// A renamed team or domain keeps its old slug in was, which only an exact name reaches, so a guess never lands elsewhere.
const formerOf = (token: string): string | undefined => stampedIds().find((one) => isFormer(token, one))?.path;

const path = (given: string, sid?: string): string => {
  if (given.includes("/") && /\.(ipynb|md)$/.test(given) && isFile(expandHome(given)))
    return resolvePath(expandHome(given));
  const token = given.replace(/\.(canvas|html|ipynb|md)$/, "");
  const ticket = ticketOf(token);
  if (ticket) return ticket;
  const document = recordedDocuments().get(token) ?? Tracked.paths().get(token);
  if (document) return document;
  const files = [...pages(), ...listRecords().map((site) => recordPath(site.slug))];
  if (!files.length) throw new Refusal(`no artifacts in ${Sidecar.artifacts()}`);
  const former = files.some((file) => stem(file) === token) ? undefined : formerOf(token);
  if (former) return former;
  const recorded = new Set(ArtifactLists.entries(sid));
  const pools = recorded.size ? [files.filter((file) => recorded.has(stem(file))), files] : [files];
  for (const [stage, pick] of [
    ["exact", (file: string) => stem(file) === token],
    ["prefix", (file: string) => stem(file).startsWith(token)],
    ["substring", (file: string) => stem(file).includes(token)],
  ] as const) {
    for (const pool of pools) {
      const hits = pool.filter(pick);
      if (hits.length === 1) return hits[0] ?? "";
      if (hits.length > 1 && stage !== "exact")
        throw new Refusal(`'${token}' matches ${hits.length} artifacts:\n  ${hits.map(stem).join("\n  ")}`, 2);
    }
  }
  throw new Refusal(`no artifact matching '${token}'`);
};

const slug = (file: string, listed: readonly string[] = pages()): string =>
  isWebRecord(file) || listed.includes(file) ? stem(file) : documentSlug(file);

const page = (given: string, sid?: string): string => {
  if (!given.includes("/")) return slug(path(given, sid));
  const at = expandHome(given);
  if (dirname(at) !== Sidecar.artifacts()) throw new Refusal(`${given} is not in ${Sidecar.artifacts()}`);
  return slug(path(basename(at), sid));
};

export const Resolve = { page, path, ranked, slug };
