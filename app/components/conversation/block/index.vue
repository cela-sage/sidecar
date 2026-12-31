<script lang="ts" setup>
import { Icon } from "@cela/design";
import type { Cast } from "~/utils/channel/cast";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";

const {
  block,
  cast,
  conversation,
  hasAbove = false,
  hasBelow = false,
  ids,
  isArriving = false,
  isBusy = false,
  isLast = false,
  results,
} = defineProps<{
  block: Exclude<ConversationBlock, { kind: "worked" }>;
  cast: Cast;
  conversation: string;
  hasAbove?: boolean;
  hasBelow?: boolean;
  ids: string[];
  isArriving?: boolean;
  isBusy?: boolean;
  isLast?: boolean;
  results: Map<string, ConversationTurn>;
}>();

const emit = defineEmits<{ pick: [answer: string] }>();

const usage = $usage();
</script>

<template>
  <ConversationYou
    v-if="block.kind === 'you'"
    :block="block"
    :cast="cast"
    :conversation="conversation"
    :has-above="hasAbove"
    :has-below="hasBelow"
    :ids="ids"
    :is-arriving="isArriving"
  />
  <ConversationBlockSaid
    v-else-if="block.kind === 'said'"
    :block="block"
    :cast="cast"
    :conversation="conversation"
    :has-above="hasAbove"
    :has-below="hasBelow"
    :is-arriving="isArriving"
    @pick="emit('pick', $event)"
  />
  <ConversationEventAside
    v-else-if="block.kind === 'aside'"
    :aside="block.aside"
    :at="block.at"
    :cast="cast"
    :conversation="conversation"
  />
  <ConversationEventAllowed v-else-if="block.kind === 'allowed'" :aim="block.aim" :turn="block.turn" />
  <ConversationYouFiles
    v-else-if="block.kind === 'pictures'"
    :at="block.at"
    :conversation="conversation"
    :has-above="hasAbove"
    :has-below="hasBelow"
    :pages="block.pages"
    :paths="block.paths"
    :tick="block.isQueued ? 'sent' : 'read'"
  />
  <div v-else-if="block.kind === 'ran'" class="ran">
    <p v-if="block.line" class="line">
      <Icon class="arrow" name="chevronRight" :size="12" />
      <span class="words">{{ block.line }}</span>
    </p>
    <ConversationBlockPrinted v-for="(text, at) in block.printed" :key="at" :conversation="conversation" :text="text" />
  </div>
  <ConversationBlockReport
    v-else-if="block.kind === 'note' && block.turn.out"
    :label="block.turn.text"
    :report="block.turn.out"
  />
  <ConversationBlockNote v-else-if="block.kind === 'note'" :text="block.turn.text" :tip="block.tip" />
  <ConversationBlockLead v-else-if="block.kind === 'lead'" :conversation="conversation" />
  <ConversationBlockSummary
    v-else-if="block.kind === 'summary'"
    :conversation="conversation"
    :label="Usage.compacted({ compaction: block.turn, measured: usage.of(conversation)?.compactions })"
    :row="block.turn.row"
  />
  <ConversationBlockStopped
    v-else-if="block.kind === 'fault'"
    :conversation="conversation"
    :is-last="isLast"
    :turn="block.turn"
  />
  <ConversationBlockGroup
    v-else-if="block.kind === 'group'"
    :conversation="conversation"
    :is-live="isBusy && isLast"
    :results="results"
    :turns="block.turns"
  />
  <ConversationBlockShell
    v-else-if="block.kind === 'shell'"
    :above="hasAbove"
    :at="block.at"
    :below="hasBelow"
    :conversation="conversation"
    :run="block.run"
    :shown="block.shown"
  />
  <ConversationBlockHelper
    v-else-if="block.kind === 'helper'"
    :above="hasAbove"
    :at="block.at"
    :below="hasBelow"
    :helper="block.helper"
  />
  <QuestionAsk v-else-if="block.kind === 'asking'" :ask="block.ask" />
  <ConversationBlockTools
    v-else-if="block.kind === 'tools'"
    :is-busy="isBusy"
    :results="results"
    :turns="block.turns"
  />
</template>

<style scoped>
.ran {
  @apply flex flex-col gap-1 ink-text-meta;
}

.line {
  @apply m-0 flex gap-2 text-ink;
}

.arrow {
  @apply mt-0.5 flex-none text-ink-tertiary;
}

.words {
  @apply min-w-0 wrap-anywhere;
}
</style>
