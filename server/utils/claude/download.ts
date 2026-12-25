import { readdir, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { maxBy } from "es-toolkit";
import z from "zod";
import type { ClaudeDownload } from "../../../shared/types/claude.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Json } from "../../../lib/json.ts";

export interface FollowOptions {
  /** Reads a page of the host it comes from. */
  get: (url: string) => Promise<string>;
  /** The installer, which names that host. */
  script: string;
}

interface Part {
  bytes: number;
  isPacked: boolean;
  platform: string;
  startedAt: number;
  touchedAt: number;
  version: string;
}

const FILE = /^claude-(.+)-((?:darwin|linux)-(?:arm64|x64)(?:-musl)?)(\.zst)?$/;
const BASE = /^DOWNLOAD_BASE_URL="(https?:\/\/[^"]+)"$/m;
const STEADY_MS = 1500;

const Manifest = z.object({ platforms: z.record(z.string(), z.unknown()) });
const Release = z.object({ size: z.number().positive() });

const partAt = async (folder: string, name: string): Promise<Part[]> => {
  const [, version, platform, packed] = FILE.exec(name) ?? [];
  const file = await stat(join(folder, name)).catch(() => undefined);
  if (!file || !version || !platform) return [];
  return [
    {
      bytes: file.size,
      isPacked: !!packed,
      platform,
      startedAt: file.birthtimeMs,
      touchedAt: file.mtimeMs,
      version,
    },
  ];
};

// The speed so far, once there is enough of it to go by.
const leftMs = ({ bytes, startedAt }: Part, total: number): number | undefined => {
  const passed = Date.now() - startedAt;
  return bytes && passed > STEADY_MS ? Math.round((passed * Math.max(total - bytes, 0)) / bytes) : undefined;
};

/** Reads how far the installer's download is from the folder it downloads into, since it prints nothing until the end. */
const follow = ({ get, script }: FollowOptions): (() => Promise<ClaudeDownload | undefined>) => {
  const base = BASE.exec(script)?.[1];
  const folder = join(homedir(), ".claude", "downloads");
  const since = Date.now();
  const totals = new Map<string, number>();
  let last: ClaudeDownload | undefined;

  const askTotal = async (url: string, platform: string): Promise<void> => {
    totals.set(url, 0);
    totals.set(url, Release.parse(Json.parse(Manifest, await get(url))?.platforms[platform]).size);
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
    if (!base) return undefined;
    const names = await readdir(folder).catch(() => []);
    const parts = (await Promise.all(names.map((name) => partAt(folder, name)))).flat();
    const part = maxBy(
      parts.filter(({ touchedAt }) => touchedAt >= since),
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

export const ClaudeDownloads = { follow };
