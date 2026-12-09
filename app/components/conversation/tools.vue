<script lang="ts" setup>
import { Button, ToolCall, Tooltip } from "@cela/design";
import type { ConversationTurn } from "~/utils/conversation-turn";
import type { ReadFile, ToolRow } from "~/utils/tool-rows";

const { isBusy, results, turns } = defineProps<{
  isBusy: boolean;
  results: Map<string, ConversationTurn>;
  turns: ConversationTurn[];
}>();

const chrome = useChrome();
const links = useLinks();
const reviewPick = useReviewPick();
const opened = ref(new Set<string>());

const rows = computed(() => ToolRows.of({ turns, results, isBusy }));

const canOpen = (row: ToolRow): boolean =>
  row.kind === "read" || row.kind === "run" || (row.kind === "edit" ? !!row.diff : !!row.out);

const setOpen = (key: string, isOpen: boolean): void => {
  const next = new Set(opened.value);
  if (isOpen) next.add(key);
  else next.delete(key);
  opened.value = next;
};

const openFile = (file: ReadFile): void => void links.open(file.path, file.lines ? { lines: file.lines } : {});

const review = (path: string): void => {
  reviewPick.value = path;
  chrome.view.set("review");
};
</script>

<template>
  <div class="ink-tools" role="list" aria-label="What Claude did">
    <ToolCall
      v-for="row in rows"
      :key="row.key"
      role="listitem"
      :additions="row.kind === 'edit' ? row.diff?.add : undefined"
      :deletions="row.kind === 'edit' ? row.diff?.del : undefined"
      :duration="row.duration"
      :kind="row.look"
      :label="row.label"
      :open="opened.has(row.key)"
      :status="row.status"
      :target="row.target"
      @update:open="setOpen(row.key, $event)"
    >
      <template v-if="row.kind === 'edit' && row.status !== 'running'" #actions>
        <Tooltip label="Open this change in Review">
          <Button size="sm" @click="review(row.path)">Review</Button>
        </Tooltip>
      </template>
      <template v-if="canOpen(row)" #default>
        <template v-if="row.kind === 'read'">
          <div v-for="file in row.files" :key="`${file.path}:${file.lines}`">
            <Tooltip label="Open in Files">
              <button class="file plain-button focusable" type="button" @click="openFile(file)">
                <span>{{ homePath(file.path) }}</span>
                <span v-if="file.lines" class="lines">:{{ file.lines[0] }}–{{ file.lines[1] }}</span>
              </button>
            </Tooltip>
          </div>
        </template>
        <ConversationHunks v-else-if="row.kind === 'edit' && row.diff" :diff="row.diff" />
        <template v-else-if="row.kind === 'run'">
          <div>$ {{ row.command }}</div>
          <div v-if="row.out" class="out">{{ row.out }}</div>
          <div v-else>{{ row.status === "running" ? "Running…" : "No output" }}</div>
        </template>
        <div v-else-if="row.kind === 'other'" class="out">{{ row.out }}</div>
      </template>
    </ToolCall>
  </div>
</template>

<style scoped>
.file {
  @apply text-left;
}

@media (hover: hover) and (pointer: fine) {
  .file:hover {
    @apply text-ink;
  }
}

.lines {
  @apply text-ink-tertiary;
}

.out {
  @apply text-ink;
}
</style>
