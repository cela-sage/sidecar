<script lang="ts" setup>
import { Agent, ErrorLine } from "@cela/design";
import { askerFace } from "~/components/chief/waiting/face.vue";
import type { EscalationCard } from "~/utils/notice/card/kind";

const { by, card } = defineProps<{ by?: string; card: EscalationCard }>();

const { needs } = $notice();

const names = $names();
const view = computed(() => AskCards.viewOf(card));
const face = computed(() => askerFace(card));
const color = computed(() => face.value && Agent.hue(Agent.colorOf(face.value)));
const isOther = computed(() => !!card.speaker?.key && card.speaker.key !== by);
const failure = computed(() => needs.failures[card.id]);
</script>

<template>
  <div class="ask" data-region="ticket-ask" :style="{ '--ink-who': color }">
    <div class="said">
      <ChiefWaitingFace v-if="isOther" :card="card" class="face" :size="24" />
      <div class="words">
        <p class="headline">{{ names.named(view.headline) }}</p>
        <p v-if="view.why" class="why">{{ names.named(view.why) }}</p>
      </div>
    </div>
    <QuestionAnswers
      :by="card.name"
      class="answers"
      :is-answering="needs.sending[card.id]"
      :options="card.options"
      :question="view.headline"
      size="sm"
      @pick="needs.reply(card, { pick: $event })"
    />
    <ErrorLine v-if="failure" class="failed" :text="failure" />
  </div>
</template>

<style scoped>
.ask {
  @apply flex flex-wrap items-center gap-x-3 gap-y-2.5 rounded-lg px-3 py-2.5;
  background: color-mix(in oklab, var(--ink-who, var(--surface-raised)) 20%, var(--surface-raised));
}

.face {
  @apply flex-none;
}

.said {
  @apply flex min-w-0 flex-[1_1_--spacing(40)] items-start gap-2.5;
}

.words {
  @apply flex min-w-0 flex-1 flex-col;
}

.headline,
.why {
  @apply m-0 text-pretty wrap-anywhere;
}

.headline {
  @apply ink-text-body font-medium text-ink;
}

.why {
  @apply ink-text-small text-ink-secondary;
}

.answers {
  @apply ink-text-body;
}

.answers[data-list="true"],
.failed {
  @apply w-full;
}
</style>
