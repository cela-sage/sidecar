import { defineStore as defineStoreOf } from "pinia";

export function defineStore<Id extends string, Setup extends object>(
  id: Id,
  setup: () => Setup,
): ReturnType<typeof defineStoreOf<Id, Setup>>;
// In app/stores the build injects the id from the `$name` variable, so the id is written once.
export function defineStore<Setup extends object>(setup: () => Setup): ReturnType<typeof defineStoreOf<string, Setup>>;
export function defineStore(first: string | (() => object), second?: () => object): unknown {
  if (typeof first === "string" && second) return defineStoreOf(first, second);
  throw new Error(
    "defineStore(setup) takes its id from the build: export it as `export const $name = defineStore(...)` in app/stores, or pass the id.",
  );
}

type Stores = Record<string, () => object>;

/** A domain's stores behind one call, `$git().log` or `const { log } = $git()`, each opened when it is first read. */
export function defineStores<Domain extends Stores>(
  stores: Domain,
): () => { readonly [Name in keyof Domain]: ReturnType<Domain[Name]> };
export function defineStores(stores: Stores): () => object {
  const domain = {};
  for (const [name, open] of Object.entries(stores)) {
    Object.defineProperty(domain, name, { enumerable: true, get: () => open() });
  }
  return () => domain;
}
