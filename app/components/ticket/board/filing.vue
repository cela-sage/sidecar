<script lang="ts" setup>
import { Button, Chip, Icon, Tooltip } from "@cela/design";

const { teams } = defineProps<{ teams: string[] }>();

const ticket = $ticket();
const nav = $nav();
const popover = useTemplateRef<{ close: () => void; open: () => void }>("popover");
const title = ref("");
const isBug = ref(false);
const filingTeam = ref("");

const file = async (close: () => void): Promise<void> => {
  const named = title.value.trim();
  if (!named || !ticket.project) return;
  const bug = isBug.value;
  const team = filingTeam.value;
  title.value = "";
  isBug.value = false;
  filingTeam.value = "";
  close();
  const slug = await ticket.file({ title: named, bug });
  if (!slug) return;
  if (team) await ticket.set(slug, { team });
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
        <input v-model="title" class="new-title" aria-label="Title" placeholder="Name the ticket" />
        <div class="new-row">
          <Tooltip label="A bug skips refinement and goes to its team's Todo">
            <button class="bug plain-button focusable" :aria-pressed="isBug" type="button" @click="isBug = !isBug">
              <Icon name="bug" />Bug
            </button>
          </Tooltip>
          <Popover placement="bottom" width="w-56">
            <template #trigger>
              <Chip caret label="In" :value="filingTeam ? `# ${filingTeam}` : 'Any team'" />
            </template>
            <template #default="{ close: done }">
              <div class="menu">
                <MenuRow :aria-pressed="!filingTeam" @click="((filingTeam = ''), done())">Any team</MenuRow>
                <MenuRow
                  v-for="one in teams"
                  :key="one"
                  :aria-pressed="filingTeam === one"
                  @click="((filingTeam = one), done())"
                >
                  # {{ one }}
                </MenuRow>
              </div>
            </template>
          </Popover>
          <span class="grow" />
          <Button kbd="esc" variant="ghost" @click="close">Cancel</Button>
          <Button :disabled="!title.trim()" kbd="↵" type="submit" variant="primary">File it</Button>
        </div>
        <p class="new-note">
          The ticket opens as soon as you file it. Its lead refines the title, writes the description, then routes it.
        </p>
      </form>
    </template>
  </Popover>
</template>

<style scoped>
.menu {
  @apply flex flex-col p-1;
}

.new {
  @apply flex flex-col gap-2.5 p-4;
}

.new-kicker {
  @apply ink-text-caption text-ink-secondary;
}

.new-title {
  @apply box-border min-h-11 w-full rounded-lg border-0 bg-surface px-3.5 ink-text-body-lg text-ink outline-none placeholder:text-ink-tertiary focus-visible:ring-1 focus-visible:ring-line-strong;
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
