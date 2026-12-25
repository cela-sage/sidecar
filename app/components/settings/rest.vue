<script lang="ts" setup>
import { Button, Tooltip } from "@cela/design";

const { presence } = $conversation();
const online = ref<number>();
const isAsking = ref(false);

const load = async (): Promise<void> => {
  online.value = await presence.agentsOnline();
};

const stop = async (): Promise<void> => {
  isAsking.value = false;
  await presence.stopAll();
  await load();
};

void load();
</script>

<template>
  <div class="rest">
    <template v-if="isAsking">
      <p class="about">Put {{ plural(online ?? 0, "agent") }} to sleep? Whatever they're doing stops.</p>
      <Button variant="danger" @click="stop">Put to sleep</Button>
      <Button variant="ghost" @click="isAsking = false">Cancel</Button>
    </template>
    <Tooltip v-else label="Everyone is asleep already" :open="online === 0 ? undefined : false">
      <Button :disabled="!online" @click="isAsking = true">Put everyone to sleep</Button>
    </Tooltip>
  </div>
</template>

<style scoped>
.rest {
  @apply mt-5 flex min-h-9 flex-wrap items-center gap-2;
}

.about {
  @apply m-0 basis-full ink-text-body text-ink-secondary;
}
</style>
