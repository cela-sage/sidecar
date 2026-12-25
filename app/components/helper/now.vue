<script lang="ts" setup>
import { Icon, type Agent } from "@cela/design";
import type { Helper } from "~~/shared/types/helper";
import { HelperSays } from "~/utils/helper/says";

const { helper } = defineProps<{ helper: Helper }>();

const helpers = $helper();
const nav = $nav();
const key = computed(() => HelperJob.keyOf(helper));
const talk = useTalk({ key });
const isOpen = ref(false);
const line = computed(() => {
  if (talk.isTyping.value) return talk.line.value;
  return helper.runs ? Activity.ofOrder(helper.runs) : undefined;
});
const agent = computed((): Agent | undefined =>
  talk.agent.value && !talk.isTyping.value ? { ...talk.agent.value, state: "working" } : talk.agent.value,
);
const isHeld = computed(() => helpers.isHeld(helper));

// Whoever reads the result here can still ask about it, so the little one goes home once its thread is left.
onBeforeUnmount(() => void helpers.see(helper));
</script>

<template>
  <button
    v-if="isHeld"
    class="asks plain-button focusable"
    type="button"
    @click="nav.go({ kind: 'conversation', key })"
  >
    Needs you to go on
    <Icon name="chevronRight" />
  </button>
  <p v-else-if="helper.phase === 'waiting'" class="waits">
    {{ HelperSays.WAITS }}
    <HelperSendHome :helper="helper" />
  </p>
  <p v-else-if="helper.phase === 'home'" class="waits">{{ HelperSays.homeOf(helper) }}</p>
  <ConversationNow
    v-else-if="helper.phase === 'working' && line"
    v-model:open="isOpen"
    class="now"
    :agent="agent"
    :can-open="talk.doing.value.turns.length > 0"
    :line="line"
  >
    <ConversationBlockWork
      :conversation="key"
      is-live
      :results="talk.live.results.value"
      :turns="talk.doing.value.turns"
    />
  </ConversationNow>
</template>

<style scoped>
.now,
.asks {
  @apply ml-12;
}

.waits {
  @apply m-0 ml-12 flex items-center gap-3 ink-text-body text-ink-secondary;
}

.asks {
  @apply flex h-9 items-center gap-1.5 self-start rounded-full border-0 bg-surface-raised pr-2.5 pl-4 ink-text-body font-medium text-ink transition-colors duration-quick ease-out;
}

.asks:hover {
  @apply bg-line;
}
</style>
