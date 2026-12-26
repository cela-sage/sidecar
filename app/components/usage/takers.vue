<script lang="ts" setup>
import { AgentAvatar, MenuItem, MenuLabel, MenuSeparator } from "@cela/design";
import { sumBy } from "es-toolkit";
import type { LimitKind } from "~~/shared/utils/plan";
import { Seated } from "~~/shared/utils/seated";

const { limit, share } = defineProps<{ limit: LimitKind; share: number }>();
const emit = defineEmits<{ leave: [] }>();

const nav = $nav();
const sidecar = $sidecar();
const { data } = useApi(() => api.usage.takers(limit));

const takers = computed(() =>
  (data.value ?? []).flatMap(({ key, percentUsed }) => {
    const session = sidecar.sessionOf(key);
    if (!session) return [];
    const face = PressWorlds.faceOfSession(session);
    const place = PressWorlds.whereOf(sidecar, session.seat);
    return [{ key, face, name: Seated.nameOf(session), percent: Math.round(percentUsed), ...filled({ place }) }];
  }),
);
const rest = computed(() => Math.round(share * 100) - sumBy(takers.value, ({ percent }) => percent));

const open = (key: string): void => {
  emit("leave");
  nav.go({ kind: "conversation", key });
};
</script>

<template>
  <template v-if="takers.length">
    <MenuSeparator />
    <MenuLabel>Used most</MenuLabel>
    <MenuItem v-for="one in takers" :key="one.key" :detail="one.place" @click="open(one.key)">
      <template #lead><AgentAvatar v-bind="one.face" :size="24" /></template>
      {{ one.name }}
      <template #end>
        <span class="percent">{{ one.percent }}%</span>
      </template>
    </MenuItem>
    <p v-if="rest > 0" class="rest">
      <span>Everyone else</span>
      <span class="percent">{{ rest }}%</span>
    </p>
  </template>
</template>

<style scoped>
.rest {
  @apply m-0 flex justify-between py-1.5 pr-2.5 pl-10.5 ink-text-body text-ink-secondary;
}

.percent {
  @apply flex-none ink-text-small text-ink-secondary tabular-nums;
}
</style>
