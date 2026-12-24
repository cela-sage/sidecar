<script lang="ts" setup>
import { Button, Tooltip } from "@cela/design";
import type { LiveSession } from "~~/shared/types/conversation/status";

const { session } = defineProps<{ session: LiveSession }>();

const presence = $presence();
</script>

<template>
  <nav class="faces window-head" aria-label="This conversation">
    <ConversationHeadTitle :session="session" />
    <Tooltip v-if="session.presence === 'offline'" label="Offline. Starts it again with what it knew">
      <Button :disabled="presence.isResuming" @click="presence.resume(session.key)">
        {{ presence.isResuming ? "Resuming" : "Resume" }}
      </Button>
    </Tooltip>
    <span class="ends">
      <ConversationHeadPlan :conversation="session.key" />
      <ConversationHeadMade />
      <ConversationHeadMore :session="session" />
    </span>
  </nav>
</template>

<style scoped>
.faces {
  @apply flex h-16 flex-none items-center gap-3 border-b border-b-line px-3.5;
}

.ends {
  @apply flex flex-none items-center gap-0.5;
}
</style>
