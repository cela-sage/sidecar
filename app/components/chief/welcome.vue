<script lang="ts" setup>
import { Button } from "@cela/design";
import type { FirstStatus } from "~/types/chief";

const { status } = defineProps<{ status: FirstStatus }>();

const prompt = $prompt();
const front = $frontProject();
const tree = useOrgTree();

const isUp = (slug: string): boolean =>
  tree.value.projects.some((one) => one.domains.some(({ leads, meta }) => meta.slug === slug && leads.length > 0));
const late = computed(() => status.leads.filter(({ slug, state }) => state === "failed" && !isUp(slug)));
const names = computed(() => new Intl.ListFormat("en").format(late.value.map(({ lead }) => lead)));

const isLiveSaid = computed(() => status.talk.some(({ text }) => text === DraftTalk.LIVE));
const isMine = (at: number): boolean => !!status.talk[at]?.isMine;
const isStacked = (at: number): boolean => at >= 0 && isMine(at) === isMine(at + 1);

const wake = (): void => {
  if (front.project) prompt.compose({ project: front.project.key, said: `Start ${names.value}` });
};
</script>

<template>
  <div class="welcome" data-region="chief-welcome">
    <ConversationBubble
      v-for="(one, at) in status.talk"
      :key="at"
      :class="{ turn: at > 0 && !isStacked(at - 1) }"
      :data-live="one.text === DraftTalk.LIVE"
      data-past="true"
      :has-above="isStacked(at - 1)"
      :has-below="isStacked(at)"
      :side="one.isMine ? 'mine' : 'theirs'"
      >{{ one.text }}</ConversationBubble
    >
    <ConversationBubble v-if="!isLiveSaid" class="turn" has-below side="theirs">{{
      DraftTalk.LIVE
    }}</ConversationBubble>
    <ConversationBubble v-if="late.length" has-above has-below side="theirs">
      {{ names }} didn't wake up yet
      <Button class="wake" size="sm" @click="wake">Start {{ names }}</Button>
    </ConversationBubble>
    <ConversationBubble v-else has-above has-below side="theirs">everyone's getting started rn</ConversationBubble>
    <ConversationBubble has-above side="theirs">
      tell me what comes first, i'll ping you when it matters
    </ConversationBubble>
  </div>
</template>

<style scoped>
.welcome {
  @apply flex flex-col gap-1;
}

.turn {
  @apply mt-2;
}

.wake {
  @apply mt-1.5 mb-1 self-start;
}
</style>
