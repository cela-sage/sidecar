import { SidecarConfig } from "../../../lib/config.ts";
import { Embedder, type Embed, type Model } from "./embedder.ts";
import type { Fetched } from "./reader.ts";

const DEFAULT_MODEL: Model = {
  name: "Xenova/bge-small-en-v1.5",
  dimensions: 384,
  floor: 0.445,
  queryPrefix: "Represent this sentence for searching relevant passages: ",
};

let chosen: Model | undefined;
let embed: Embed | undefined;
let hear: (fetched: Fetched) => void = () => undefined;

const model = (): Model => (chosen ??= SidecarConfig.read().searchModel ?? DEFAULT_MODEL);

const isFetched = (): boolean => Embedder.isFetched(model());

const opened = (): Embed => {
  const wasFetched = isFetched();
  return Embedder.open(model(), (fetched) => {
    if (!wasFetched) hear(fetched);
  });
};

const read: Embed = (text) => (embed ??= opened())(text);

const onFetch = (heard: typeof hear): void => {
  hear = heard;
};

const reset = (): void => {
  embed = undefined;
};

/** What a text means, as numbers from the model on this Mac, for everything that looks by meaning. */
export const Meaning = { isFetched, model, onFetch, read, reset };
