<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";
import { BlockedWords } from "~~/shared/utils/permission";
import { shorten } from "~~/shared/utils/text";

const LINE_CHARS = 60;

const { aim, turn } = defineProps<{ aim?: string; turn: ConversationTurn }>();

const copy = useCopy();
const names = useAimNames();

const isCommand = computed(() => turn.call?.kind === "run");
const whole = computed(() =>
  isCommand.value ? turn.text : JSON.stringify(BlockedWords.calledOf(turn.text).input, undefined, 2),
);
const does = computed(() => {
  const [row] = ToolRows.of({ turns: [turn], results: new Map(), isBusy: true, names });
  return aim ?? [row?.label, row?.target].filter(Boolean).join(" ");
});
</script>

<template>
  <ConversationEvent :at="turn.at">
    You allowed:
    <code v-if="isCommand && !aim">{{ shorten(turn.text, LINE_CHARS) }}</code>
    <template v-else>{{ does }}</template>
    <template #opened>
      <div class="whole group/block">
        <pre class="command" tabindex="0">{{ whole }}</pre>
        <BlockTools>
          <Tooltip label="Copy">
            <IconButton icon="copy" label="Copy" size="sm" @click="copy(whole)" />
          </Tooltip>
        </BlockTools>
      </div>
    </template>
  </ConversationEvent>
</template>

<style scoped>
.whole {
  @apply relative min-w-0;
}

.command {
  @apply m-0 max-h-80 overflow-y-auto pr-10 ink-text-meta font-mono wrap-anywhere whitespace-pre-wrap text-ink-secondary;
}
</style>
