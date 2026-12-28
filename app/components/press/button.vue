<script lang="ts" setup>
import {
  PressButtons,
  PressSays,
  type PressButton,
  type PressStamp,
  type PressValues,
} from "~~/shared/utils/press/index.ts";
import { PressLines, type PressPick } from "~/utils/press";

defineOptions({ inheritAttrs: false });

const { press } = defineProps<{ press?: PressStamp }>();

const NOT_YET = "Not yet";

const frame = useChatFrame();
const reply = inject(ProseKeys.reply, undefined);
const parts = useMessageParts();
const links = useLinks();
const shell = $shell();
const root = useTemplateRef<HTMLElement>("root");
const card = computed(() => (press?.card.kind === "buttons" ? press.card : undefined));
const { kickerOf, lookOf, outcome, send } = usePressCard(() => press);

const conversation = computed(() => reply?.value?.conversation ?? "");
const drawn = computed(() => parts?.drawn.value);
const buttons = computed(() => card.value?.buttons ?? []);
const shown = computed(() =>
  buttons.value.filter(
    (one) => !PressButtons.isDrawn(one, parts?.text.value ?? "") || (!!one.name && one.name === drawn.value?.name),
  ),
);
const values = computed(() => ({ ...parts?.values.value, ...drawn.value?.values }));

const commandOf = (one: PressButton): string => PressButtons.deed(one, "run")?.command ?? "";
const gate = useShellGate({
  commands: () => buttons.value.map(commandOf).filter(Boolean),
  conversation: () => conversation.value,
  target: root,
});
const warnOf = (one: PressButton): string => one.warn ?? gate.warnOf(commandOf(one));

const asked = ref<PressButton>();
const single = computed(() => (shown.value.length === 1 ? shown.value[0] : undefined));
const lines = computed(() => (single.value ? PressLines.of(single.value, values.value) : []));

const pickOf = (one: PressButton, at: number): PressPick => {
  const detail = single.value
    ? ""
    : PressLines.of(one, values.value)
        .map(({ text }) => text)
        .join(", then ");
  return { act: "go", label: one.label, pick: one.label, ...filled({ detail }), ...(at ? {} : { tone: "primary" }) };
};

const picks = computed((): PressPick[] => {
  const { value: sure } = asked;
  if (sure)
    return [
      { act: "no", label: NOT_YET },
      { act: "go", label: `${sure.label} anyway`, pick: sure.label, tone: "primary" },
    ];
  return shown.value.length ? [{ act: "no", label: PressSays.NO }, ...shown.value.map(pickOf)] : [];
});

const go = async (one: PressButton, was: PressValues = {}): Promise<void> => {
  asked.value = undefined;
  await send({ act: "go", label: one.label, pick: one.label, values: { ...was, ...values.value } });
  const to = PressButtons.deed(one, "open")?.to;
  if (to && PressWorlds.isAnswered(outcome.value)) void links.open(PressButtons.fill(to, values.value));
};

const pick = (one: PressPick): void => {
  if (asked.value && one.act === "no") asked.value = undefined;
  else if (one.act === "no" && drawn.value && parts) parts.drawn.value = undefined;
  else if (one.act === "no") void send(one);
  else {
    const button = buttons.value.find(({ label }) => label === one.pick);
    if (button && !asked.value && warnOf(button)) asked.value = button;
    else if (button) void go(button);
  }
};

const pressed = computed(() => buttons.value.find(({ label }) => label === outcome.value?.said));
const run = computed(() => shell.of(conversation.value).find(({ id }) => id === outcome.value?.run));
watch(
  () => outcome.value?.run && conversation.value,
  (key) => key && void shell.load(key),
  { immediate: true },
);

const isWork = computed(() => typeof outcome.value?.did === "number");
const look = computed(() => {
  const now = lookOf(outcome.value);
  const { at, said } = outcome.value ?? {};
  return isWork.value ? { ...now, error: undefined, isBusy: false, ...filled({ at, said }) } : now;
});
const shows = computed(() => {
  const words = pressed.value && PressButtons.deed(pressed.value, "show")?.words;
  return words && PressButtons.fill(words, outcome.value?.values ?? {});
});

watch(
  outcome,
  (now) => {
    if (!now || !parts) return;
    if (now.state === "failed") parts.reopen(now.values ?? {});
    else parts.held.value = now.values ?? {};
  },
  { immediate: true },
);

const says = (text: string): void => {
  if (parts && pressed.value?.name) parts.says.value[pressed.value.name] = text;
};
</script>

<template>
  <div v-if="card" ref="root" class="buttons">
    <PressCard v-bind="look" :label="kickerOf('asks')" :picks="picks" @pick="pick">
      <template #picks>
        <PressDeeds class="does" :lines="lines" :warn="asked && warnOf(asked)" />
      </template>
      <template v-if="outcome && isWork && pressed" #after>
        <PressRun
          :at="outcome.at"
          :below="frame?.below"
          :can-retry="!lookOf(outcome).isBusy"
          class="run"
          :line="PressLines.of(pressed, outcome.values)[0]"
          :outcome="outcome"
          :run="run"
          :shows="shows"
          :title="pressed.title"
          @again="go(pressed, outcome.values)"
          @said="says"
        />
      </template>
    </PressCard>
  </div>
  <slot v-else />
</template>

<style scoped>
.buttons {
  @apply w-full;
}

.run {
  @apply mt-2.75;
}
</style>
