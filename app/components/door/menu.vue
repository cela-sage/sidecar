<script lang="ts" setup>
import { CutText, MenuItem, MenuList } from "@cela/design";
import type { LiveSession } from "~~/shared/types/conversation/status";
import type { DoorTarget } from "~/types/door";
import type { Mark } from "~/utils/org/seat";

const emit = defineEmits<{ pick: [target: DoorTarget] }>();

const door = $door();
const busy = $busy();
const seen = $seen();

// The turn bus, as the tree reads it, since a polled "working" stays on after the turn ends.
const markOf = (session: LiveSession): Mark => {
  if (session.presence === "offline") return "offline";
  const bus = busy.keys[session.key];
  if (bus?.asking) return "waits";
  if (bus?.doing) return "working";
  return seen.keys[session.key] ? "unseen" : "idle";
};

const rows = computed(() =>
  door.assistants.map((session) => ({
    key: session.key,
    title: nameOf(session),
    face: session.agent ?? { name: "Chief of Staff", icon: 0 },
    presence: session.presence,
    state: Org.faceStateOf(markOf(session)),
    isOn: door.mode === "assistant" && door.key === session.key,
  })),
);
</script>

<template>
  <MenuList class="door-menu" data-region="door-menu" label="Who to ask">
    <MenuItem
      v-for="row in rows"
      :key="row.key"
      :checked="row.isOn"
      radio
      @click="emit('pick', { kind: 'assistant', key: row.key, project: door.project?.key })"
    >
      <template #lead>
        <OrgAgentIcon
          :icon="row.face.icon"
          :name="row.face.name"
          :presence="row.presence"
          role="EA"
          :size="16"
          :state="row.state"
        />
      </template>
      <CutText :text="row.title" />
    </MenuItem>
  </MenuList>
</template>

<style scoped>
.door-menu {
  @apply w-75;
}
</style>
