import { orderBy } from "es-toolkit";
import { type MaybeRefOrGetter, type ShallowRef, shallowRef, toValue } from "vue";
import { type Active, LAYER_ORDER, type Layer } from "./keys";
import { canonical, type ParsedChord } from "./match";

// Returning `false` declines the key, so the search carries on below this binding.
export type ShortcutHandler = () => unknown;

export interface ShortcutSpec {
  inInput?: boolean;
  repeat?: boolean;
  run: ShortcutHandler;
  when?: MaybeRefOrGetter<boolean>;
}

export type Shortcut = ShortcutHandler | ShortcutSpec;

export interface ShortcutScope {
  activeOn: Active;
  layer: Layer;
  target?: () => HTMLElement | undefined;
  when?: MaybeRefOrGetter<boolean>;
}

export interface Binding {
  chords: ParsedChord[];
  combo: string;
  id: number;
  inInput: boolean;
  repeat: boolean;
  run: ShortcutHandler;
  scope: ShortcutScope;
  seq: number;
  when?: MaybeRefOrGetter<boolean>;
}

export interface BindingEntry {
  chords: ParsedChord[];
  spec: ShortcutSpec;
}

const bindings = shallowRef<Binding[]>([]);
let nextId = 0;
let nextSeq = 0;

export const bindingsRef = (): ShallowRef<Binding[]> => bindings;

export const addBindings = (entries: BindingEntry[], scope: ShortcutScope): (() => void) => {
  const seq = nextSeq++;
  const added = entries.map(({ chords, spec }): Binding => {
    const { inInput = false, repeat = false, run, when } = spec;
    const id = nextId++;
    return {
      chords,
      combo: canonical(chords),
      id,
      inInput,
      repeat,
      run,
      scope,
      seq,
      when,
    };
  });
  bindings.value = [...bindings.value, ...added];
  const ids = new Set(added.map((binding) => binding.id));
  return () => {
    bindings.value = bindings.value.filter((binding) => !ids.has(binding.id));
  };
};

const scopeIsLive = (scope: ShortcutScope): boolean => {
  if (scope.when && !toValue(scope.when)) return false;
  if (!scope.target) return true;
  const el = scope.target();
  if (!el?.isConnected) return false;
  return el.contains(document.activeElement) || (scope.activeOn === "Either" && el.matches(":hover"));
};

export const liveBindings = (): Binding[] =>
  orderBy(
    bindings.value.filter((binding) => scopeIsLive(binding.scope) && (!binding.when || toValue(binding.when))),
    [({ scope }) => LAYER_ORDER.indexOf(scope.layer), "seq"],
    ["asc", "desc"],
  );
