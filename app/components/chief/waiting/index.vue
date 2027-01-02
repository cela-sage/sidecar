<script lang="ts" setup>
import { Icon } from "@cela/design";
import { useElementHover } from "@vueuse/core";
import { uniqBy } from "es-toolkit";
import type { StackCard } from "~/utils/notice/card/kind";

const SHOWN = 5;
const FACES = 3;

const { needs, waiting } = $notice();
const saved = $saved();
const names = $names();
const isWhole = ref(false);

const list = useTemplateRef<HTMLElement>("list");
const isPointed = useElementHover(list);
watch(isPointed, (now) => (waiting.isPointed = now));
onBeforeUnmount(() => (waiting.isPointed = false));

const follow = $follow();
const sidecar = $sidecar();
const sought = computed(() => {
  const { ask, key } = follow.landing ?? {};
  return key === sidecar.sessionKey ? waiting.rows.findIndex(({ card }) => card.id === ask) : -1;
});
const bring = (place: number): void => {
  const id = waiting.rows[place]?.card.id;
  if (!id) return;
  follow.landed();
  saved.chat.isWaitingFolded = false;
  if (place >= SHOWN) isWhole.value = true;
  if (waiting.opened !== id) waiting.turn(id);
};
watch(sought, bring, { flush: "post", immediate: true });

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
            <span class="first">{{ names.named(AskCards.viewOf(first).headline) }}</span>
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
  @apply chat-top;
}

.dock[data-reading="true"] {
  @apply max-h-4/5;
}

.list {
  @apply chat-top-card;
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
