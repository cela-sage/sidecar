<script lang="ts" setup>
import { AgentAvatar } from "@cela/design";
import { vHug } from "~/utils/hug";
import type { Seat } from "~/utils/project";

const { seat } = defineProps<{ seat: Seat }>();

const FACE = 96;

const { ask, chief, flow, rules } = $project();
const { status } = $setup();
const root = useTemplateRef<HTMLElement>("root");

const isInstalling = computed(() => flow.step === "setup" && status.state?.kind === "installing");
const state = computed(() => (ask.isTyping || isInstalling.value ? "thinking" : "idle"));
const isFirstUp = computed(() => flow.step === "folders" || flow.step === "setup");
const { said, scene } = useStageSaid();
const isTyping = computed(() => ask.isTyping && !chief.saying);
// A download goes on whatever is asked meanwhile.
const shown = computed(() => (isTyping.value ? said.value.filter(({ look }) => look === "download") : said.value));

watch(
  () => ask.nods,
  () => root.value?.querySelector("ink-avatar")?.play("nod"),
);
</script>

<template>
  <div
    ref="root"
    class="chief"
    :data-step="flow.step"
    :data-ruling="!!rules.open"
    :style="{ '--s': seat.size / FACE, '--size': `${seat.size}px`, '--x': `${seat.at[0]}px`, '--y': `${seat.at[1]}px` }"
  >
    <TransitionGroup appear aria-live="polite" class="says" data-leaves name="say" tag="div">
      <p v-if="isTyping" key="typing" class="say"><ProjectDots /></p>
      <template v-for="one in shown" :key="`${scene} ${one.text}`">
        <ProjectDownload v-if="one.look === 'download'" class="say" :data-look="one.look" />
        <p v-else v-hug class="say" :data-live="one.text === DraftTalk.LIVE" :data-look="one.look">{{ one.text }}</p>
      </template>
    </TransitionGroup>
    <span class="face" data-film="Chief of Staff" :data-space="isFirstUp ? 'chief' : undefined" data-space-move="carry">
      <AgentAvatar
        class="drawn"
        follow="pointer"
        :size="FACE"
        v-bind="faceOf({ name: 'Chief of Staff', role: 'EA', state })"
      />
    </span>
  </div>
</template>

<style scoped>
.chief {
  @apply pointer-events-none absolute top-0 left-0 z-2 size-0 translate-x-(--x) translate-y-(--y) transition-[translate] duration-travel ease-in-out motion-reduce:transition-none;
}

.face {
  @apply absolute -top-12 -left-12 grid size-24 scale-(--s) leading-none transition-[scale,opacity] duration-travel ease-in-out motion-reduce:transition-none;
}

.chief[data-ruling="true"] .face,
.chief[data-step="name"] .face {
  @apply opacity-0 transition-[scale] duration-travel;
}

.says {
  @apply absolute bottom-[calc(var(--size)/2+--spacing(4))] left-0 flex w-0 flex-col items-center gap-1.5 transition-[bottom] duration-travel ease-in-out motion-reduce:transition-none;
}

/* What a lead wears stands over its head. */
.chief[data-ruling="true"] .says {
  @apply bottom-[calc(var(--size)/2+--spacing(8))];
}

.say {
  @apply relative m-0 w-max max-w-170 rounded-bubble-lg bg-surface-raised px-6.5 pt-3.25 pb-3.75 text-center ink-text-title leading-9 font-medium text-balance text-ink;
  transform-origin: 50% 160%;
}

.say[data-look="code"] {
  @apply font-mono text-xl;
}

.say[data-look="download"] {
  @apply w-130 text-left;
}

.say:last-child::after {
  @apply absolute -bottom-1.25 left-1/2 -ml-2.25 size-4.5 rotate-45 rounded-xs bg-inherit content-[""];
}

.say-enter-active {
  @apply transition-[scale,opacity] duration-arrive ease-out motion-reduce:transition-none;
}

.say-enter-from {
  @apply scale-50 opacity-0;
}

.say-leave-active {
  @apply absolute bottom-0 transition-opacity duration-quick ease-out motion-reduce:transition-none;
}

.say-leave-to {
  @apply opacity-0;
}

.say-move {
  @apply transition-transform duration-slow ease-out motion-reduce:transition-none;
}
</style>
