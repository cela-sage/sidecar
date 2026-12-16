<script lang="ts" setup>
import { Tooltip } from "@cela/design";
import type { DoorReceipt } from "~/types/door";

const { receipt } = defineProps<{ receipt: DoorReceipt }>();
const door = $door();
const task = $task();
const sc = useSidecar();

const line = computed(() => Receipts.lineOf(receipt, { tasks: Tasks.of(sc.catalogue.value), projects: task.projects }));
const canUndo = computed(() => !receipt.isUndone && receipt.was === "unassigned" && receipt.now !== "unassigned");
</script>

<template>
  <div class="receipt">
    <OrgMark :mark="receipt.isUndone ? 'queued' : 'idle'" />
    <span class="what">
      <span class="line">
        <span v-if="line.where" class="project">
          <ProjectFace
            :icon="line.where.project.icon"
            :image="line.where.project.image"
            :name="line.where.project.name"
            :project="line.where.project.key"
            :tint="line.where.tint"
          />{{ line.where.project.name }}
        </span>
        <span class="title">{{ line.title }}</span>
      </span>
      <span class="note mono-meta">{{
        receipt.isUndone ? "back in the backlog" : `${receipt.was} to ${receipt.now}`
      }}</span>
    </span>
    <Tooltip v-if="canUndo" label="Put it back in the backlog">
      <button class="link plain-button focusable" type="button" @click="door.undo(receipt)">Undo</button>
    </Tooltip>
  </div>
</template>

<style scoped>
.receipt {
  @apply box-border flex min-h-9.5 items-center gap-2 border-t border-t-line py-1.5 pr-2 pl-2.5 first:border-t-0;
}

.what {
  @apply flex min-w-0 flex-1 flex-col gap-px;
}

.line {
  @apply flex min-w-0 items-center gap-1.5;
}

.project {
  @apply flex flex-none items-center gap-1 ink-text-caption font-medium text-ink-secondary;
}

.title {
  @apply truncate ink-text-caption;
}

.note {
  @apply truncate text-ink-secondary normal-case;
}

.link {
  @apply flex-none border-0 bg-transparent px-1 ink-text-caption font-medium text-ink-secondary underline underline-offset-3;
}
</style>
