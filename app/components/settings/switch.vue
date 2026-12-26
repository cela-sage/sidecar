<script lang="ts" setup>
import { Switch } from "@cela/design";
import type { ConfigSwitch } from "~~/shared/types/config";

const { detail, isOnAtFirst, name, read, save } = defineProps<{
  detail: string;
  /** How it stands until the server has said. */
  isOnAtFirst?: boolean;
  name: string;
  read: () => Promise<ConfigSwitch>;
  save: (now: ConfigSwitch) => Promise<void>;
}>();

const { data: now, refresh } = useApi(() => read(), { default: () => ({ isOn: isOnAtFirst }) });
useEvents().on("settings.changed", refresh);
const { run: keep } = useAction((next: ConfigSwitch) => save(next));
const failure = ref<string>();

const turn = async (isOn: boolean): Promise<void> => {
  now.value = { isOn };
  failure.value = undefined;
  await keep({ isOn }).catch((error: unknown) => {
    now.value = { isOn: !isOn };
    failure.value = failLine(error, "It was not saved");
  });
};
</script>

<template>
  <SettingsRow :detail="failure ?? detail" :name="name">
    <Switch :aria-label="name" :model-value="now.isOn" @update:model-value="turn" />
  </SettingsRow>
</template>
