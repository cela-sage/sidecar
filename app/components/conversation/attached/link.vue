<script lang="ts" setup>
import { GithubLink } from "~~/shared/utils/github";
import { Pulls } from "~~/shared/utils/pull";

const { title, url } = defineProps<{ title?: string; url: string }>();

const links = useLinks();
const pulls = $pull();
const github = $github();
const pull = computed(() => {
  const ref = Pulls.refOf(url);
  return ref && Pulls.nameOf(ref);
});
const posted = computed(() => {
  const ref = GithubLink.refOf(url);
  return ref && GithubLink.nameOf(ref);
});
const host = computed(() => new URL(url).hostname.replace(/^www\./, ""));
const address = computed(() => url.replace(/^https?:\/\//, "").replace(/\/$/, ""));
</script>

<template>
  <PullRow v-if="pull && !pulls.failureOf(pull)" is-small :of="pull" />
  <GithubRow v-else-if="posted && !github.failureOf(posted)" :of="posted" :title="title" />
  <ConversationAttachedRow
    v-else
    is-small
    :tip="address"
    :title="title ?? GithubLook.titleOf(url) ?? host"
    @open="links.open(url)"
  >
    <WebFavicon :address="url" />
  </ConversationAttachedRow>
</template>
