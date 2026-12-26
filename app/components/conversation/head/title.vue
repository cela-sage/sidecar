<script lang="ts" setup>
import { Button, ErrorLine, Tooltip, type Agent } from "@cela/design";
import type { LiveSession } from "~~/shared/types/conversation/status";

const { session } = defineProps<{ session: LiveSession }>();

const tree = useOrgTree();
const front = $frontProject();
const claude = $claude();
const restartFailure = ref<string>();

const restart = async (): Promise<void> => {
  restartFailure.value = undefined;
  restartFailure.value = await claude.restart(session.key);
};
const { busy } = $conversation();
const restartsOn = computed(() => claude.restartsOn(session.key));

const talker = useTalker(() => session.key);
const state = computed((): Agent["state"] => {
  if (talker.value.isAsleep) return "idle";
  if (busy.keys[session.key]?.doing) return "working";
  return session.status === "waiting" ? "needs" : "idle";
});
// Several share the name Chief of Staff or Sprout, so the line under it says which one this is.
const seat = computed(() => {
  if (talker.value.role === "EA") return front.project?.name;
  return talker.value.role === "OA" ? session.name : Org.seatOf(tree.value, session.key);
});
const face = computed(() => talker.value.face && { ...talker.value.face, state: state.value });
</script>

<template>
  <div class="conversation-title">
    <ConversationHeadName :face="face" :is-asleep="talker.isAsleep" :name="talker.name" :seat="seat" />
    <span v-if="restartsOn" class="restarts">
      <ErrorLine v-if="restartFailure" :text="restartFailure" />
      <template v-else>
        {{ claude.isAgreed ? `Restarts on ${restartsOn}` : `Claude Code ${restartsOn} is ready` }}
      </template>
      <Tooltip label="Restarts it now on the new Claude Code, and stops a turn that is running">
        <Button :disabled="claude.isRestarting(session.key)" size="sm" @click="restart">Restart</Button>
      </Tooltip>
    </span>
  </div>
</template>

<style scoped>
.conversation-title {
  @apply flex min-w-0 flex-1 items-center gap-3;
}

.restarts {
  @apply flex flex-none items-center gap-2 ink-text-caption text-ink-secondary;
}
</style>
