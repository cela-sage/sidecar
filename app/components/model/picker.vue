<script lang="ts" setup>
import type { Talk } from "~/composables/conversation/talk";

const { name, shelf, talk } = defineProps<{ name: string; shelf?: HTMLElement; talk: Talk }>();

const isOpen = defineModel<boolean>("open", { default: false });

const { choice } = $conversation();
const { list } = $command();
const models = $models();
const { effort, isDropped, isPicked, isWaiting, model } = useModelPick(talk);

const key = computed(() => talk.key.value);
const running = computed(() => (effort.value ? SessionModels.levelOn(effort.value, model.value) : undefined));
const note = computed(() => {
  if (choice.waiting[key.value]) return "after this turn";
  return isWaiting.value ? "waiting" : running.value?.name;
});

const pickModel = (close: () => void, id: string): void => {
  close();
  void choice.setModel({ key: key.value, model: id });
};

const pickLevel = (close: () => void, level: string): void => {
  close();
  if (isPicked.value || level !== running.value?.id)
    void list.run({ key: key.value, command: { name: "effort", args: level } });
};

// A Stop drops what Claude Code had queued, a pick included, so a pick still missing once the conversation is idle goes once more.
watch(isDropped, (dropped) => {
  if (dropped) void choice.resendModel(key.value);
});
</script>

<template>
  <ComposerDropdown
    v-model:open="isOpen"
    :conversation="key"
    :is-ready="!!model || talk.live.isReplayed.value"
    :name="name"
    region="model-pick"
    :shelf="shelf"
    :tip="`What ${name} runs on`"
  >
    {{ model ? models.nameOf(model) : "Model" }}
    <template v-if="note" #note>
      <span class="note">{{ note }}</span>
    </template>
    <template #list="{ close }">
      <ModelMenu
        :current="model"
        :effort="effort"
        :has-history="!!talk.live.stream.value.length"
        :scope="name"
        @done="close"
        @level="pickLevel(close, $event)"
        @pick="pickModel(close, $event)"
      />
    </template>
  </ComposerDropdown>
</template>

<style scoped>
.note {
  @apply flex-none text-ink-tertiary;
}
</style>
