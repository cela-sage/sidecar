<script lang="ts" setup>
import { ChevronDown, Trash2 } from "@lucide/vue";
import { Titles } from "~~/shared/utils/titles";
import type { MascotState } from "~/components/claude/mascot.vue";

type Tone = "live" | "waits" | "quiet";

const { isBusy } = defineProps<{ isBusy: boolean; mascot: MascotState }>();
const picking = defineModel<boolean>("picking", { default: false });
defineEmits<{ close: [] }>();

const door = $door();

const isEmpty = computed(() => !door.thread.length);

const who = computed(() => {
  if (door.mode === "new") return { name: "Assistant", id: "new" };
  const title = door.assistant ? nameOf(door.assistant) : "";
  const parsed = Titles.parse(title);
  const after = parsed?.role ? parsed.words.slice(parsed.words.indexOf(parsed.role) + 1).join(" ") : "";
  return { name: "Assistant", id: after || door.key || "" };
});

const sub = computed<{ text: string; tone: Tone }>(() => {
  if (door.mode === "new") return { text: "No assistant yet · your message starts one", tone: "quiet" };
  const title = door.assistant ? nameOf(door.assistant) : (door.key ?? "");
  if (isBusy) return { text: `${title} · working`, tone: "live" };
  if (door.assistant?.status === "waiting") return { text: `${title} · waits on you`, tone: "waits" };
  return { text: `${title} · acts for you`, tone: "quiet" };
});
</script>

<template>
  <header class="head">
    <span class="perch"><ClaudeMascot :size="30" :state="mascot" /></span>
    <button
      class="pick plain-button focusable"
      data-region="door-pick"
      data-tip="The one Assistant, which keeps the whole history"
      type="button"
      aria-haspopup="menu"
      :aria-expanded="picking"
      @click="picking = !picking"
    >
      <span class="pick-name">{{ who.name }}</span>
      <span class="pick-id mono-meta">{{ who.id }}</span>
      <UiIcon class="pick-chevron" :icon="ChevronDown" size="xs" />
    </button>
    <span class="spacer" />
    <UiIconButton
      v-if="!isEmpty"
      :icon="Trash2"
      aria-label="Clear this thread"
      data-tip="Clear this thread"
      size="xs"
      @click="door.clear()"
    />
    <UiIconButton
      :icon="ChevronDown"
      aria-label="Collapse"
      data-tip="Collapse · {esc}"
      size="xs"
      @click="$emit('close')"
    />
  </header>
  <p class="sub mono-meta">
    <span class="sub-dot dot" :data-tone="sub.tone" /><span class="sub-text">{{ sub.text }}</span>
  </p>
</template>

<style scoped>
.head {
  @apply flex flex-none items-center gap-1.5 px-2 pt-2.5 pb-1;
}

.perch {
  @apply flex h-9 w-9.5 flex-none items-center justify-center;
}

.pick {
  @apply -ml-1 inline-flex h-7.5 min-w-0 items-center gap-1.75 rounded-full border-0 bg-transparent py-0 pr-2 pl-1.5 text-ink transition-colors duration-quick ease-out;
}

.pick[aria-expanded="true"] {
  @apply bg-surface-raised;
}

@media (hover: hover) and (pointer: fine) {
  .pick:hover {
    @apply bg-surface-raised;
  }
}

.pick-name {
  @apply flex-none ink-text-body-strong font-medium;
}

.pick-id {
  @apply min-w-0 truncate text-ink-secondary normal-case;
}

.pick-chevron {
  @apply flex-none text-ink-secondary;
}

.spacer {
  @apply flex-1;
}

.sub {
  @apply m-0 flex flex-none items-center gap-1.5 px-4 pb-2 text-ink-tertiary normal-case;
}

.sub-text {
  @apply min-w-0 truncate;
}

.sub-dot {
  @apply size-1.5 bg-ink-tertiary;
}

.sub-dot[data-tone="live"] {
  @apply breathe bg-invert;
}

.sub-dot[data-tone="waits"] {
  @apply bg-ink-secondary;
}
</style>
