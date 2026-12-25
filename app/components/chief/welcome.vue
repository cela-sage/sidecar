<script lang="ts" setup>
import { Bubble, Button } from "@cela/design";
import type { FirstStatus } from "~/types/chief";

const { status } = defineProps<{ status: FirstStatus }>();

const { prompt } = $composer();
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
    <Bubble
      v-for="(one, at) in status.talk"
      :key="at"
      :class="{ turn: at > 0 && !isStacked(at - 1) }"
      :data-live="one.text === DraftTalk.LIVE"
      data-past="true"
      :above="isStacked(at - 1)"
      :below="isStacked(at)"
      :side="one.isMine ? 'mine' : 'theirs'"
    >
      {{ one.text }}
    </Bubble>
    <Bubble v-if="!isLiveSaid" class="turn" below side="theirs">{{ DraftTalk.LIVE }}</Bubble>
    <Bubble v-if="late.length" above below side="theirs">
      {{ names }} didn't wake up yet
      <Button class="wake" size="sm" @click="wake">Start {{ names }}</Button>
    </Bubble>
    <Bubble v-else above below side="theirs">everyone's getting started rn</Bubble>
    <Bubble above side="theirs">tell me what comes first, i'll ping you when it matters</Bubble>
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
