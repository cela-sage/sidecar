import { randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { isDir, isInside } from "../../../../lib/file.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import { SidecarServer } from "../../../../lib/server/address.ts";
import { expandHome, realOf } from "../../../../lib/sidecar/paths.ts";
import type { SealedRun } from "../../model/sealed.ts";
import { BenchTools } from "./tools.ts";

/** Where Chief of Staff works on folders that are no project yet: it reads them, and what it makes lies in a room that goes when it is done. */
export interface Bench {
  folders: string[];
  room: string;
  sealed: SealedRun;
}

const benches = new Map<string, Bench>();

const open = async <T>(picked: string[], work: (bench: Bench) => Promise<T>): Promise<T> => {
  const id = randomUUID();
  const folders = picked.filter(isDir).map(realOf);
  const room = realOf(mkdtempSync(join(tmpdir(), "sidecar-bench-")));
  const server = { tools: BenchTools.NAMES, url: `${SidecarServer.loopback}/api/projects/tools/${id}` };
  const bench: Bench = { folders, room, sealed: { folders, room, server } };
  benches.set(id, bench);
  try {
    return await work(bench);
  } finally {
    benches.delete(id);
    await rm(room, { force: true, maxRetries: 3, recursive: true }).catch((error: unknown) =>
      console.error("[bench] a room stays behind", error),
    );
  }
};

/** The real path of a file on the bench, since a link in the room could name any other. */
const fileOn = ({ folders, room }: Bench, path: string): string => {
  const real = realOf(resolve(room, expandHome(path)));
  if ([room, ...folders].some((folder) => isInside(folder, real))) return real;
  throw new Refusal(`${path} is outside the picked folders`);
};

/** Answers a tool that a run on a bench calls, whose address only that run was told. */
const answer = (id: string, request: Request): Promise<Response> => {
  const bench = benches.get(id);
  if (!bench) throw new Refusal("that work is over");
  return BenchTools.answer({ fileOf: (path) => fileOn(bench, path), request, room: bench.room });
};

export const ProjectBench = { answer, fileOn, open };
