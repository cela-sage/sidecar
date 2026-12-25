<script lang="ts" setup>
import type { FirstStatus } from "~/types/chief";
import { talkOf } from "~/composables/conversation";

const { status } = defineProps<{ status: FirstStatus }>();

const { prompt } = $composer();
const front = $frontProject();
const tree = useOrgTree();

const isUp = (slug: string): boolean =>
  tree.value.projects.some((one) => one.domains.some(({ leads, meta }) => meta.slug === slug && leads.length > 0));
const late = computed(() => status.leads.filter(({ slug, state }) => state === "failed" && !isUp(slug)));

const wake = (): void => {
  const names = andList(late.value.map(({ lead }) => lead));
  if (front.project) prompt.compose({ project: front.project.key, said: `Start ${names}` });
};

const talk = talkOf({
  blocks: computed(() => ChiefWelcome.blocksOf({ late: late.value.map(({ lead }) => lead), talk: status.talk })),
  key: computed(() => "welcome"),
});
</script>

<template>
  <div class="welcome" data-region="chief-welcome"><ConversationStream :talk="talk" @pick="wake" /></div>
</template>

<style scoped>
.welcome {
  @apply flex flex-col gap-3.5;
}
</style>
