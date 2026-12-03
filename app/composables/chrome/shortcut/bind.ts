import { type MaybeRefOrGetter, onScopeDispose, toValue } from "vue";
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
  target?: MaybeRefOrGetter<HTMLElement | null | undefined>; // external contract: useTemplateRef is null before mount
  when?: MaybeRefOrGetter<boolean>;
}

export interface ShortcutHandle {
  stop: () => void;
}

const isShortcut = (value: unknown): value is Shortcut =>
  typeof value === "function" || (typeof value === "object" && !!value && "run" in value);

const entriesOf = (map: Record<string, unknown>, { dismiss }: ShortcutOptions): BindingEntry[] => {
  const entries: BindingEntry[] = [];
  for (const [combo, value] of Object.entries(map)) {
    const chords = parseCombo(combo);
    if (!chords || !isShortcut(value)) {
      console.warn(`[shortcuts] ignoring "${combo}", which is no key or no handler`);
      continue;
    }
    entries.push({ chords, spec: typeof value === "function" ? { run: value } : value });
  }
  const escape = parseCombo("Escape");
  if (dismiss && escape) entries.push({ chords: escape, spec: { run: dismiss } });
  return entries;
};

// Disposed with its scope rather than on unmount, because a composable can run inside a detached effect scope.
export const useShortcuts = <M extends Record<string, unknown>>(
  map: M & ShortcutMap<M>,
  options: ShortcutOptions = {},
): ShortcutHandle => {
  const { activeOn = "Either", group, layer = Layer.Base, target, when } = options;
  const scope: ShortcutScope = {
    activeOn,
    group,
    layer,
    target: target ? () => toValue(target) ?? undefined : undefined,
    when,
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
};
