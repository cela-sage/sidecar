<script lang="ts" setup>
import type { GitMaker } from "~~/shared/types/git/person";

const { maker } = defineProps<{ maker: GitMaker }>();

const sidecar = $sidecar();
</script>

<template>
  <span class="maker">
    <OrgAgentIcon
      :face="maker.face"
      :name="maker.face.name"
      :presence="sidecar.sessionOf(maker.key)?.presence ?? 'removed'"
      :role="maker.role"
      :size="16"
    />
    <span class="name">{{ maker.face.name }}</span>
  </span>
</template>

<style scoped>
.maker {
  @apply inline-flex min-w-0 items-center gap-1.5;
}

.name {
  @apply min-w-0 truncate ink-text-caption text-ink;
}
</style>
