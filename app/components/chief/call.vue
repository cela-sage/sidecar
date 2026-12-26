<script lang="ts" setup>
import { AgentAvatar, Tooltip } from "@cela/design";
import { HelperSays } from "~/utils/helper/says";

const chief = $chief();
const says = computed(() => {
  if (chief.isUnseen) return `${ROLE_NAME.EA} answered`;
  return chief.isWaitedFor ? HelperSays.WAITS : `Ask ${ROLE_NAME.EA}`;
});
</script>

<template>
  <Tooltip kbd="⌘K" :label="says" side="bottom">
    <button
      class="call plain-button focusable"
      :aria-expanded="chief.isCalled"
      :aria-label="says"
      data-region="chief-call"
      :data-out="chief.isOut || chief.isTexting"
      type="button"
      @click="chief.call"
    >
      <AgentAvatar
        class="face"
        :data-space="chief.isCrossing ? 'chief:face' : undefined"
        data-space-move="carry"
        :size="22"
        v-bind="chief.face"
      />
      <ChiefHint class="hint" />
    </button>
  </Tooltip>
</template>

<style scoped>
.call {
  @apply flex h-8 w-17 flex-none items-center rounded-full border-0 bg-surface-raised p-0 pl-1.25 transition-colors duration-quick ease-out hover:bg-line;
}

.call[data-out="true"] {
  @apply invisible;
}

.hint {
  @apply ml-1.5;
}
</style>
