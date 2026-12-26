<script lang="ts" setup>
import { AgentAvatar, MenuItem, MenuLabel, MenuSeparator } from "@cela/design";
import type { LimitKind } from "~~/shared/utils/plan";
import { Seated } from "~~/shared/utils/seated";

const { limit } = defineProps<{ limit: LimitKind }>();
const emit = defineEmits<{ leave: [] }>();

const nav = $nav();
const sidecar = $sidecar();
const { data } = useApi(() => api.usage.takers(limit));

const takers = computed(() =>
  (data.value ?? []).flatMap((key) => {
    const session = sidecar.sessionOf(key);
    if (!session) return [];
    const face = PressWorlds.faceOfSession(session);
    const place = PressWorlds.whereOf(sidecar, session.seat);
    return [{ key, face, name: Seated.nameOf(session), ...filled({ place }) }];
  }),
);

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
    </MenuItem>
  </template>
</template>
