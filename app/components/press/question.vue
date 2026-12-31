<script lang="ts" setup>
import { Button } from "@cela/design";
import type { PressStamp } from "~~/shared/utils/press/index.ts";
import { HelperSays } from "~/utils/helper/says";

defineOptions({ inheritAttrs: false });

const { press } = defineProps<{ press?: PressStamp }>();

const frame = useChatFrame();
const card = computed(() => (press?.card.kind === "question" ? press.card : undefined));
const { askHelper, kickerOf, lookOf, name, outcome, record, send } = usePressCard(() => press);
const picks = computed(() => PressChoices.ofOptions(card.value?.options ?? []));
const other = computed(() => record.value.other);
const canAskHelper = computed(
  () => !!frame && !!card.value?.isIdeas && (!other.value || other.value.state === "failed"),
);
</script>

<template>
  <PressCard
    v-if="card"
    v-bind="lookOf(outcome)"
    :by="name"
    :label="kickerOf('asks')"
    :picks="picks"
    :title="card.question"
    @pick="send"
  >
    <template v-if="canAskHelper" #foot>
      <div class="foot">
        <Button class="ask" variant="ghost" @click="askHelper">
          <HelperFace :size="20" />
          {{ HelperSays.ASK }}
        </Button>
      </div>
    </template>
    <template #other="{ isOpen, send: answer }">
      <PressOther v-if="other" :asker="name" :is-open="isOpen" :other="other" @pick="answer" />
    </template>
  </PressCard>
  <slot v-else />
</template>

<style scoped>
.foot {
  @apply flex pr-(--stamp-width,0px);
}

.ask {
  @apply -my-1 -ml-2 min-w-0 px-2 text-ink-secondary;
}
</style>
