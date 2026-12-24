<script lang="ts" setup>
const { title, url } = defineProps<{ title?: string; url: string }>();

const links = useLinks();
const host = computed(() => new URL(url).hostname.replace(/^www\./, ""));
const address = computed(() => url.replace(/^https?:\/\//, "").replace(/\/$/, ""));
</script>

<template>
  <ConversationAttachedRow :detail="title ? host : address" :title="title ?? host" @open="links.open(url)">
    <WebFavicon :address="url" />
  </ConversationAttachedRow>
</template>
