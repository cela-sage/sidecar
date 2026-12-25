<script lang="ts" setup>
import { Switch } from "@cela/design";

const { data: config } = useApi(api.claude.globalConfig, { default: () => ({ isOn: false }) });
const { run: setConfig } = useAction(api.claude.setGlobalConfig);
const failure = ref<string>();

const save = async (isOn: boolean): Promise<void> => {
  config.value = { isOn };
  failure.value = undefined;
  await setConfig({ isOn }).catch((error: unknown) => {
    config.value = { isOn: !isOn };
    failure.value = failLine(error, "It was not saved");
  });
};
</script>

<template>
  <SettingsRow
    :detail="failure ?? 'CLAUDE.md, skills, plugins and connectors, for new agents'"
    name="Your global Claude config"
  >
    <Switch aria-label="Your global Claude config" :model-value="config.isOn" @update:model-value="save" />
  </SettingsRow>
</template>
