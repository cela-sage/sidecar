<script lang="ts" setup>
import { AgentAvatar, Button, ErrorLine, Tooltip } from "@cela/design";
import type { LiveSession } from "~~/shared/types/conversation/status";

const { session } = defineProps<{ session: LiveSession }>();

const tree = useOrgTree();
const claude = $claude();
const restartFailure = ref<string>();

const restart = async (): Promise<void> => {
  restartFailure.value = undefined;
  restartFailure.value = await claude.restart(session.key);
};
const busy = $busy();
const restartsOn = computed(() => claude.restartsOn(session.key));

const talker = useTalker(() => session.key);
const state = computed(() => {
  if (talker.value.isAsleep) return "idle";
  if (busy.keys[session.key]?.doing) return "working";
  return session.status === "waiting" ? "needs" : "idle";
});
const seat = computed(() => Org.seatOf(tree.value, session.key));
</script>

<template>
  <div class="conversation-title">
    <span class="who">
      <AgentAvatar
        v-if="talker.face"
        :asleep="talker.isAsleep"
        class="face"
        :size="36"
        v-bind="{ ...talker.face, state }"
      />
      <span class="words">
        <span class="subject">{{ talker.name }}</span>
        <span v-if="seat" class="seat">{{ seat }}</span>
      </span>
    </span>
    <span v-if="restartsOn" class="restarts">
      <ErrorLine v-if="restartFailure" :text="restartFailure" />
      <template v-else>Restarts on {{ restartsOn }}</template>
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

.who {
  @apply flex min-w-0 items-center gap-3;
}

.face {
  @apply flex-none;
}

.words {
  @apply flex min-w-0 flex-col;
}

.subject {
  @apply min-w-0 truncate ink-text-subheading font-medium;
}

.seat {
  @apply min-w-0 truncate ink-text-small text-ink-tertiary;
}

.restarts {
  @apply flex flex-none items-center gap-2 ink-text-caption text-ink-secondary;
}
</style>
