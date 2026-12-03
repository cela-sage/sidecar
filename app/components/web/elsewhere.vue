<script lang="ts" setup>
import { Button, Tooltip } from "@cela/design";

const sc = useSidecar();
const web = $web();

const address = computed(() => web.page?.url ?? sc.artifact.value?.url ?? "");
const away = computed(() => {
  const at = address.value && Web.elsewhere(sc.artifact.value?.threads ?? [], Web.addressOf(address.value))[0];
  return at ? { ...at, label: Web.shortOf(at.page, { from: address.value }) } : undefined;
});

const goAway = (): void => {
  if (away.value) web.visit(new URL(away.value.page));
};
</script>

<template>
  <Tooltip v-if="away" label="Go to the page the thread was left on">
    <Button class="elsewhere" size="sm" variant="secondary" @click="goAway">
      {{ plural(away.count, "thread") }} on {{ away.label }}
    </Button>
  </Tooltip>
</template>

<style scoped>
.elsewhere {
  @apply mr-1;
}

.elsewhere::before {
  @apply size-1.5 rounded-full bg-invert content-[''];
}
</style>
