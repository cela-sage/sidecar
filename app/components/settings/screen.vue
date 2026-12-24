<script lang="ts" setup>
import { IconButton, Switch, Tabs, Tooltip, type Tab } from "@cela/design";
import { useNow } from "@vueuse/core";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";
import type { ThemePick } from "~/composables/chrome";
import type { ChatDetail } from "~/composables/conversation/detail";

const THEMES = [
  { id: "auto", label: "Auto" },
  { id: "dark", label: "Dark" },
  { id: "light", label: "Light" },
] satisfies (Tab & { id: ThemePick })[];

const WORK = [
  { id: "answers", label: "Hidden" },
  { id: "default", label: "Folded" },
  { id: "verbose", label: "All of it" },
] satisfies (Tab & { id: ChatDetail })[];

const cover = $cover();
const settings = $settings();
const usage = $usage();
const look = useTheme();
const chat = useChatDetail();
const now = useNow({ interval: 30_000 });

const weekly = computed(() => Usage.rows(usage.limits, now.value.getTime()).find((row) => row.kind === "seven_day"));

const pickTheme = (id?: string): void => {
  look.picked.value = THEMES.find((one) => one.id === id)?.id ?? look.picked.value;
};

const pickWork = (id?: string): void => {
  chat.detail.value = WORK.find((one) => one.id === id)?.id ?? chat.detail.value;
};

useShortcuts({}, { dismiss: cover.close, layer: Layer.Surface });
</script>

<template>
  <section class="settings" aria-label="Settings" data-region="settings">
    <header class="head window-head">
      <h1 class="title">Settings</h1>
      <Tooltip kbd="esc" label="Close">
        <IconButton icon="minimize" label="Close settings" @click="cover.close()" />
      </Tooltip>
    </header>
    <div class="scroll">
      <div class="list">
        <SettingsName />
        <SettingsRow name="Theme">
          <Tabs label="Theme" :model-value="look.picked.value" :tabs="THEMES" @update:model-value="pickTheme" />
        </SettingsRow>
        <SettingsRow name="Last messages in the sidebar">
          <Switch v-model="settings.hasLatest" aria-label="Last messages in the sidebar" />
        </SettingsRow>
        <SettingsRow detail="When it's done or needs you" name="Mac notifications">
          <Switch v-model="settings.hasMacNotices" aria-label="Mac notifications" />
        </SettingsRow>
        <SettingsRow name="Agents' work in the chat">
          <Tabs label="Agents' work" :model-value="chat.detail.value" :tabs="WORK" @update:model-value="pickWork" />
        </SettingsRow>
        <SettingsRow v-if="weekly" :detail="Usage.reset(weekly, now.getTime())" name="Claude this week">
          <Tooltip :label="Usage.tip(weekly, now.getTime())">
            <span class="used">{{ weekly.percent }}% used</span>
          </Tooltip>
        </SettingsRow>
        <SettingsClaude />
        <SettingsRest />
      </div>
    </div>
    <ConversationPrompt is-quiet />
  </section>
</template>

<style scoped>
.settings {
  @apply absolute inset-0 z-23 flex flex-col bg-surface;
}

.head {
  @apply flex h-16 flex-none items-center justify-between gap-3 border-b border-b-line pr-3 pl-5;
}

.title {
  @apply m-0 ink-text-subheading;
}

.scroll {
  @apply min-h-0 flex-1 scrollbar-thin overflow-y-auto;
}

.list {
  @apply mx-auto box-border flex w-full max-w-160 flex-col px-6 py-10;
}

.used {
  @apply flex-none tabular-nums;
}
</style>
