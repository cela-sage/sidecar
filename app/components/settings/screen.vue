<script lang="ts" setup>
import { IconButton, Switch, Tabs, Tooltip, type Tab } from "@cela/design";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";
import type { ChatDetail, ThemePick } from "~~/shared/types/settings";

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

const settings = $settings();
const saved = $saved();
const look = useTheme();
const plan = usePlan();

const longest = computed(() => Plan.longest(plan.value));

const pickTheme = (id?: string): void => {
  look.picked.value = THEMES.find((one) => one.id === id)?.id ?? look.picked.value;
};

const pickWork = (id?: string): void => {
  saved.chat.detail = WORK.find((one) => one.id === id)?.id ?? saved.chat.detail;
};

useShortcuts({}, { dismiss: settings.close, layer: Layer.Surface });
</script>

<template>
  <section class="settings" aria-label="Settings" data-region="settings">
    <header class="head window-head">
      <h1 class="title">Settings</h1>
      <Tooltip class="close" kbd="esc" label="Close">
        <IconButton icon="minimize" label="Close settings" @click="settings.close()" />
      </Tooltip>
    </header>
    <div class="scroll">
      <div class="list">
        <SettingsName />
        <SettingsRow name="Theme">
          <Tabs label="Theme" :model-value="look.picked.value" :tabs="THEMES" @update:model-value="pickTheme" />
        </SettingsRow>
        <SettingsRow name="Last messages in the sidebar">
          <Switch v-model="saved.org.hasLatest" aria-label="Last messages in the sidebar" />
        </SettingsRow>
        <SettingsSwitch
          detail="When it's done or needs you"
          is-on-at-first
          name="Mac notifications"
          :read="api.notice.mac"
          :save="api.notice.setMac"
        />
        <SettingsSwitch
          detail="While Sidecar is open, until you close the lid"
          name="Keep the Mac awake"
          :read="api.power.awake"
          :save="api.power.setAwake"
        />
        <SettingsSwitch
          detail="Sidecar stays there when you close its window"
          is-on-at-first
          name="Icon in the menu bar"
          :read="api.menuBar.shown"
          :save="api.menuBar.show"
        />
        <SettingsSwitch
          detail="After a limit or a lost connection"
          name="Resume agents by themselves"
          :read="api.wrap.resuming"
          :save="api.wrap.setResuming"
        />
        <SettingsRow name="Agents' work in the chat">
          <Tabs label="Agents' work" :model-value="saved.chat.detail" :tabs="WORK" @update:model-value="pickWork" />
        </SettingsRow>
        <SettingsCookies />
        <SettingsRow
          v-if="longest"
          :detail="longest.about"
          :name="longest.id === 'month' ? 'Claude this month' : 'Claude this week'"
        >
          <span class="used">{{ longest.value }}</span>
        </SettingsRow>
        <SettingsMemory />
        <SettingsClaude />
        <SettingsSidecar />
        <SettingsRest />
      </div>
    </div>
    <ChiefPrompt />
  </section>
</template>

<style scoped>
.settings {
  @apply flex h-full flex-col;
}

.head {
  @apply relative flex h-11 flex-none items-center justify-center;
}

.title {
  @apply m-0 ink-text-subheading;
}

.close {
  @apply absolute top-1.5 right-3;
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
