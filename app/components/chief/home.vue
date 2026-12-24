<script lang="ts" setup>
import { AgentAvatar } from "@cela/design";

const front = $frontProject();
</script>

<template>
  <section class="home">
    <header class="head window-head">
      <AgentAvatar :size="36" v-bind="faceOf({ name: ROLE_NAME.EA, role: 'EA' })" />
      <div class="who">
        <h1 class="name">{{ ROLE_NAME.EA }}</h1>
        <span class="project">{{ front.project?.name }}</span>
      </div>
    </header>
    <ConversationView class="talk" />
  </section>
</template>

<style scoped>
.home {
  @apply flex h-full min-h-0 flex-col;
}

.head {
  @apply flex h-16 flex-none items-center gap-3 border-b border-b-line px-3.5;
}

.who {
  @apply flex min-w-0 flex-col;
}

.name {
  @apply m-0 truncate ink-text-body-strong;
}

.project {
  @apply truncate ink-text-small text-ink-tertiary;
}

.talk {
  @apply min-h-0 flex-1;
}
</style>
