#!/usr/bin/env -S node --experimental-strip-types
import { sumBy } from "es-toolkit";
import { errorText } from "../../lib/text.ts";
import type { Fetched, ReaderAsk, ReaderSays } from "../utils/search/reader.ts";

type Library = Pick<typeof import("@huggingface/transformers"), "env" | "pipeline">;

interface Progress {
  status: string;
  file?: string;
  loaded?: number;
  total?: number;
}

const [library = "", cacheDir = "", name = ""] = process.argv.slice(2);

const say = (said: ReaderSays): void => void process.send?.(said);

const load = async (): Promise<(text: string) => Promise<Float32Array>> => {
  const { env, pipeline }: Library = await import(library);
  env.cacheDir = cacheDir;
  const files = new Map<string, Fetched>();
  const extract = await pipeline("feature-extraction", name, {
    dtype: "q8",
    progress_callback: ({ status, file, loaded, total }: Progress) => {
      if (status !== "progress" || !file || !total) return;
      files.set(file, { loaded: loaded ?? 0, total });
      const all = [...files.values()];
      say({ fetched: { loaded: sumBy(all, (one) => one.loaded), total: sumBy(all, (one) => one.total) } });
    },
  });
  return async (text) => Float32Array.from((await extract(text, { pooling: "mean", normalize: true })).data);
};

const loading = load();

const answer = async ({ id, text }: ReaderAsk): Promise<void> => {
  try {
    const read = await loading;
    say({ id, vector: await read(text) });
  } catch (error) {
    say({ id, failed: errorText(error) });
  }
};

process.on("message", (ask: ReaderAsk) => void answer(ask));
process.on("disconnect", () => process.exit());
