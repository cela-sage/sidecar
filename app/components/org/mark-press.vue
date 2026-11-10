<script lang="ts" setup>
import { MARK_LABEL } from "~/components/org/mark.vue";
import type { NoticeAim } from "~/stores/notices";
import type { Mark } from "~/utils/org";

const { aim, mark } = defineProps<{ aim?: NoticeAim; mark: Mark }>();

const notices = $notices();
</script>

<template>
  <button
    v-if="Org.isForYou(mark)"
    class="press plain-button focusable"
    data-tip="Opens the bell on this"
    type="button"
    :aria-label="`${MARK_LABEL[mark]}. Opens the bell on this`"
    @click.stop="notices.showBell(aim)"
  >
    <OrgMark :mark="mark" />
  </button>
  <OrgMark v-else :mark="mark" />
</template>

<style scoped>
.press {
  @apply inline-flex size-3 flex-none items-center justify-center border-0 bg-transparent p-0;
}
</style>
