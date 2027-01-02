<script lang="ts" setup>
import { Button, Icon } from "@cela/design";
import type { PressStamp } from "~~/shared/utils/press/index.ts";
import { HelperSays } from "~/utils/helper/says";

defineOptions({ inheritAttrs: false });

const { press } = defineProps<{ press?: PressStamp }>();

const inChat = !!useAfterBubble();
const names = $names();
const card = computed(() => (press?.card.kind === "question" ? press.card : undefined));
const { askHelper, closes, kickerOf, lookOf, name, outcome, record, send } = usePressCard(() => press);
const picks = computed(() => PressChoices.ofOptions(card.value?.options ?? []));
const other = computed(() => record.value.other);
const closing = computed(() => {
  const [first, ...rest] = closes.value;
  return rest.length ? plural(closes.value.length, "other question") : first && `“${names.named(first.asks)}”`;
});
const canAskHelper = computed(
  () => inChat && !!card.value?.isIdeas && (!other.value || other.value.state === "failed"),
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
    <template v-if="closing || canAskHelper" #foot>
      <div class="foot">
        <p v-if="closing" class="closes">
          <Icon name="link" :size="14" />
          <span class="line">Your answer also closes {{ closing }}</span>
        </p>
        <Button v-if="canAskHelper" @click="askHelper">
          <HelperFace class="translate-y-0.75" :size="20" />
          {{ HelperSays.ASK }}
        </Button>
      </div>
    </template>
    <template #other="{ isBusy, isOpen, send: answer }">
      <PressOther v-if="other" :asker="name" :is-busy="isBusy" :is-open="isOpen" :other="other" @pick="answer" />
    </template>
  </PressCard>
  <slot v-else />
</template>

<style scoped>
.foot {
  @apply flex flex-col items-start gap-3 pr-(--stamp-width,0px);
}

.closes {
  @apply m-0 flex max-w-full items-center gap-2 ink-text-small text-ink-secondary;
}

.line {
  @apply truncate;
}
</style>
