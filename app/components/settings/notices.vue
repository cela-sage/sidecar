<script lang="ts" setup>
import { Switch } from "@cela/design";

const { data: mac } = useApi(api.notice.mac, { default: () => ({ isOn: true }) });
const { run: setMac } = useAction(api.notice.setMac);
const failure = ref<string>();

const save = async (isOn: boolean): Promise<void> => {
  mac.value = { isOn };
  failure.value = undefined;
  await setMac({ isOn }).catch((error: unknown) => {
    mac.value = { isOn: !isOn };
    failure.value = failLine(error, "It was not saved");
  });
};
</script>

<template>
  <SettingsRow :detail="failure ?? `When it's done or needs you`" name="Mac notifications">
    <Switch aria-label="Mac notifications" :model-value="mac.isOn" @update:model-value="save" />
  </SettingsRow>
</template>
