<script lang="ts" setup>
import { Button, ErrorLine, IconButton, Tooltip } from "@cela/design";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";

const WORDS = 8;
const WAYS = [
  { way: "rewind", icon: "undo", label: "Rewind", go: "Rewind" },
  { way: "edit", icon: "pencil", label: "Edit", go: "Rewind and edit" },
] as const;

const { turn, text, images, ids } = defineProps<{
  turn: ConversationTurn;
  text: string;
  images: string[];
  ids: string[];
}>();

const sc = useSidecar();
const reset = $contextReset();
const failure = ref<string>();
const prompt = $prompt();
const busy = $busy();

const key = computed(() => sc.sessionKey.value ?? "");
const isShown = computed(
  () => !!turn.id && !turn.queued && !!sc.sessions.value.find((one) => one.key === key.value)?.canRewind,
);
const isBusy = computed(() => !!busy.keys[key.value]?.doing);
const isRewinding = computed(() => reset.clearing.includes(key.value));
const starts = computed(() => text.split(/\s+/).filter(Boolean).slice(0, WORDS).join(" "));
const goes = computed(() => ids.length - ids.indexOf(turn.id ?? ""));

const piecesOf = (): Parameters<typeof prompt.edit>[0] => {
  const media = AttachedFiles.mediaOf(turn.text);
  return {
    key: key.value,
    text: text.replace(/\s*\[Image #\d+\]\s*/g, " ").trim(),
    files: [...media.paths, ...media.pages, ...images].map((path) => ({ name: path.split("/").pop() ?? path, path })),
    blocks: (turn.picked ?? []).map((one) => ({
      id: crypto.randomUUID(),
      label: `<${one.tag}>`,
      text: [one.text, one.path].filter(Boolean).join("\n"),
    })),
  };
};

const rewind = async (way: "rewind" | "edit", close: () => void): Promise<void> => {
  close();
  const pieces = piecesOf();
  if (!turn.id) return;
  failure.value = undefined;
  failure.value = await reset.rewindConversation({ key: key.value, id: turn.id });
  if (failure.value) return;
  if (way === "edit") prompt.edit(pieces);
};
</script>

<template>
  <span v-if="isShown" class="rewinds" :data-failed="!!failure">
    <Popover v-for="one in WAYS" :key="one.way" placement="top" width="w-72">
      <template #trigger="{ open }">
        <Tooltip :label="one.label">
          <IconButton
            aria-haspopup="dialog"
            :aria-expanded="open"
            :disabled="isRewinding"
            :icon="one.icon"
            :label="one.label"
            size="sm"
          />
        </Tooltip>
      </template>
      <template #default="{ close }">
        <div class="confirm" role="alertdialog" aria-label="Back to before this message">
          <span class="title">Back to before this message</span>
          <span class="about">Starts with "{{ starts }}" and undoes every message after it.</span>
          <span class="about">{{ goes === 1 ? "This message goes." : `${goes} of your messages go.` }}</span>
          <span v-if="isBusy" class="about">The running turn stops first.</span>
          <span class="about">Files the agent changed stay as they are.</span>
          <span class="actions">
            <Button size="sm" variant="ghost" @click="close()">Cancel</Button>
            <Button size="sm" variant="danger" @click="rewind(one.way, close)">{{ one.go }}</Button>
          </span>
        </div>
      </template>
    </Popover>
    <ErrorLine v-if="failure" class="failure" :text="failure" />
  </span>
</template>

<style scoped>
.rewinds {
  @apply inline-flex items-center gap-1 opacity-0 transition-opacity duration-quick ease-out;
}

.you:hover .rewinds,
.foot:has(:focus-visible) .rewinds,
.rewinds:has([aria-expanded="true"]) {
  @apply opacity-100;
}

.rewinds[data-failed="true"] {
  @apply flex-wrap opacity-100;
}

.failure {
  @apply basis-full;
}

.confirm {
  @apply flex flex-col gap-2 p-3.5;
}

.title {
  @apply ink-text-caption-strong;
}

.about {
  @apply ink-text-caption text-ink-secondary;
}

.actions {
  @apply mt-1 flex justify-end gap-1.5;
}
</style>
