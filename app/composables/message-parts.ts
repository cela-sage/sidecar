import { omit } from "es-toolkit";
import type { ComputedRef, InjectionKey, Ref } from "vue";
import type { PressControl, PressValues } from "~~/shared/utils/press/index.ts";

export interface DrawnPick {
  name: string;
  values: PressValues;
}

export interface MessageParts {
  drawn: Ref<DrawnPick | undefined>;
  held: Ref<PressValues | undefined>;
  join: (control: PressControl) => void;
  leave: (name: string) => void;
  reopen: (values: PressValues) => void;
  says: Ref<Record<string, string>>;
  set: (name: string, value: string) => void;
  text: ComputedRef<string>;
  values: ComputedRef<PressValues>;
}

export interface PartControl {
  isHeld: ComputedRef<boolean>;
  value: Ref<string>;
}

const KEY: InjectionKey<MessageParts> = Symbol("message-parts");

/** What the parts of one message share: what is written in its controls, what a drawing picked and what a press sent. */
export const provideMessageParts = (text: () => string): void => {
  const controls = ref<Record<string, PressControl>>({});
  const given = ref<PressValues>({});
  const held = ref<PressValues>();
  provide(KEY, {
    drawn: ref(),
    held,
    join: (control) => void (controls.value[control.name] = control),
    leave: (name) => void (controls.value = omit(controls.value, [name])),
    reopen: (values) => {
      held.value = undefined;
      given.value = { ...values, ...given.value };
    },
    says: ref({}),
    set: (name, value) => void (given.value[name] = value),
    text: computed(text),
    values: computed(() => {
      const written = Object.values(controls.value).map(({ name, value }) => [name, given.value[name] ?? value]);
      return { ...Object.fromEntries(written), ...held.value };
    }),
  });
};

export const useMessageParts = (): MessageParts | undefined => inject(KEY, undefined);

export const usePartControl = (control: () => PressControl): PartControl => {
  const parts = useMessageParts();
  const name = computed(() => control().name);
  watch(control, (now) => parts?.join(now), { immediate: true });
  watch(name, (_now, was) => parts?.leave(was));
  onScopeDispose(() => parts?.leave(name.value));
  return {
    isHeld: computed(() => !!parts?.held.value),
    value: computed({
      get: () => parts?.values.value[name.value] ?? control().value,
      set: (value) => parts?.set(name.value, value),
    }),
  };
};
