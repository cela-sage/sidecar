<script lang="ts" setup>
import { Icon } from "@cela/design";
import { Steps } from "~/utils/ticket/steps";
import type { TaskMeta } from "~/utils/workstream/look";

const { by, meta } = defineProps<{ by: string; meta: TaskMeta }>();

const saved = $saved();
const nav = $nav();
const { cards } = $board();

const steps = computed(() => cards.stepsOf(meta, by));
const ask = computed(() => cards.askOf(meta));
const isFolded = computed(() => saved.chat.isTicketFolded);
const now = computed(() => (isFolded.value ? Steps.nowOf(steps.value)?.name : undefined));
</script>

<template>
  <div class="dock">
    <section aria-label="What it works on" class="card" data-region="ticket-card">
      <header class="top">
        <button class="open plain-button focusable" type="button" @click="nav.go({ kind: 'ticket', slug: meta.slug })">
          <Icon class="mark" name="ticket" />
          <span class="title">{{ meta.title }}</span>
          <span v-if="now" class="now">{{ now }}</span>
        </button>
        <button
          v-if="steps.length"
          :aria-expanded="!isFolded"
          aria-label="Its tasks"
          class="fold plain-button focusable"
          type="button"
          @click="saved.chat.isTicketFolded = !isFolded"
        >
          {{ Steps.countOf(steps) }}
          <Icon :name="isFolded ? 'chevronDown' : 'chevronUp'" :size="16" />
        </button>
      </header>
      <Transition name="grow">
        <div v-if="steps.length && !isFolded" class="part"><TicketSteps class="steps" :steps="steps" /></div>
      </Transition>
      <Transition name="grow">
        <div v-if="ask" class="part"><TicketCardAsk :by="by" :card="ask" /></div>
      </Transition>
    </section>
  </div>
</template>

<style scoped>
.dock {
  @apply chat-top;
}

.card {
  @apply chat-top-card;
}

.top {
  @apply flex h-9 flex-none items-center gap-3 pr-2.5 pl-3;
}

.open {
  @apply flex min-w-0 flex-1 items-center gap-2.5 border-0 bg-transparent p-0 text-left ink-text-body text-ink;
}

.mark {
  @apply flex-none text-ink-secondary;
}

.title {
  @apply min-w-0 truncate font-medium;
}

.now {
  @apply min-w-0 flex-1 truncate text-ink-secondary;
}

.fold {
  @apply flex flex-none items-center gap-2 border-0 bg-transparent p-0 ink-text-small text-ink-secondary transition-colors duration-quick ease-out hover:text-ink;
}

.part {
  @apply flex-none;
}

.steps {
  @apply px-3 pt-1 pb-2.5;
}

.grow-enter-active,
.grow-leave-active {
  @apply overflow-hidden transition-[height,opacity] duration-slow ease-out motion-reduce:transition-none;
  interpolate-size: allow-keywords;
}

.grow-enter-from,
.grow-leave-to {
  @apply h-0 opacity-0;
}
</style>
