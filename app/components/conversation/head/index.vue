<script lang="ts" setup>
import { Button, Tooltip } from "@cela/design";
import type { LiveSession } from "~~/shared/types/conversation/status";

const { session } = defineProps<{ session: LiveSession }>();

const { presence } = $conversation();
const chief = $chief();
</script>

<template>
  <nav class="faces window-head" aria-label="This conversation">
    <ConversationHeadTitle :session="session" />
    <Tooltip v-if="session.presence === 'offline'" label="Asleep. Wakes it with what it knew">
      <Button :disabled="presence.isResuming" @click="presence.resume(session.key)">
        {{ presence.isResuming ? "Waking up" : "Wake up" }}
      </Button>
    </Tooltip>
    <span class="ends">
      <ConversationHeadMade />
      <ConversationHeadMore :session="session" />
      <ChiefLeave v-if="chief.isInFront" />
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
