import { readdir, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { maxBy } from "es-toolkit";
import z from "zod";
import type { Download } from "../../../shared/types/download.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Env } from "../../../lib/env.ts";
import { Json } from "../../../lib/json.ts";
import { curl } from "./curl.ts";

/** Says how far a download is each time it is asked. */
export type DownloadReader = () => Promise<Download | undefined>;

interface PartName {
  isPacked: boolean;
  platform: string;
  version: string;
}

interface Part extends PartName {
  bytes: number;
  startedAt: number;
  touchedAt: number;
}

const FILE = /^claude-(.+)-((?:darwin|linux)-(?:arm64|x64)(?:-musl)?)(\.zst)?$/;
const BASE = /^DOWNLOAD_BASE_URL="(https?:\/\/[^"]+)"$/m;
const STAGED = /^(.+)\.\d+\.\d+\.[\da-f]+$/;
const CACHED = /--claude(?:\.incomplete)?$/;
const STEADY_MS = 1500;

const Manifest = z.object({ platforms: z.record(z.string(), z.unknown()) });
const Release = z.object({ size: z.number().positive() });

const partAt = async (path: string, name: PartName): Promise<Part[]> => {
  const file = await stat(path).catch(() => undefined);
  return file ? [{ ...name, bytes: file.size, startedAt: file.birthtimeMs, touchedAt: file.mtimeMs }] : [];
};

const partsIn = async (folder: string, partOf: (name: string) => Promise<Part[]> | undefined): Promise<Part[]> => {
  const names = await readdir(folder).catch(() => []);
  return (await Promise.all(names.map((name) => partOf(name) ?? []))).flat();
};

const downloaded = (): Promise<Part[]> => {
  const folder = join(homedir(), ".claude", "downloads");
  return partsIn(folder, (name) => {
    const [, version, platform, packed] = FILE.exec(name) ?? [];
    return version && platform ? partAt(join(folder, name), { isPacked: !!packed, platform, version }) : undefined;
  });
};

const platform = `${process.platform}-${process.arch}`;

const staged = (): Promise<Part[]> => {
  const folder = join(homedir(), ".cache", "claude", "staging");
  return partsIn(folder, (name) => {
    const version = STAGED.exec(name)?.[1];
    return version ? partAt(join(folder, name, "claude"), { isPacked: false, platform, version }) : undefined;
  });
};

const cached = (folder: string, version: string): Promise<Part[]> =>
  partsIn(folder, (name) =>
    CACHED.test(name) ? partAt(join(folder, name), { isPacked: false, platform, version }) : undefined,
  );

// The speed so far, once there is enough of it to go by.
const leftMs = ({ bytes, startedAt }: Part, total: number): number | undefined => {
  const passed = Date.now() - startedAt;
  return bytes && passed > STEADY_MS ? Math.round((passed * Math.max(total - bytes, 0)) / bytes) : undefined;
};

// None of them says how far it is before the end, so the files they write do.
const follow = (base: string, partsNow: () => Promise<Part[]>): DownloadReader => {
  const since = Date.now();
  const totals = new Map<string, number>();
  let last: Download | undefined;

  const askTotal = async (url: string, platform: string): Promise<void> => {
    totals.set(url, 0);
    totals.set(url, Release.parse(Json.parse(Manifest, (await curl("--fail", url)).stdout)?.platforms[platform]).size);
  };

  const totalOf = ({ isPacked, platform, version }: Part): number => {
    const url = `${base}/${version}/${isPacked ? "manifest.zst.json" : "manifest.json"}`;
    if (!totals.has(url))
      askTotal(url, platform).catch((error: unknown) =>
        console.error("[claude] could not read how big the download is", error),
      );
    return totals.get(url) ?? 0;
  };

  return async () => {
    const part = maxBy(
      (await partsNow()).filter(({ touchedAt }) => touchedAt >= since),
      ({ isPacked, touchedAt }) => (isPacked ? Infinity : touchedAt),
    );
    const total = part && totalOf(part);
    const wasIn = !!last?.total && last.loaded >= last.total;
    if (!part || (wasIn && !total)) return last && { ...last, loaded: last.total ?? last.loaded };
    last = {
      from: new URL(base).host,
      loaded: part.bytes,
      version: part.version,
      ...filled({ leftMs: total && leftMs({ ...part, startedAt: Math.max(part.startedAt, since) }, total), total }),
    };
    return last;
  };
};

/** What Anthropic's installer downloads, from the host its script names. */
const ofInstaller = (script: string): DownloadReader | undefined => {
  const base = BASE.exec(script)?.[1];
  return base ? follow(base, downloaded) : undefined;
};

/** What `claude update` downloads. */
const ofUpdate = (): DownloadReader => follow(Env.claude.releases, staged);

/** What Homebrew downloads into a folder of its cache, which names no version. */
const ofHomebrew = (folder: Promise<string>, version: string): DownloadReader =>
  follow(Env.claude.releases, async () => cached(await folder, version));

export const ClaudeDownloads = { ofHomebrew, ofInstaller, ofUpdate };
