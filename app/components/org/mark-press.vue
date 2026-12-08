<script lang="ts" setup>
import { type Agent, Tooltip } from "@cela/design";
import { MARK_LABEL } from "~/components/org/mark.vue";
import type { NoticeAim } from "~/stores/notices";
import type { Mark } from "~/utils/org";

const { aim, color, mark } = defineProps<{ aim?: NoticeAim; color?: Agent.Color; mark: Mark }>();

const notices = $notices();
</script>

<template>
  <Tooltip v-if="Org.isActNow(mark)" label="Opens the bell on this">
    <button
      class="press plain-button focusable"
      type="button"
      :aria-label="`${MARK_LABEL[mark]}. Opens the bell on this`"
      @click.stop="notices.showBell(aim)"
    >
      <OrgMark :color="color" :mark="mark" />
    </button>
  </Tooltip>
  <OrgMark v-else :color="color" :mark="mark" />
</template>

<style scoped>
.press {
  @apply inline-flex size-3 flex-none items-center justify-center border-0 bg-transparent p-0;
}
</style>
