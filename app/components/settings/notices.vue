<script lang="ts" setup>
import { Tabs, type Tab } from "@cela/design";
import type { NoticeWay } from "~~/shared/types/notice";

const WAYS = [
  { id: "off", label: "Off" },
  { id: "system", label: "System" },
] satisfies (Tab & { id: NoticeWay })[];
const NAME = "Notifications";

const { data: way, refresh } = useApi(() => api.notice.way(), { default: (): NoticeWay => "system" });
useEvents().on("settings.changed", refresh);
const { run: keep } = useAction(api.notice.setWay);
const failure = ref<string>();

const pick = async (id?: string): Promise<void> => {
  const next = WAYS.find((one) => one.id === id)?.id;
  const was = way.value;
  if (!next || next === was) return;
  way.value = next;
  failure.value = undefined;
  await keep(next).catch((error: unknown) => {
    way.value = was;
    failure.value = failLine(error, "It was not saved");
  });
};
</script>

<template>
  <SettingsRow :detail="failure ?? `When it's done or needs you`" :name="NAME">
    <Tabs :label="NAME" :model-value="way" :tabs="WAYS" @update:model-value="pick" />
  </SettingsRow>
</template>
