<script lang="ts" setup>
import { Badge, Trace } from "@cela/design";
import type { Turn } from "~/utils/conversation/turn/list";

const { now, turn } = defineProps<{ isNewest: boolean; isOldest: boolean; now: number; turn: Turn }>();
const emit = defineEmits<{ step: [by: 1 | -1] }>();

const sidecar = $sidecar();
const isAskOpen = ref(false);
const isReplyOpen = ref(false);

const face = computed(() =>
  faceOf({
    name: "Claude",
    ...sidecar.session?.agent,
    role: sidecar.session?.seat?.role,
  }),
);

// The turn reads as the conversation drew it: its work folded to one trace line, then the words it ended on.
const reply = computed(() => {
  const rows = turn.reply ?? [];
  const said = rows.findLast((row) => row.role === "assistant" && row.kind !== "acting" && row.text.trim());
  const work = rows.filter((row) => row !== said && row.role === "assistant");
  const results = new Map(rows.flatMap((row) => (row.role === "system" && row.ref ? [[row.ref, row] as const] : [])));
  const line = said?.text.split("\n").find((one) => one.trim()) ?? ToolGroup.summaryOf(work);
  return rows.length ? { line, results, said, work } : undefined;
});

const eyebrow = computed(
  () => `${turn.isOpen ? `After turn ${turn.turn - 1}` : `Turn ${turn.turn}`} · ${When.age(turn.at, now)}`,
);
watch(
  () => turn.turn,
  () => {
    isAskOpen.value = false;
    isReplyOpen.value = false;
  },
);
</script>

<template>
  <header class="bar">
    <div class="line">
      <span class="eyebrow">{{ eyebrow }}</span>
      <Badge v-for="agent in turn.agents" :key="agent">{{ authorOf(agent) }}</Badge>
      <span class="spacer" />
      <ChromeAction
        class="step"
        :disabled="isNewest"
        icon="chevronUp"
        shape="inset"
        tip="Newer turn · {K}"
        @click="emit('step', -1)"
      />
      <ChromeAction
        class="step"
        :disabled="isOldest"
        icon="chevronDown"
        shape="inset"
        tip="Older turn · {J}"
        @click="emit('step', 1)"
      />
      <FaceListButton />
    </div>
    <button
      v-if="turn.prompt"
      class="ask plain-button"
      type="button"
      :aria-expanded="isAskOpen"
      @click="isAskOpen = !isAskOpen"
    >
      {{ turn.prompt }}
    </button>
    <p v-else class="ask" data-open="true">Agents kept working after turn {{ turn.turn - 1 }}</p>
    <Trace v-if="reply" v-model:open="isReplyOpen" :agent="face" :summary="reply.line">
      <div class="reply">
        <ConversationBlockGroup
          v-if="reply.work.length && sidecar.sessionKey"
          :conversation="sidecar.sessionKey"
          :is-live="false"
          :results="reply.results"
          :turns="reply.work"
        />
        <MarkdownMessage
          v-if="reply.said"
          can-run
          :conversation="sidecar.sessionKey"
          :turn="reply.said.id"
          :value="reply.said.text"
        />
      </div>
    </Trace>
    <div class="line">
      <VersionMeta :turn="turn" />
      <span class="spacer" />
      <span v-if="turn.files.length" class="group">
        <ReviewDisplay />
      </span>
    </div>
  </header>
</template>

<style scoped>
.bar {
  @apply flex flex-none flex-col items-stretch gap-2 border-b border-b-line px-3.5 pt-3 pb-2.5;
}

.line {
  @apply flex min-h-6.5 min-w-0 items-center gap-2;
}

.spacer {
  @apply flex-1;
}

.group {
  @apply inline-flex flex-none gap-1;
}

.eyebrow {
  @apply ink-text-caption text-ink-secondary;
}

.step:disabled {
  @apply cursor-default opacity-35;
}

/* Prompts run to 400 characters and replies have no bound, so both fold to three lines until asked. */
.ask {
  @apply m-0 line-clamp-3 text-left ink-text-body text-pretty wrap-anywhere whitespace-pre-line text-ink;
}

.ask[aria-expanded="true"],
.ask[data-open="true"] {
  @apply line-clamp-none;
}

p.ask {
  @apply text-ink-secondary;
}

.reply {
  @apply flex flex-col gap-2;
}
</style>
