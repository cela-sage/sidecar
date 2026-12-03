import { isRef, type MaybeRefOrGetter, onScopeDispose, toValue } from "vue";
import { attach, detachIfIdle } from "./dispatch";
import { type Active, type IsCombo, Layer } from "./keys";
import { parseCombo } from "./match";
import { addBindings, type BindingEntry, type Shortcut, type ShortcutScope } from "./registry";

export type ShortcutMap<M> = {
  [K in keyof M]: K extends string ? (IsCombo<K> extends true ? Shortcut : `not a shortcut: ${K}`) : never;
};

export interface ShortcutOptions {
  activeOn?: Active;
  dismiss?: () => void;
  group?: string;
  layer?: Layer;
  when?: MaybeRefOrGetter<boolean>;
}

export interface ShortcutHandle {
  stop: () => void;
}

type Target = MaybeRefOrGetter<HTMLElement | null | undefined>; // external contract: useTemplateRef is null before mount

const entriesOf = (map: Record<string, Shortcut>, { dismiss }: ShortcutOptions): BindingEntry[] => {
  const entries: BindingEntry[] = [];
  for (const [combo, value] of Object.entries(map)) {
    const chords = parseCombo(combo);
    if (!chords) {
      console.warn(`[shortcuts] ignoring unparseable combo "${combo}"`);
      continue;
    }
    entries.push({ chords, spec: typeof value === "function" ? { run: value } : value });
  }
  const escape = parseCombo("Escape");
  if (dismiss && escape) entries.push({ chords: escape, spec: { run: dismiss } });
  return entries;
};

const isTarget = (value: unknown): value is Target =>
  typeof value === "function" || isRef(value) || value instanceof HTMLElement;

// Disposed with its scope rather than on unmount, because a composable can run inside a detached effect scope.
export function useShortcuts<M extends Record<string, unknown>>(
  map: M & ShortcutMap<M>,
  options?: ShortcutOptions,
): ShortcutHandle;
export function useShortcuts<M extends Record<string, unknown>>(
  target: Target,
  map: M & ShortcutMap<M>,
  options?: ShortcutOptions,
): ShortcutHandle;
export function useShortcuts(
  first: Target | Record<string, Shortcut>,
  second?: Record<string, Shortcut> | ShortcutOptions,
  third?: ShortcutOptions,
): ShortcutHandle {
  const target = isTarget(first) ? first : undefined;
  const map = (target ? second : first) as Record<string, Shortcut>;
  const options = (target ? third : (second as ShortcutOptions | undefined)) ?? {};
  const scope: ShortcutScope = {
    activeOn: options.activeOn ?? "Either",
    group: options.group,
    layer: options.layer ?? Layer.Base,
    target: target ? () => toValue(target) ?? undefined : undefined,
    when: options.when,
  };
  const remove = addBindings(entriesOf(map, options), scope);
  attach();
  let isStopped = false;
  const stop = (): void => {
    if (isStopped) return;
    isStopped = true;
    remove();
    detachIfIdle();
  };
  onScopeDispose(stop, true);
  return { stop };
}
