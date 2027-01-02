<script lang="ts" setup>
import { Pulls } from "~~/shared/utils/pull";

const { title, url } = defineProps<{ title?: string; url: string }>();

const links = useLinks();
const pulls = $pull();
const pull = computed(() => {
  const ref = Pulls.refOf(url);
  return ref && Pulls.nameOf(ref);
});
const host = computed(() => new URL(url).hostname.replace(/^www\./, ""));
const address = computed(() => url.replace(/^https?:\/\//, "").replace(/\/$/, ""));
</script>

<template>
  <PullRow v-if="pull && !pulls.failureOf(pull)" is-small :of="pull" />
  <ConversationAttachedRow v-else is-small :tip="address" :title="title ?? host" @open="links.open(url)">
    <WebFavicon :address="url" />
  </ConversationAttachedRow>
</template>
