<script lang="ts" setup>
import { Composer } from "@cela/design";
import type { TaskMeta } from "~/utils/workstream/look";
import { TicketBoard } from "~/utils/ticket/board";

const {
  error,
  meta,
  label,
  isBusy = false,
} = defineProps<{ error?: string; meta: TaskMeta; label: string; isBusy?: boolean }>();
const emit = defineEmits<{ send: [] }>();
const draft = defineModel<string>({ required: true });

const sc = useSidecar();
const tree = useOrgTree();

const candidates = computed(() => Org.everyone(tree.value));
const tickets = computed(() => {
  const project = meta.task.project;
  return project ? TicketBoard.ticketsOf(sc.catalogue.value, project).filter((one) => one.slug !== meta.slug) : [];
});
</script>

<template>
  <div class="composer">
    <Composer :can-send="!!draft.trim() && !isBusy" :error="error" :label="label" @send="emit('send')">
      <template #input>
        <ComposerInput
          v-model="draft"
          :candidates="candidates"
          class="input"
          :label="label"
          opens="up"
          :placeholder="label"
          :tickets="tickets"
          @send="emit('send')"
        />
      </template>
      <template #end>
        <slot />
        <slot name="end" />
      </template>
    </Composer>
  </div>
</template>

<style scoped>
.composer {
  @apply flex-none p-3 pt-1 pb-(--float-clear);
}

.input {
  @apply min-w-0 flex-1;
}
</style>
