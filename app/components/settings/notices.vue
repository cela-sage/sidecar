<script lang="ts" setup>
import { Switch } from "@cela/design";
import type { MacNotices } from "~~/shared/types/notice";

const isOn = ref(true);
const failure = ref<string>();

const load = async (): Promise<void> => {
  const saved = await $fetch<MacNotices>("/api/notices/mac").catch(() => undefined);
  isOn.value = saved?.isOn ?? true;
};

const save = async (on: boolean): Promise<void> => {
  isOn.value = on;
  failure.value = undefined;
  await $fetch("/api/notices/mac", { body: { isOn: on }, method: "PUT" }).catch((error: unknown) => {
    isOn.value = !on;
    failure.value = failLine(error, "It was not saved");
  });
};

void load();
</script>

<template>
  <SettingsRow :detail="failure ?? `When it's done or needs you`" name="Mac notifications">
    <Switch aria-label="Mac notifications" :model-value="isOn" @update:model-value="save" />
  </SettingsRow>
</template>
