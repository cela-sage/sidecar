<script lang="ts" setup>
import type { RecentPlace } from "~/utils/search";

const { place } = defineProps<{ place: RecentPlace }>();

const nav = $nav();

const name = computed(() => nav.labelOf(place));
</script>

<template>
  <SearchRowWords :name="name" :where="place.kind === 'channel' ? 'Channel' : 'Agent'">
    <template #lead>
      <ChannelHash v-if="place.kind === 'channel'" class="hash" :slug="place.slug" />
      <SearchRowFace v-else :by="place.key" :name="name" />
    </template>
  </SearchRowWords>
</template>

<style scoped>
.hash {
  @apply text-ink-secondary;
}
</style>
