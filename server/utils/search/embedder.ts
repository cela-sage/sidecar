import { existsSync } from "node:fs";
import { findPackageJSON } from "node:module";
import { dirname, join } from "node:path";
import { Env } from "../../../lib/env.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import { Readers, type Fetched, type Reader } from "./reader.ts";

export interface Model {
  name: string;
  dimensions: number;
  floor: number;
  queryPrefix?: string;
}

export type Embed = (text: string) => Promise<Float32Array>;

// The reader runs beside the server, which alone has the library's folder next to it.
const libraryAt = (): string => {
  const manifest = findPackageJSON("@huggingface/transformers", import.meta.url);
  if (!manifest) throw new Error("the search model's library is not in this build");
  return join(dirname(manifest), "dist", "transformers.node.mjs");
};

const isFetched = ({ name }: Model): boolean => existsSync(join(Sidecar.home(), "models", name, "onnx"));

/** Reads with the model, which runs from the first text until none came for a while. */
const open = ({ name }: Model, onFetch: (fetched: Fetched) => void): Embed => {
  let reader: Reader | undefined;
  let idle: ReturnType<typeof setTimeout> | undefined;

  const started = (): Reader => {
    const mine: Reader = Readers.start({
      library: libraryAt(),
      model: name,
      onEnd: () => {
        if (reader === mine) reader = undefined;
      },
      onFetch,
    });
    return mine;
  };

  const rest = (): void => {
    clearTimeout(idle);
    idle = setTimeout(() => {
      if (reader?.isBusy()) return;
      reader?.stop();
      reader = undefined;
    }, Env.search.restMs);
  };

  return async (text) => {
    reader ??= started();
    try {
      return await reader.read(text);
    } finally {
      rest();
    }
  };
};

export const Embedder = { isFetched, open };
