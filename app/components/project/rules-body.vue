<script lang="ts" setup>
import { Button, Icon, IconButton, MenuItem, MenuList, Tooltip } from "@cela/design";
import { useDebounceFn } from "@vueuse/core";
import type { RuleAddress } from "~~/lib/sidecar/rules";
import type { RuleStack, RuleStackRow } from "~~/shared/types/project-proposal";

const SAVE_MS = 600;

const { address } = defineProps<{ address: RuleAddress }>();

const flow = $projectFlow();
const links = useLinks();
const events = useEvents();
const stack = ref<RuleStack>();
const openId = ref<string>();
const held = ref("");
const isDirty = ref(false);
const isSaved = ref(false);
const isAsking = ref(false);
const refusal = ref<string>();

const defaultId = computed(() => {
  if (address.team) return "team";
  return address.domain ? "domain" : "project";
});
const rows = computed(() => stack.value?.rows ?? []);
const open = computed(() => rows.value.find((one) => one.id === openId.value));
const isRepo = computed(() => !!open.value?.id.startsWith("repo:"));
const isProjectRow = computed(() => open.value?.id === "project");
const isSavedRule = computed(() => !open.value?.isDraft && !!open.value?.text.trim());
const hasDraftBand = computed(() => !!open.value?.isDraft && !isAsking.value);
const isDrafting = computed(() => isProjectRow.value && !!stack.value?.isDrafting);
const encodedKey = computed(() => encodeURIComponent(address.project));

const lineCount = (row: RuleStackRow): number => (row.text.trim() ? row.text.trim().split("\n").length : 0);

const meta = computed(() => {
  if (!open.value) return "";
  if (open.value.path) return homePath(open.value.path);
  return `the sidecar's store · ${plural(lineCount(open.value), "line")}`;
});

const load = async (): Promise<void> => {
  const query = { ...(address.domain ? { domain: address.domain } : {}), ...(address.team ? { team: address.team } : {}) };
  const read = await $fetch<RuleStack>(`/api/projects/${encodedKey.value}/layers`, { query }).catch((error: unknown) => {
    refusal.value = failReason(error) ?? "The rules could not be read.";
    return undefined;
  });
  if (!read) return;
  stack.value = read;
  if (!read.rows.some((one) => one.id === openId.value)) openId.value = defaultId.value;
  if (!isDirty.value) held.value = open.value?.text ?? "";
};

const choose = (row: RuleStackRow): void => {
  openId.value = row.id;
  held.value = row.text;
  isDirty.value = false;
  isSaved.value = false;
  isAsking.value = false;
};

const save = useDebounceFn(async (): Promise<void> => {
  const row = open.value;
  if (!row || row.isLocked) return;
  const query = { ...(row.domain ? { domain: row.domain } : {}), ...(row.team ? { team: row.team } : {}) };
  try {
    await $fetch(`/api/projects/${encodedKey.value}/rule`, { body: { text: held.value }, method: "PUT", query });
    isDirty.value = false;
    isSaved.value = true;
    refusal.value = undefined;
  } catch (error: unknown) {
    refusal.value = failReason(error) ?? "The rule was not saved.";
  }
}, SAVE_MS);

const text = computed({
  get: () => held.value,
  set: (next: string) => {
    held.value = next;
    isDirty.value = true;
    isSaved.value = false;
    void save();
  },
});

const draftAgain = async (isReplacing: boolean): Promise<void> => {
  isAsking.value = false;
  if (stack.value) stack.value.isDrafting = true;
  await $fetch(`/api/projects/${encodedKey.value}/rule/draft`, { body: { isReplacing }, method: "POST" }).catch((error: unknown) => {
    refusal.value = failReason(error) ?? "The draft did not start.";
  });
};

const askDraftAgain = (): void => {
  if (isSavedRule.value) isAsking.value = true;
  else void draftAgain(false);
};

const isLayersOpen = ref(false);

watch(
  () => [address.project, address.domain, address.team],
  () => {
    openId.value = undefined;
    void load();
  },
  { immediate: true },
);

events.on("rule.changed", ({ data }) => {
  if (data.project === address.project) void load();
});
</script>

<template>
  <div class="body">
    <aside v-if="!flow.isNarrow" class="layers">
      <span class="eye mono-meta">Loads in this order</span>
      <div class="list" role="list">
        <button
          v-for="(row, at) in rows"
          :key="row.id"
          class="layer plain-button focusable"
          type="button"
          role="listitem"
          :aria-current="row.id === openId"
          :data-on="row.id === openId"
          @click="choose(row)"
        >
          <span class="n">{{ at + 1 }}</span>
          <span class="what">
            <span class="name">{{ row.name }}</span>
            <span class="who">{{ row.who }}</span>
          </span>
          <span v-if="row.isDraft" class="draft">draft</span>
          <Icon v-if="row.isLocked" class="lock" name="lock" label="Read only" :size="12" />
          <span class="lines">{{ lineCount(row) }}</span>
        </button>
      </div>
    </aside>

    <ProjectRuleEditor
      v-if="open"
      v-model="text"
      draft-tip="Agents do not load it until you accept it"
      :is-draft="open.isDraft"
      :is-drafting="isDrafting"
      :is-locked="open.isLocked"
      :is-saved="isSaved"
      :meta="meta"
      :title="open.name"
    >
      <template v-if="flow.isNarrow" #lead>
        <Popover v-model:open="isLayersOpen" align="start" width="w-72">
          <template #trigger>
            <Tooltip label="Loads in this order">
              <IconButton
                :aria-expanded="isLayersOpen"
                icon="layers"
                :label="`${isLayersOpen ? 'Hide' : 'Show'} the layers`"
                :pressed="isLayersOpen"
                size="sm"
              />
            </Tooltip>
          </template>
          <template #default="{ close }">
            <MenuList label="Loads in this order">
              <MenuItem
                v-for="(row, at) in rows"
                :key="row.id"
                :checked="row.id === openId"
                :detail="row.who"
                radio
                @click="(choose(row), close())"
              >
                {{ at + 1 }}. {{ row.name }}
              </MenuItem>
            </MenuList>
          </template>
        </Popover>
      </template>
      <template #actions>
        <Tooltip v-if="isProjectRow && !isAsking" label="Reads the folders again and writes a new draft">
          <button class="quiet plain-button" type="button" :disabled="isDrafting" @click="askDraftAgain">
            Draft again
          </button>
        </Tooltip>
        <Tooltip v-if="isRepo" label="Opens it in Files">
          <button class="quiet plain-button" type="button" @click="open?.path && links.open(open.path)">
            Open in Files
          </button>
        </Tooltip>
      </template>
      <template #band>
        <div v-if="refusal" class="band" role="alert"><p class="field-error" role="alert">{{ refusal }}</p></div>
        <div v-else-if="isRepo" class="band" role="status">
          <span class="band-text">This file lives in the repo and the sidecar never edits it. An agent working in {{ open.who }} loads it as it is.</span>
        </div>
        <div v-else-if="isAsking" class="band" role="status">
          <span class="band-text">A new draft replaces the saved rule, and agents load no project rule until you accept it.</span>
          <Button size="sm" @click="draftAgain(true)">Replace it</Button>
          <Button size="sm" @click="isAsking = false">Keep it</Button>
        </div>
        <div v-else-if="hasDraftBand" class="band" role="status">
          <span class="band-text">This is a draft, and agents load no project rule until you accept it.</span>
          <Button size="sm" @click="save">Accept</Button>
        </div>
      </template>
      <template #foot>
        <ProjectRuleAsk v-if="stack" :address="address" :seat="stack.seat" />
      </template>
    </ProjectRuleEditor>
  </div>
</template>

<style scoped>
.body {
  @apply flex min-h-0 flex-1 gap-4 p-6;
}

.layers {
  @apply flex w-72.5 flex-none flex-col gap-1.5 overflow-y-auto;
}

.eye {
  @apply px-0.5 text-ink-tertiary;
}

.list {
  @apply flex flex-col gap-px;
}

.layer {
  @apply relative flex min-h-12.5 items-center gap-2.25 rounded-lg border-0 bg-transparent px-2 py-1.5 text-left hover:bg-surface-raised;
}

.layer[data-on="true"] {
  @apply bg-surface-raised;
}

.layer[data-on="true"]::before {
  content: "";
  @apply absolute top-2.5 bottom-2.5 -left-px w-0.5 rounded-xs bg-invert;
}

.n {
  @apply w-4.5 flex-none text-center ink-text-meta text-ink-tertiary;
}

.what {
  @apply flex min-w-0 flex-1 flex-col gap-px;
}

.name {
  @apply truncate ink-text-caption font-medium text-ink;
}

.layer[data-on="true"] .name {
  @apply font-medium;
}

.who {
  @apply truncate ink-text-caption text-ink-secondary;
}

.draft {
  @apply flex-none rounded-sm border border-dashed border-line-strong px-1.25 ink-text-meta font-medium tracking-wide text-ink-secondary;
}

.lock {
  @apply flex-none text-ink-tertiary;
}

.lines {
  @apply flex-none ink-text-meta text-ink-tertiary;
}

.quiet {
  @apply flex-none border-0 bg-transparent px-1 ink-text-caption font-medium whitespace-nowrap text-ink-secondary hover:text-ink disabled:opacity-50;
}

.band {
  @apply flex min-h-11 flex-none items-center gap-2.5 border-b border-b-line bg-surface-raised py-1.75 pr-2 pl-3.5;
}

.band-text {
  @apply min-w-0 flex-1 ink-text-caption text-ink text-pretty;
}

@media (max-width: 1099px) {
  .body {
    @apply flex-col;
  }
}
</style>
