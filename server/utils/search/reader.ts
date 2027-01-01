import { fork } from "node:child_process";
import { join } from "node:path";
import { Sidecar } from "../../../lib/sidecar/paths.ts";

export interface Fetched {
  loaded: number;
  total: number;
}

export interface ReaderAsk {
  id: number;
  text: string;
}

export type ReaderSays = { fetched: Fetched } | { id: number; vector: Float32Array } | { id: number; failed: string };

export interface Reader {
  isBusy: () => boolean;
  read: (text: string) => Promise<Float32Array>;
  stop: () => void;
}

export interface ReaderOptions {
  library: string;
  model: string;
  onEnd: () => void;
  onFetch: (fetched: Fetched) => void;
}

/** A process that turns text into vectors, since a model that the server let go of itself would leave its memory there. */
const start = ({ library, model, onEnd, onFetch }: ReaderOptions): Reader => {
  const asked = new Map<number, PromiseWithResolvers<Float32Array>>();
  let last = 0;
  const script = join(Sidecar.root(), "server", "scripts", "search-reader.ts");
  const child = fork(script, [library, join(Sidecar.home(), "models"), model], {
    execArgv: ["--experimental-strip-types"],
    serialization: "advanced",
    stdio: ["ignore", "ignore", "inherit", "ipc"],
  });

  const end = (why: string): void => {
    for (const { reject } of asked.values()) reject(new Error(why));
    asked.clear();
    onEnd();
  };

  child.on("message", (said: ReaderSays) => {
    if ("fetched" in said) return onFetch(said.fetched);
    const answer = asked.get(said.id);
    asked.delete(said.id);
    if ("vector" in said) answer?.resolve(said.vector);
    else answer?.reject(new Error(said.failed));
  });
  child.on("error", ({ message }) => end(message));
  child.on("exit", (code, signal) => end(`the search reader ended with ${signal ?? code}`));

  return {
    isBusy: () => asked.size > 0,
    read: (text) => {
      const id = ++last;
      const answer = Promise.withResolvers<Float32Array>();
      asked.set(id, answer);
      child.send({ id, text } satisfies ReaderAsk, (error) => {
        if (error) answer.reject(error);
      });
      return answer.promise;
    },
    stop: () => void child.kill(),
  };
};

export const Readers = { start };
