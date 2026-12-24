<script lang="ts" setup>
import { MenuBack, MenuItem, MenuList } from "@cela/design";

type Page = "icon" | "into" | "root";

const ask = $projectAsk();
const chart = $projectChart();
const hand = $projectTeam();
const { isOpen, openAt, point } = useMenuAt();
const id = ref("");
const page = ref<Page>("root");

const found = computed(() => chart.find(id.value));
const name = computed(() => found.value?.team?.name ?? found.value?.domain.name ?? "");
const others = computed(() => chart.domains.filter((one) => one.id !== found.value?.domain.id));
const into = computed(() => (found.value?.team ? "Move to" : "Merge with"));

const openFor = (event: MouseEvent, next: string): void => {
  id.value = next;
  page.value = "root";
  openAt(event.clientX, event.clientY);
};

const act = (close: () => void, run: () => void): void => {
  close();
  run();
};

const rename = (): void => {
  if (found.value?.team) hand.type(id.value);
  else ask.begin(`Rename ${name.value} to `);
};

const send = (to: string): void => {
  if (found.value?.team) ask.made(chart.move(id.value, to));
  else ask.made(chart.merge(id.value, to));
};

defineExpose({ openFor });
</script>

<template>
  <Popover v-model:open="isOpen" align="start" :at="point" :offset="0" :width="page === 'icon' ? 'w-60' : 'w-56'">
    <template #default="{ close }">
      <ProjectIconPick
        v-if="page === 'icon'"
        has-back
        :icon="found?.domain.icon"
        @back="page = 'root'"
        @draw="act(close, () => ask.draw(id, $event))"
        @pick="act(close, () => chart.setIcon(id, $event))"
      />
      <MenuList v-else-if="page === 'into'" :label="into">
        <MenuBack :label="into" @back="page = 'root'" />
        <MenuItem v-for="one in others" :key="one.id" @click="act(close, () => send(one.id))">{{ one.name }}</MenuItem>
      </MenuList>
      <MenuList v-else :label="name">
        <MenuItem @click="act(close, rename)">Rename</MenuItem>
        <MenuItem v-if="!found?.team" @click="act(close, () => ask.begin(`Add  to ${name}`, 4))">Add a team</MenuItem>
        <MenuItem v-if="!found?.team" opens @click="page = 'icon'">Change icon</MenuItem>
        <MenuItem v-if="others.length" opens @click="page = 'into'">{{ into }}</MenuItem>
        <MenuItem v-if="found?.team || chart.canRemove" danger @click="act(close, () => ask.made(chart.remove(id)))">
          Remove
        </MenuItem>
      </MenuList>
    </template>
  </Popover>
</template>
