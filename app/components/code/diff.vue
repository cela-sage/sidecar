<script lang="ts" setup>
import { Button } from "@cela/design";
import type { CodeShownDiff } from "~/stores/code/tabs";

const { shown } = defineProps<{ shown: CodeShownDiff }>();

const { place } = $code();
const turn = useCodeTurn();
const isDirty = ref(false);
const viewer = useTemplateRef<{ save: () => Promise<void> }>("viewer");

const { data, error } = useApi(() => api.git.diff(shown.at, shown.ask), {
  watch: () => shown.ask.scope === "work" && turn.value,
});
const file = computed(() => (data.value && "file" in data.value ? data.value.file : undefined));

// Every line of a new or a deleted file would be coloured, so it reads as plain code.
const whole = computed(() => {
  const { current, isDeleted, isNew, original } = file.value ?? {};
  if (isNew) return current;
  return isDeleted ? original : undefined;
});
const { marks, point, press } = useCodeTicks({
  file: () => file.value,
  isDirty: () => isDirty.value,
  shown: () => shown,
});
const isOnDisk = computed(() => shown.isOpened && (!!said.value || !!file.value?.isNew));
const said = computed(() => {
  if (data.value && "reason" in data.value) return FileSaves.UNSHOWN[data.value.reason];
  return error.value ? failLine(error.value, "This file didn't open.") : undefined;
});
</script>

<template>
  <CodeDisk v-if="isOnDisk" :blame="shown.blame" :path="shown.path" />
  <CodePlain
    v-else-if="whole"
    :blame="file?.isNew ? shown.blame : undefined"
    :line="shown.line"
    :lines="whole"
    :path="shown.path"
  />
  <div v-else class="diff">
    <FaceActions>
      <Button v-if="isDirty" kbd="⌘S" size="sm" @click="viewer?.save()">Save</Button>
    </FaceActions>
    <DiffSideBySide
      v-if="file"
      ref="viewer"
      :conversation="place.key"
      :has-boxes="shown.ask.scope === 'work'"
      :file="file"
      :is-compact="false"
      is-fill
      is-plain
      :is-readonly="!shown.isOpened"
      :line="shown.line"
      :marks="marks"
      @box="press"
      @dirty="isDirty = $event"
      @point="point"
    >
      <template #over="{ api, editor, save }">
        <CodeWriter :api="api" :ask="shown.blame" :editor="editor" :is-dirty="isDirty" />
        <CodeEdit :api="api" :ask="shown.blame" :editor="editor" :file="shown.path" :is-dirty="isDirty" :save="save" />
      </template>
    </DiffSideBySide>
    <p v-else-if="said" class="state-pane">{{ said }}</p>
  </div>
</template>

<style scoped>
.diff {
  @apply flex min-h-0 flex-1 flex-col;
}
</style>
