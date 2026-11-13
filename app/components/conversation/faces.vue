<script lang="ts" setup>
import { Ellipsis } from "@lucide/vue";
import type { LiveSession } from "~~/shared/types/session";

const { session } = defineProps<{ session: LiveSession }>();

const presence = $presence();
const conversationMenu = $conversationMenu();

const openMenu = (event: MouseEvent): void =>
  conversationMenu.openFor(event, { key: session.key, title: session.name ?? "" });
</script>

<template>
  <nav class="faces" aria-label="This conversation">
    <ConversationTitle class="title" :session="session" />
    <ConversationTurnRepo :cwd="session.cwd" />
    <ConversationTurnBar />
    <div class="presence">
      <template v-if="session.presence === 'offline'">
        <UiButton
          data-tip="Offline. Starts it again with what it knew"
          :disabled="presence.isResuming"
          size="xs"
          variant="outline"
          @click="presence.resume(session.key)"
        >
          {{ presence.isResuming ? "Resuming" : "Resume" }}
        </UiButton>
      </template>
      <UiIconButton
        :icon="Ellipsis"
        aria-label="Conversation menu"
        data-tip="Conversation menu"
        size="xs"
        @click="openMenu"
      />
    </div>
  </nav>
</template>

<style scoped>
.faces {
  @apply flex h-10 flex-none items-stretch border-b border-b-border px-3.5;
}

.title {
  @apply min-w-0 self-center;
}

.presence {
  @apply ml-2 flex items-center gap-2;
}
</style>
