<script lang="ts" setup>
import { Button, Tooltip } from "@cela/design";
import type { AgentResult } from "~~/shared/types/search";

const { result } = defineProps<{ result: AgentResult }>();

const search = $search();
const sidecar = $sidecar();
const task = $task();

const session = computed(() => sidecar.sessionOf(result.key));
const role = computed(() => Seated.tagOf(session.value?.seat?.role));
const isAsleep = computed(() => session.value?.presence === "offline");
const where = computed(() => {
  const project = session.value?.seat?.project;
  return project && !result.knows ? task.projects.find((one) => one.key === project)?.token : undefined;
});
</script>

<template>
  <SearchRowWords :name="result.name" :where="where">
    <template #lead><SearchRowFace :by="result.key" :name="result.name" /></template>
    <template #tag>
      <span v-if="role" class="role">{{ role }}</span>
    </template>
    <SearchRowHits :line="result.line" />
    <template v-if="result.knows">
      · {{ plural(result.knows.posts, "post") }}{{ isAsleep ? ", then went to sleep" : "" }}
    </template>
    <template #tail>
      <template v-if="!result.knows">
        <span v-if="session?.status === 'busy'" class="status">
          <span class="dot ink-breathe" />
          working
        </span>
        <span v-else-if="session?.status === 'waiting'" class="needs">waits on you</span>
      </template>
      <Tooltip v-else-if="isAsleep" label="Opens the channel with its name in the prompt, and an @ wakes it">
        <Button size="sm" variant="secondary" @click.stop="search.askAgent(result)">Ask</Button>
      </Tooltip>
    </template>
  </SearchRowWords>
</template>

<style scoped>
.role {
  @apply flex-none rounded-sm bg-surface-raised px-1.25 py-px ink-text-meta font-medium tracking-wide text-ink-secondary;
}

.status {
  @apply flex flex-none items-center gap-1.25 ink-text-caption text-ink-secondary;
}

.dot {
  @apply block size-1.5 flex-none rounded-full bg-ink-tertiary;
}

.needs {
  @apply flex-none ink-text-caption font-medium text-danger;
}
</style>
