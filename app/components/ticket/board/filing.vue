<script lang="ts" setup>
import { Button, Chip, Icon, MenuItem, MenuLabel, MenuList, TextField, Tooltip } from "@cela/design";
import type { TeamGroup } from "~/utils/tasks";

const { groups } = defineProps<{ groups: TeamGroup[] }>();

const ticket = $ticket();
const sc = useSidecar();
const chrome = useChrome();
const nav = $nav();
const popover = useTemplateRef<{ close: () => void; open: () => void }>("popover");
const title = ref("");
const isBug = ref(false);
const filingTeam = ref("");

// New ticket has closed by the time a filing fails, so each failure is a toast that says where to try again.
const file = async (close: () => void): Promise<void> => {
  const named = title.value.trim();
  if (!named || !ticket.project) return;
  const bug = isBug.value;
  const team = filingTeam.value;
  title.value = "";
  isBug.value = false;
  filingTeam.value = "";
  close();
  const { slug, failure } = await ticket.file({ title: named, bug });
  if (failure) chrome.toast(withNextStep(failure, "File it again from New ticket."), "destructive");
  if (!slug) return;
  const unset = team ? await ticket.set(slug, { team }) : undefined;
  if (unset) chrome.toast(withNextStep(unset, "Pick its team in the ticket's settings."), "destructive");
  if (!ticket.slug) nav.go({ kind: "ticket", slug });
};

defineExpose({ open: (): void => popover.value?.open() });
</script>

<template>
  <Popover ref="popover" align="end" placement="bottom" width="w-115">
    <template #trigger="{ open }">
      <Button :aria-expanded="open" kbd="N" size="sm" variant="secondary">New ticket</Button>
    </template>
    <template #default="{ close }">
      <form class="new" @keydown.esc.prevent="close" @submit.prevent="file(close)">
        <span class="new-kicker">New ticket</span>
        <TextField
          v-model="title"
          aria-label="Title"
          autofocus
          class="new-title"
          placeholder="Name the ticket"
          size="lg"
        />
        <div class="new-row">
          <Tooltip label="A bug skips refinement and goes to its team's Todo">
            <button class="bug plain-button focusable" :aria-pressed="isBug" type="button" @click="isBug = !isBug">
              <Icon name="bug" />Bug
            </button>
          </Tooltip>
          <Popover placement="bottom" width="w-56">
            <template #trigger>
              <Chip caret label="In" :value="filingTeam ? Tasks.titleOf(sc.catalogue.value, filingTeam) : 'Any team'" />
            </template>
            <template #default="{ close: done }">
              <MenuList label="Team">
                <MenuItem :checked="!filingTeam" radio @click="((filingTeam = ''), done())">Any team</MenuItem>
                <template v-for="group in groups" :key="group.domain">
                  <MenuLabel>{{ group.domain }}</MenuLabel>
                  <MenuItem
                    v-for="one in group.teams"
                    :key="one.slug"
                    :checked="filingTeam === one.slug"
                    radio
                    @click="((filingTeam = one.slug), done())"
                  >
                    {{ Tasks.nameOf(sc.catalogue.value, one.slug).name }}
                  </MenuItem>
                </template>
              </MenuList>
            </template>
          </Popover>
          <span class="grow" />
          <Button variant="ghost" @click="close">Cancel</Button>
          <Button :disabled="!title.trim()" type="submit" variant="primary">File it</Button>
        </div>
        <p class="new-note">
          The ticket opens as soon as you file it. Its lead refines the title, writes the description, then routes it.
        </p>
      </form>
    </template>
  </Popover>
</template>

<style scoped>
.new {
  @apply flex flex-col gap-2.5 p-4;
}

.new-kicker {
  @apply ink-text-caption text-ink-secondary;
}

.new-title {
  @apply max-w-none;
}

.new-row {
  @apply mt-0.5 flex items-center gap-2;
}

.bug {
  @apply inline-flex h-7 flex-none items-center gap-1.5 rounded-full border-0 bg-surface pr-2.5 pl-2 ink-text-small text-ink-secondary hover:text-ink;
}

.bug[aria-pressed="true"] {
  @apply bg-line-strong text-ink;
}

.bug[aria-pressed="true"] :deep(.ink-icon) {
  @apply text-danger;
}

.grow {
  @apply flex-1;
}

.new-note {
  @apply m-0 ink-text-caption text-ink-secondary;
}
</style>
