<script lang="ts" setup>
import { Icon } from "@cela/design";
import { Pulls } from "~~/shared/utils/pull";

const { isSmall = false, of, says } = defineProps<{ isSmall?: boolean; of: string; says?: string }>();

const pulls = $pull();
const links = useLinks();
const seen = computed(() => pulls.of(of));
const url = computed(() => {
  const ref = Pulls.refOf(of);
  return seen.value?.url ?? (ref && Pulls.urlOf(ref));
});
const standing = computed(() => says ?? (seen.value && PullLook.lineOf(seen.value)));
const detail = computed(() => {
  if (!standing.value) return pulls.failureOf(of) ?? "Asking GitHub";
  return isSmall ? standing.value : `${of.split("/").at(-1)} · ${standing.value}`;
});
const title = computed(() => (isSmall ? `PR ${of.split("#").at(-1)}` : (seen.value?.title ?? of)));

watch(
  () => of,
  (name) => pulls.load(name),
  { immediate: true },
);
</script>

<template>
  <ConversationAttachedRow
    :can-open="!!url"
    :is-small="isSmall"
    :tip="seen?.title"
    :title="title"
    :tone="seen && PullLook.toneOf(seen)"
    @open="url && links.open(url)"
  >
    <Icon :name="seen ? PullLook.iconOf(seen) : 'gitPullRequest'" />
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
