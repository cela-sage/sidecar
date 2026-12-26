<script lang="ts" setup>
import { ErrorLine } from "@cela/design";
import type { Download } from "~~/shared/types/download";

const {
  detail,
  download,
  failure,
  isArriving = false,
  name,
} = defineProps<{
  detail?: string;
  download?: Download;
  failure?: string;
  /** Whether a newer version is on its way, even before anything of it is here. */
  isArriving?: boolean;
  name: string;
}>();

const isCounted = computed(() => !!download?.total && !Downloads.isIn(download));
</script>

<template>
  <div class="version">
    <SettingsRow :detail="detail" :name="name">
      <slot>
        <span v-if="download && isCounted" class="amount">{{ Downloads.amountOf(download) }}</span>
      </slot>
    </SettingsRow>
    <Transition name="ink-fold">
      <div v-if="isArriving" class="ink-fold">
        <div class="ink-fold__body">
          <ProgressBar
            class="bar"
            :is-waiting="!isCounted"
            :label="`Downloading ${name}`"
            :share="Downloads.doneOf(download)"
          />
        </div>
      </div>
    </Transition>
    <ErrorLine v-if="failure" class="failure" :text="failure" />
  </div>
</template>

<style scoped>
.version {
  @apply flex flex-col;
}

.amount {
  @apply flex-none tabular-nums;
}

.bar {
  @apply mt-2 mb-4;
}

.failure {
  @apply pb-3;
}
</style>
