<script lang="ts" setup>
import { Icon } from "@cela/design";
import { useElementHover } from "@vueuse/core";
import { uniqBy } from "es-toolkit";
import type { StackCard } from "~/utils/notice/card/kind";

const SHOWN = 5;
const FACES = 3;

const { needs, waiting } = $notice();
const saved = $saved();
const isWhole = ref(false);

const list = useTemplateRef<HTMLElement>("list");
const isPointed = useElementHover(list);
watch(isPointed, (now) => (waiting.isPointed = now));
onBeforeUnmount(() => (waiting.isPointed = false));

// One more row takes no more room than the line that would say so.
const shown = computed(() =>
  isWhole.value || waiting.rows.length <= SHOWN + 1 ? waiting.rows : waiting.rows.slice(0, SHOWN),
);
const rest = computed(() => waiting.rows.slice(shown.value.length));
const open = computed(() => waiting.rows.flatMap(({ card, told }) => (told ? [] : [card])));
const first = computed(() => open.value[0]);
const finished = computed(() => (saved.chat.isWaitingFolded && waiting.rows.length ? [] : needs.here.finished));
const facesOf = (cards: StackCard[]): StackCard[] => uniqBy(cards, ({ name }) => name).slice(0, FACES);
</script>

<template>
  <Transition name="grow">
    <div v-if="waiting.rows.length || needs.here.finished.length" class="dock" :data-reading="!!waiting.opened">
      <section ref="list" aria-label="Waits for you" class="list" data-region="chief-waiting">
        <button
          v-if="waiting.rows.length"
          :aria-expanded="!saved.chat.isWaitingFolded"
          class="top plain-button focusable"
          type="button"
          @click="saved.chat.isWaitingFolded = !saved.chat.isWaitingFolded"
        >
          <template v-if="saved.chat.isWaitingFolded && first">
            <span class="faces">
              <ChiefWaitingFace v-for="card in facesOf(open)" :key="card.id" :card="card" :size="20" />
            </span>
            <b>{{ first.name }}</b>
            <span class="first">{{ AskCards.viewOf(first).headline }}</span>
            <span v-if="open.length > 1" class="count">and {{ open.length - 1 }} more</span>
          </template>
          <template v-else>
            <b>Waits for you</b>
            <span v-if="open.length" class="count">{{ open.length }}</span>
          </template>
          <Icon class="turn" :name="saved.chat.isWaitingFolded ? 'chevronDown' : 'chevronUp'" :size="16" />
        </button>
        <Transition name="grow">
          <div v-if="!saved.chat.isWaitingFolded" class="whole">
            <TransitionGroup class="rows" name="grow" tag="div">
              <div v-for="{ card, told } in shown" :key="card.id" class="slot">
                <ChiefWaitingTold v-if="told" :told="told" @undo="waiting.undo(card.id)" />
                <ChiefWaitingRow v-else :card="card" />
              </div>
            </TransitionGroup>
            <button v-if="rest.length" class="more plain-button focusable" type="button" @click="isWhole = true">
              <span class="faces">
                <ChiefWaitingFace
                  v-for="card in facesOf(rest.map((one) => one.card))"
                  :key="card.id"
                  :card="card"
                  :size="20"
                />
              </span>
              {{ rest.length }} more
            </button>
          </div>
        </Transition>
        <ChiefWaitingFinished v-if="finished.length" :cards="finished" />
      </section>
    </div>
  </Transition>
</template>

<style scoped>
.dock {
  @apply relative z-1 mx-auto box-border flex max-h-3/5 min-h-0 w-full max-w-220 flex-none flex-col px-4 pt-3;
}

/* What is read to answer needs more room than the chat does for that moment. */
.dock[data-reading="true"] {
  @apply max-h-4/5;
}

/* The chat runs under the list, so its lines fade there instead of being cut. */
.dock::after {
  @apply pointer-events-none absolute inset-x-0 top-full h-6 bg-linear-to-b from-surface to-transparent content-[""];
}

.list {
  @apply flex min-h-0 scrollbar-thin flex-col overflow-y-auto rounded-xl bg-surface-raised p-1.5 [--ink-fill:var(--surface)];
}

.top,
.more {
  @apply box-border flex h-9 w-full flex-none items-center gap-2 rounded-lg border-0 bg-transparent pr-2.5 pl-3 text-left ink-text-small text-ink;
}

.top b {
  @apply flex-none font-medium;
}

.first {
  @apply min-w-0 truncate;
}

.count,
.turn {
  @apply flex-none text-ink-secondary;
}

.turn {
  @apply ml-auto;
}

.more {
  @apply text-ink-secondary transition-colors duration-quick ease-out hover:text-ink;
}

.faces {
  @apply flex flex-none gap-0.5;
}

.whole,
.rows {
  @apply flex flex-none flex-col;
}

.grow-enter-active,
.grow-leave-active {
  @apply overflow-hidden transition-[height,opacity] duration-slow ease-out;
  interpolate-size: allow-keywords;
}

.grow-enter-from,
.grow-leave-to {
  @apply h-0 opacity-0;
}

@media (prefers-reduced-motion: reduce) {
  .grow-enter-active,
  .grow-leave-active {
    @apply transition-none;
  }
}
</style>
