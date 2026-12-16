<script lang="ts" setup>
import type { TaskMeta } from "~/utils/workstream/look";

const { depth = 0, meta } = defineProps<{ depth?: number; meta: TaskMeta }>();

const task = $task();
const chrome = useChrome();

const save = (description: string): void => {
  task.describing = undefined;
  if (description === (meta.description ?? "")) return;
  void task.describe(meta.slug, description).catch((error: unknown) => {
    const said = failLine(error, `Could not describe ${meta.title}`);
    chrome.toast(withNextStep(said, "Describe it again from the team's menu."), "destructive");
  });
};
</script>

<template>
  <OrgDraft
    action="Describe"
    can-be-empty
    :depth="depth"
    :initial="meta.description ?? ''"
    label="Describe the workstream"
    :max="Workstreams.DESCRIPTION_MAX"
    placeholder="One line about the workstream"
    tip="Shows in the channel's topic and this row's tip. Empty clears it · {enter}"
    @cancel="task.describing = undefined"
    @name="save"
  />
</template>
