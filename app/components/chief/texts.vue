<script lang="ts" setup>
import { onClickOutside } from "@vueuse/core";

const chief = $chief();
const press = $press();
const root = useTemplateRef<HTMLElement>("root");
const from = ref(0);
const pressed = ref<string>();

watch(
  () => chief.textsFrom,
  (at) => (from.value = at ?? from.value),
  { immediate: true },
);

const conversation = computed(() => chief.talk);
const talk = useTalk({ key: conversation, since: () => from.value });
const said = computed(() =>
  talk.blocks.value.flatMap((block) => {
    if (block.kind !== "said" || !block.turn.text) return [];
    return [{ key: block.key, text: block.turn.text, turn: block.turn.id }];
  }),
);

const onPress = ({ target }: MouseEvent, turn?: string): void => {
  if (!(target instanceof Element)) return;
  if (target.closest('[data-region="press-card"] button')) pressed.value = turn;
  else if (!target.closest("a, button") && !getSelection()?.toString()) chief.call();
};

// The chat opens once the answer is in, so one that never got there says so right where it was pressed.
const isAnswered = computed(
  () => !!pressed.value && !!press.of({ card: 0, conversation: conversation.value, turn: pressed.value }).card,
);
watch(isAnswered, (now) => now && chief.call());
onClickOutside(root, chief.fold);
</script>

<template>
  <div v-if="said.length" ref="root" aria-live="polite" class="told" data-region="chief-texts">
    <div v-for="{ key, text, turn } in said" :key="key" @click="onPress($event, turn)">
      <ConversationWords :conversation="conversation" :turn="turn" :value="text" />
    </div>
  </div>
</template>

<style scoped>
.told {
  @apply flex cursor-pointer flex-col gap-3 pt-3 pr-4 pb-4 pl-13.5 [--ink-fill:var(--surface)] [--surface-raised:var(--surface)];
}
</style>
