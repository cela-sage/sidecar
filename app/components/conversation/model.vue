<script lang="ts" setup>
import { Check, ChevronDown, ChevronRight } from "@lucide/vue";

const {
  current,
  effort,
  hasHistory = false,
  isHeld = false,
  isPicked = false,
  isResent = false,
  isWaiting = false,
} = defineProps<{
  current?: string;
  effort?: string;
  hasHistory?: boolean;
  isHeld?: boolean;
  isPicked?: boolean;
  isResent?: boolean;
  isWaiting?: boolean;
}>();

const sc = useSidecar();
const prompt = $prompt();
const models = $models();
const presence = $presence();
const forms = $commandForms();
const popover = useTemplateRef<{ close: () => void; open: () => void }>("popover");
const isOlder = ref(false);
const asking = ref<string>();

const running = computed(() => (effort ? SessionModels.levelOn(effort, current) : undefined));
const name = computed(() => {
  const model = current ? SessionModels.nameOf(current) : "Model";
  if (isHeld) return `${model} · after this turn`;
  if (isWaiting) return `${model} · waiting`;
  return running.value ? `${model} · ${running.value.name}` : model;
});
const tip = computed(() => {
  if (isHeld && current) return `Switches to ${SessionModels.nameOf(current)} when this turn ends`;
  if (isWaiting && current) {
    const name = SessionModels.nameOf(current);
    return isResent
      ? `The first pick of ${name} did not land, so it was sent again and has not landed yet`
      : `The switch to ${name} has not landed yet`;
  }
  return "Model and effort for this session · /model, /effort";
});
const olderName = computed(() => (current && models.isOlder(current) ? SessionModels.nameOf(current) : ""));
// Measured on 2.1.317: Claude Code warns of the re-read on every older model that takes effort, and on no 5.5 or 5.1.
const rereads = computed(() => hasHistory && models.isOlder(current) && SessionModels.takesEffort(current));

watchEffect(() => {
  if (!popover.value || forms.pickAsked !== sc.sessionKey.value) return;
  forms.pickAsked = undefined;
  popover.value.open();
});

const opened = (): void => {
  asking.value = undefined;
  void models.load();
};

const close = (): void => {
  popover.value?.close();
  isOlder.value = false;
  asking.value = undefined;
};

const pick = (id: string): void => {
  if (id === current) return close();
  if (!hasHistory) {
    close();
    void prompt.pick(id);
    return;
  }
  isOlder.value = false;
  asking.value = id;
};

const confirm = (): void => {
  const id = asking.value;
  close();
  if (id) void prompt.pick(id);
};

const pickLevel = (level: string): void => {
  if (SessionModels.lacks(level, current)) return;
  close();
  if ((isPicked || level !== running.value?.id) && sc.sessionKey.value)
    void prompt.run({ key: sc.sessionKey.value, command: { name: "effort", args: level } });
};
</script>

<template>
  <UiPopover ref="popover" :estimated-height="420" placement="top" width="w-74">
    <template #trigger="{ open }">
      <button
        class="pick plain-button focusable"
        aria-haspopup="menu"
        :aria-expanded="open"
        :data-tip="tip"
        :data-waiting="isWaiting || isHeld"
        type="button"
        @click="opened"
      >
        {{ name }}<UiIcon class="chevron" :icon="ChevronDown" size="xs" />
      </button>
    </template>
    <ConversationOffline v-if="presence.isOffline" reason="Offline, so it can't change model or effort" />
    <div
      v-else-if="asking"
      class="confirm"
      role="alertdialog"
      :aria-label="`Switch to ${SessionModels.nameOf(asking)}?`"
    >
      <span class="title">Switch to {{ SessionModels.nameOf(asking) }}?</span>
      <span class="about">The next reply re-reads the whole history, so it is slower and uses more tokens.</span>
      <span class="actions">
        <UiButton size="xs" variant="ghost" @click="asking = undefined">Back</UiButton>
        <UiButton size="xs" variant="primary" @click="confirm">Switch</UiButton>
      </span>
    </div>
    <div v-else class="menu" role="menu" aria-label="Model and effort">
      <div class="head">
        <span class="title">Model</span>
        <span class="mono-meta">this session</span>
      </div>
      <button
        v-for="one in models.list.current"
        :key="one.id"
        class="item plain-button focusable"
        :aria-checked="one.id === current"
        :data-tip="one.id"
        role="menuitemradio"
        type="button"
        @click="pick(one.id)"
      >
        <span class="words">
          <span class="name">{{ one.name }}</span>
          <span class="about">{{ one.about }}</span>
        </span>
        <UiIcon v-if="one.id === current" class="check" :icon="Check" size="xs" />
      </button>
      <button
        class="older plain-button focusable"
        aria-haspopup="menu"
        :aria-expanded="isOlder"
        role="menuitem"
        type="button"
        @click="isOlder = !isOlder"
      >
        <span class="older-label">Older models</span>
        <span v-if="olderName" class="older-meta">{{ olderName }}</span>
        <UiIcon :icon="ChevronRight" size="xs" />
      </button>
      <div v-if="isOlder" class="submenu" role="menu" aria-label="Older models">
        <div v-for="group in models.list.older" :key="group.family" class="group">
          <span class="family">{{ group.family }}</span>
          <button
            v-for="one in group.models"
            :key="one.id"
            class="older-item plain-button focusable"
            :aria-checked="one.id === current"
            :data-tip="one.id"
            role="menuitemradio"
            type="button"
            @click="pick(one.id)"
          >
            {{ one.name }}
            <UiIcon v-if="one.id === current" class="check" :icon="Check" size="xs" />
          </button>
        </div>
      </div>
      <span class="rule" aria-hidden="true" />
      <div class="level-head">
        <span class="title">Effort</span>
        <span v-if="!SessionModels.takesEffort(current)" class="mono-meta">not on this model</span>
      </div>
      <div class="levels" role="radiogroup" aria-label="Effort">
        <button
          v-for="one in SessionModels.efforts"
          :key="one.id"
          class="level plain-button focusable"
          :aria-checked="one.id === running?.id"
          :aria-disabled="SessionModels.lacks(one.id, current)"
          :data-tip="SessionModels.tipOf(one, current)"
          role="radio"
          type="button"
          @click="pickLevel(one.id)"
        >
          {{ one.short }}
        </button>
      </div>
      <span v-if="rereads" class="rereads" role="note">
        On this model the next reply re-reads the history, so it is slower and uses more tokens.
      </span>
    </div>
  </UiPopover>
</template>

<style scoped>
.pick {
  @apply inline-flex h-7 items-center gap-1.25 rounded-full border border-transparent bg-transparent pr-2 pl-2.5 typo-caption font-semibold text-fg transition-colors duration-(--duration-fast) ease-out;
}

.pick[data-waiting="true"] {
  @apply text-muted;
}

.pick[aria-expanded="true"] {
  @apply border-border-strong bg-sunken;
}

@media (hover: hover) and (pointer: fine) {
  .pick:hover {
    @apply bg-sunken;
  }
}

.chevron {
  @apply text-muted;
}

.menu {
  @apply relative flex flex-col gap-0.5 p-1;
}

.confirm {
  @apply flex flex-col gap-2 p-3.5;
}

.actions {
  @apply mt-1 flex justify-end gap-1.5;
}

.head {
  @apply flex items-center gap-2 px-2 pt-2 pb-1;
}

.title {
  @apply typo-caption font-bold;
}

.item {
  @apply flex items-center gap-2.5 rounded-lg border-0 bg-transparent px-2 py-1.75 text-left transition-colors duration-(--duration-fast) ease-out;
}

.item[aria-checked="true"] {
  @apply bg-sunken;
}

.item:hover,
.older:hover,
.older-item:hover {
  @apply bg-primary-soft;
}

.words {
  @apply flex min-w-0 flex-1 flex-col gap-0.5;
}

.name {
  @apply typo-caption font-semibold text-fg;
}

.about {
  @apply typo-caption text-muted;
}

.check {
  @apply flex-none text-fg;
}

.rule {
  @apply mx-1.5 my-1 h-px bg-border;
}

.older {
  @apply flex h-8 items-center gap-2 rounded-lg border-0 bg-transparent px-2 text-left typo-caption font-medium text-muted;
}

.older[aria-expanded="true"] {
  @apply bg-sunken text-fg;
}

.older-label {
  @apply flex-1;
}

.submenu {
  @apply absolute bottom-0 left-[calc(100%_+_--spacing(1.5))] flex w-52 flex-col gap-px rounded-xl border border-border bg-raised p-1 shadow-lg;
}

.group {
  @apply flex flex-col gap-px;
}

.family {
  @apply px-2 pt-2 pb-0.75 typo-mono-pico font-mono font-medium tracking-widest text-subtle uppercase;
}

.older-item {
  @apply flex h-7.5 items-center justify-between rounded-lg border-0 bg-transparent px-2 text-left typo-caption font-medium text-fg;
}

.older-meta {
  @apply flex-none font-mono typo-meta text-fg;
}

.level-head {
  @apply flex items-center gap-2 px-2 pt-1 pb-0.5;
}

.rereads {
  @apply px-2 pb-2 typo-caption text-pretty text-muted;
}

.levels {
  @apply mx-1 mt-0.5 mb-1.5 grid grid-cols-5 gap-0.5 rounded-lg bg-sunken p-0.5;
}

.level {
  @apply h-6.5 min-w-0 rounded-md border-0 bg-transparent typo-caption font-semibold text-muted transition-colors duration-(--duration-fast) ease-out;
}

.level:hover {
  @apply text-fg;
}

.level[aria-checked="true"] {
  @apply bg-raised text-fg shadow-sm;
}

.level[aria-disabled="true"] {
  @apply text-muted opacity-45;
}
</style>
