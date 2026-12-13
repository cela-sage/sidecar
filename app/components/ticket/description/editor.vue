<script lang="ts" setup>
import { Button, Tooltip } from "@cela/design";
import { EditorSource } from "~/utils/editor";
import { TicketBlocks } from "~/utils/ticket/blocks";
import type { FileContent } from "~~/shared/types/files";

const { slug } = defineProps<{ slug: string }>();

type Mode = "blocks" | "markdown";

interface EditorHandle {
  finish: () => Promise<boolean>;
}

const held = useTemplateRef<EditorHandle>("held");
const mode = ref<Mode>();
const canBlock = ref(false);

const finish = async (): Promise<boolean> => !held.value || (await held.value.finish());

const fits = async (): Promise<boolean> => {
  const got = await $fetch<FileContent>(`/api/artifacts/${encodeURIComponent(slug)}/source`).catch(() => undefined);
  return !!got && "text" in got && !!EditorSource.open(got.text, TicketBlocks.codec());
};

const turn = async (next: Mode): Promise<void> => {
  if (!(await finish())) return;
  canBlock.value = await fits();
  mode.value = next === "blocks" && !canBlock.value ? "markdown" : next;
};

onMounted(async () => {
  canBlock.value = await fits();
  mode.value = canBlock.value ? "blocks" : "markdown";
});

defineExpose({ finish });
</script>

<template>
  <div class="write" :data-mode="mode">
    <TicketDescriptionBlocks v-if="mode === 'blocks'" ref="held" :slug="slug" @unmapped="turn('markdown')">
      <Tooltip label="Edit the Markdown source, where ⌘⇧K tunes a paragraph">
        <Button size="sm" variant="ghost" @click="turn('markdown')">Markdown</Button>
      </Tooltip>
    </TicketDescriptionBlocks>
    <template v-else-if="mode === 'markdown'">
      <div v-if="canBlock" class="bar">
        <Button size="sm" variant="ghost" @click="turn('blocks')">Blocks</Button>
      </div>
      <TaskEditor ref="held" :slug="slug" />
    </template>
  </div>
</template>

<style scoped>
.write {
  @apply flex min-h-0 flex-1 flex-col;
}

.bar {
  @apply flex h-10 flex-none items-center justify-end border-b border-b-line px-3;
}
</style>
