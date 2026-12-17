<script lang="ts" setup>
import { Button, Tooltip } from "@cela/design";
import type { LiveSession } from "~~/shared/types/conversation/status";

const { session } = defineProps<{ session: LiveSession }>();

const presence = $presence();
</script>

<template>
  <nav class="faces" aria-label="This conversation">
    <ConversationTitle :session="session" />
    <Tooltip v-if="session.presence === 'offline'" label="Offline. Starts it again with what it knew">
      <Button :disabled="presence.isResuming" @click="presence.resume(session.key)">
        {{ presence.isResuming ? "Resuming" : "Resume" }}
      </Button>
    </Tooltip>
    <ConversationMore :session="session" />
  </nav>
</template>

<style scoped>
.faces {
  @apply flex h-15 flex-none items-center gap-3 pr-4 pl-5;
}
</style>
