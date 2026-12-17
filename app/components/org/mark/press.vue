<script lang="ts" setup>
import { type Agent, Tooltip } from "@cela/design";
import { MARK_LABEL } from "~/components/org/mark/index.vue";
import type { NoticeAim } from "~/stores/notice/bell";
import type { Mark } from "~/utils/org/seat";

const { aim, color, label, mark } = defineProps<{ aim?: NoticeAim; color?: Agent.Color; label?: string; mark: Mark }>();

const notices = $notices();

// Every mark names its state on hover, so its colour has a key, and one that needs you says what a press shows.
const isPress = computed(() => Org.isActNow(mark));
const tip = computed(() => {
  const name = label ?? MARK_LABEL[mark];
  return isPress.value ? `${name}. Shows it in what needs you` : name;
});
</script>

<template>
  <Tooltip :label="tip">
    <button
      v-if="isPress"
      class="press plain-button focusable"
      type="button"
      :aria-label="tip"
      @click.stop="notices.showFor(aim)"
    >
      <OrgMark :color="color" :label="label" :mark="mark" />
    </button>
    <span v-else class="press"><OrgMark :color="color" :label="label" :mark="mark" /></span>
  </Tooltip>
</template>

<style scoped>
.press {
  @apply inline-flex size-3 flex-none items-center justify-center border-0 bg-transparent p-0;
}
</style>
