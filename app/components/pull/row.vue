<script lang="ts" setup>
import { Icon } from "@cela/design";
import { Pulls } from "~~/shared/utils/pull";

const { of, says } = defineProps<{ of: string; says?: string }>();

const pulls = $pull();
const links = useLinks();
const seen = computed(() => pulls.of(of));
const url = computed(() => {
  const ref = Pulls.refOf(of);
  return seen.value?.url ?? (ref && Pulls.urlOf(ref));
});
const detail = computed(() => {
  if (says) return `${of.split("/").at(-1)} · ${says}`;
  if (seen.value) return `${of.split("/").at(-1)} · ${PullLook.lineOf(seen.value)}`;
  return pulls.failureOf(of) ?? "Asking GitHub";
});

watch(
  () => of,
  (name) => pulls.load(name),
  { immediate: true },
);
</script>

<template>
  <ConversationAttachedRow :can-open="!!url" :title="seen?.title ?? of" @open="url && links.open(url)">
    <Icon name="gitBranch" />
    <template #detail>
      <span class="how" :data-moves="seen ? PullLook.isMoving(seen) : !pulls.failureOf(of)">{{ detail }}</span>
    </template>
  </ConversationAttachedRow>
</template>

<style scoped>
.how {
  @apply tabular-nums;
}

.how[data-moves="true"] {
  @apply ink-breathe;
}
</style>
