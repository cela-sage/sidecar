import { join } from "node:path";
import { Sidecar } from "../../../lib/sidecar/paths.ts";

export interface Model {
  name: string;
  dimensions: number;
  floor: number;
  queryPrefix?: string;
}

export interface Fetched {
  loaded: number;
  total: number;
}

export type Embed = (texts: string[]) => Promise<Float32Array[]>;

interface Progress {
  status: string;
  file?: string;
  loaded?: number;
  total?: number;
}

const load = async (model: Model, onFetch: (fetched: Fetched) => void): Promise<Embed> => {
  const { env, pipeline } = await import("@huggingface/transformers");
  env.cacheDir = join(Sidecar.home(), "models");
  const files = new Map<string, Fetched>();
  const extract = await pipeline("feature-extraction", model.name, {
    dtype: "q8",
    progress_callback: ({ status, file, loaded, total }: Progress) => {
      if (status !== "progress" || !file || !total) return;
      files.set(file, { loaded: loaded ?? 0, total });
      const sum: Fetched = { loaded: 0, total: 0 };
      for (const one of files.values()) {
        sum.loaded += one.loaded;
        sum.total += one.total;
      }
      onFetch(sum);
    },
  });
  return async (texts) => {
    const out = await extract(texts, { pooling: "mean", normalize: true });
    const data = Float32Array.from(out.data);
    return texts.map((_, i) => data.slice(i * model.dimensions, (i + 1) * model.dimensions));
  };
};

export const Embedder = { load };
