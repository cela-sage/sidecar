<script lang="ts" setup>
import { Icon } from "@cela/design";

const { of, title } = defineProps<{ of: string; title?: string }>();

const github = $github();
const links = useLinks();
const seen = computed(() => github.of(of));
const look = computed(() => seen.value && GithubLook.of(seen.value.state));

watch(
  () => of,
  (name) => github.load(name),
  { immediate: true },
);
</script>

<template>
  <ConversationAttachedRow
    is-small
    :tip="of.replace('https://', '')"
    :title="title ?? seen?.title ?? GithubLook.titleOf(of) ?? ''"
    :tone="look?.tone"
    @open="links.open(of)"
  >
    <Icon :name="look?.icon ?? 'circleDot'" />
    <template #detail>
      <span class="how" :data-moves="!seen || seen.state === 'running'">{{ look?.says ?? "Asking GitHub" }}</span>
    </template>
  </ConversationAttachedRow>
</template>

<style scoped>
.how[data-moves="true"] {
  @apply ink-breathe;
}
</style>
