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

// Every line of a new or a deleted file would be coloured and none of one that is the same, so they read as plain code.
const whole = computed(() => {
  const { changes, current, isDeleted, isNew, original } = file.value ?? {};
  if (isDeleted) return original;
  const isSame = shown.ask.scope === "against" && !changes?.length;
  return isNew || isSame ? current : undefined;
});
const changed = computed(() =>
  (file.value?.changes ?? []).flatMap(({ newEnd, newStart }): [number, number][] =>
    newEnd > newStart ? [[newStart + 1, newEnd]] : [],
  ),
);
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
  <CodeDisk v-if="isOnDisk" :blame="shown.blame" :has-said="!!file?.isNew" :path="shown.path" />
  <CodePlain
    v-else-if="whole"
    :blame="file?.isDeleted ? undefined : shown.blame"
    :has-said="!!file?.isNew"
    :line="shown.line"
    :lines="whole"
    :path="shown.path"
    :tree="shown.tree"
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
        <CodeSaid
          :api="api"
          :ask="shown.blame"
          :editor="editor"
          :file="shown.path"
          :is-dirty="isDirty"
          :rows="changed"
        />
        <CodeEdit :api="api" :ask="shown.blame" :editor="editor" :file="shown.path" :is-dirty="isDirty" :save="save" />
        <CodeSense
          v-if="shown.tree"
          :api="api"
          :can-write="!!save"
          :editor="editor"
          :file="shown.path"
          :path="shown.blame.path"
          :tree="shown.tree"
        />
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
