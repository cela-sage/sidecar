<script lang="ts" setup>
import { Check, ChevronDown, ChevronRight } from "@lucide/vue";

const {
  current,
  effort,
  hasHistory = false,
  isWaiting = false,
  note,
  offline,
  scope,
  tip,
} = defineProps<{
  current?: string;
  effort?: string;
  hasHistory?: boolean;
  isWaiting?: boolean;
  note?: string;
  offline?: string;
  scope: string;
  tip: string;
}>();

const emit = defineEmits<{ level: [level: string]; pick: [id: string] }>();

const models = $models();
const popover = useTemplateRef<{ close: () => void; open: () => void }>("popover");
const isOlder = ref(false);
const asking = ref<string>();

const running = computed(() => (effort ? SessionModels.levelOn(effort, current) : undefined));
const name = computed(() => {
  const model = current ? models.nameOf(current) : "Model";
  const suffix = note ?? running.value?.name;
  return suffix ? `${model} · ${suffix}` : model;
});
const olderName = computed(() => (current && models.isOlder(current) ? models.nameOf(current) : ""));
// Measured on 2.1.317: Claude Code warns of the re-read on every older model that takes effort, and on no 5.5 or 5.1.
const rereads = computed(() => hasHistory && models.isOlder(current) && SessionModels.takesEffort(current));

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
    emit("pick", id);
    return;
  }
  isOlder.value = false;
  asking.value = id;
};

const confirm = (): void => {
  const id = asking.value;
  close();
  if (id) emit("pick", id);
};

const pickLevel = (level: string): void => {
  if (SessionModels.lacks(level, current)) return;
  close();
  emit("level", level);
};

defineExpose({ open: () => popover.value?.open(), running });
</script>

<template>
  <UiPopover ref="popover" :estimated-height="420" placement="top" width="w-74">
    <template #trigger="{ open }">
      <button
        class="pick plain-button focusable"
        aria-haspopup="menu"
        :aria-expanded="open"
        :data-tip="tip"
        :data-waiting="isWaiting"
        type="button"
        @click="opened"
      >
        {{ name }}<UiIcon class="chevron" :icon="ChevronDown" size="xs" />
      </button>
    </template>
    <ConversationOffline v-if="offline" :reason="offline" />
    <div v-else-if="asking" class="confirm" role="alertdialog" :aria-label="`Switch to ${models.nameOf(asking)}?`">
      <span class="title">Switch to {{ models.nameOf(asking) }}?</span>
      <span class="about">The next reply re-reads the whole history, so it is slower and uses more tokens.</span>
      <span class="actions">
        <UiButton size="xs" variant="ghost" @click="asking = undefined">Back</UiButton>
        <UiButton size="xs" variant="primary" @click="confirm">Switch</UiButton>
      </span>
    </div>
    <div v-else class="menu" role="menu" aria-label="Model and effort">
      <div class="head">
        <span class="title">Model</span>
        <span class="mono-meta">{{ scope }}</span>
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
      <ModelLevels :current="current" :running="running?.id" @pick="pickLevel" />
      <span v-if="rereads" class="rereads" role="note">
        On this model the next reply re-reads the history, so it is slower and uses more tokens.
      </span>
    </div>
  </UiPopover>
</template>

<style scoped>
.pick {
  @apply inline-flex h-7 items-center gap-1.25 rounded-full border border-transparent bg-transparent pr-2 pl-2.5 ink-text-caption font-medium text-ink transition-colors duration-quick ease-out;
}

.pick[data-waiting="true"] {
  @apply text-ink-secondary;
}

.pick[aria-expanded="true"] {
  @apply border-line-strong bg-surface-raised;
}

@media (hover: hover) and (pointer: fine) {
  .pick:hover {
    @apply bg-surface-raised;
  }
}

.chevron {
  @apply text-ink-secondary;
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
  @apply ink-text-caption font-medium;
}

.item {
  @apply flex items-center gap-2.5 rounded-md border-0 bg-transparent px-2 py-1.75 text-left transition-colors duration-quick ease-out;
}

.item[aria-checked="true"] {
  @apply bg-surface-raised;
}

.item:hover,
.older:hover,
.older-item:hover {
  @apply bg-surface-raised;
}

.words {
  @apply flex min-w-0 flex-1 flex-col gap-0.5;
}

.name {
  @apply ink-text-caption font-medium text-ink;
}

.about {
  @apply ink-text-caption text-ink-secondary;
}

.check {
  @apply flex-none text-ink;
}

.rule {
  @apply mx-1.5 my-1 h-px bg-line;
}

.older {
  @apply flex h-8 items-center gap-2 rounded-md border-0 bg-transparent px-2 text-left ink-text-caption font-medium text-ink-secondary;
}

.older[aria-expanded="true"] {
  @apply bg-surface-raised text-ink;
}

.older-label {
  @apply flex-1;
}

.submenu {
  @apply absolute bottom-0 left-[calc(100%_+_--spacing(1.5))] flex w-52 flex-col gap-px rounded-lg border border-line bg-surface p-1 shadow-float;
}

.group {
  @apply flex flex-col gap-px;
}

.family {
  @apply px-2 pt-2 pb-0.75 ink-text-meta font-mono font-medium tracking-widest text-ink-tertiary uppercase;
}

.older-item {
  @apply flex h-7.5 items-center justify-between rounded-md border-0 bg-transparent px-2 text-left ink-text-caption font-medium text-ink;
}

.older-meta {
  @apply flex-none font-mono ink-text-caption text-ink;
}

.rereads {
  @apply px-2 pb-2 ink-text-caption text-pretty text-ink-secondary;
}
</style>
