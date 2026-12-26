<script lang="ts" setup>
import type { FirstStatus } from "~/types/project-lead";
import { talkOf } from "~/composables/conversation";

const { status } = defineProps<{ status: FirstStatus }>();

const { prompt } = $composer();
const front = $frontProject();
const { lead: projectLead } = $project();
const tree = useOrgTree();

const isUp = (slug: string): boolean =>
  tree.value.projects.some((one) => one.domains.some(({ leads, meta }) => meta.slug === slug && leads.length > 0));
const late = computed(() => status.leads.filter(({ slug, state }) => state === "failed" && !isUp(slug)));

const wake = (): void => {
  const names = andList(late.value.map(({ lead }) => lead));
  if (front.project) prompt.compose({ project: front.project.key, said: `Start ${names}` });
};

const past = talkOf({ blocks: computed(() => LeadWelcome.setUp(status.talk)), key: computed(() => "past") });
const talk = talkOf({
  blocks: computed(() => LeadWelcome.hello({ late: late.value.map(({ lead }) => lead), name: projectLead.look.name })),
  key: computed(() => "welcome"),
});
</script>

<template>
  <div class="welcome" data-region="lead-welcome">
    <div class="past"><ConversationStream :talk="past" /></div>
    <ConversationStream :talk="talk" @pick="wake" />
  </div>
</template>

<style scoped>
.past,
.welcome {
  @apply flex flex-col gap-3.5;
}

/* Chief of Staff set the project up, whose words wear no color. */
.past {
  --ink-who: initial;
}
</style>
