<script lang="ts" setup>
import { MenuField, MenuItem, MenuLabel, MenuList, MenuSeparator, Tooltip } from "@cela/design";
import { useShortcuts } from "~/composables/chrome/shortcut";
import type { GitRepo } from "~~/shared/types/git";
import type { GitPopRow } from "~/stores/git/branches";

const { repo } = defineProps<{ repo: GitRepo }>();

const branches = $gitBranches();
const box = useTemplateRef<HTMLElement>("box");
const fieldInput = useTemplateRef<HTMLInputElement[]>("fieldInput");
const head = shallowRef<HTMLElement>();
const menuRow = shallowRef<HTMLElement>();
const width = ref(0);

const isSel = (row: GitPopRow): boolean => row === branches.current;

const placeholder = computed(() =>
  branches.compareFrom ? `Compare ${branches.compareFrom} with…` : "Search branches",
);

const fieldSub = computed(() => {
  const field = branches.field;
  if (!field) return "";
  if (field.kind === "rename") return `Renames the local branch only. origin/${field.of} keeps its name. ↵ renames.`;
  if (field.from) return `From ${field.from}. ↵ creates and switches.`;
  const changes = repo.work.length;
  const come = changes ? `, and your ${changes === 1 ? "change comes" : `${changes} changes come`} with it` : "";
  return `From ${repo.label} at ${repo.shortHead}${come}. ↵ creates and switches.`;
});

const rowTip = (row: GitPopRow): string | undefined => {
  if (row.kind !== "branch") return undefined;
  if (row.row.holder) return row.row.holder.tip;
  return branches.compareFrom ? `Compare with ${branches.compareFrom} · ↵` : "Switch · ↵, more · →";
};

const pressAction = (row: GitPopRow): void => {
  if (row.kind !== "action" || row.isOff) return;
  if (row.id === "update") void branches.update();
  else branches.startNew();
};

// It opens under the Git head with the panel's outer edges on the head's, borders counted, so it never runs past the pane.
onMounted(() => {
  head.value = document.querySelector<HTMLElement>('[data-region="review-git-head"]') ?? undefined;
  const panel = box.value?.closest<HTMLElement>(".ink-popover");
  const frame = panel ? panel.offsetWidth - panel.clientWidth : 0;
  width.value = Math.max((head.value?.offsetWidth ?? 0) - frame, 0);
  box.value?.querySelector<HTMLInputElement>(".ink-menu__input")?.focus();
});
// The side menu opens beside the row the keys reached, which is the one the store marks.
watch(
  () => branches.menuFor,
  () => void nextTick(() => (menuRow.value = box.value?.querySelector<HTMLElement>('[data-on="true"]') ?? undefined)),
);
watch(
  () => branches.field,
  () => void nextTick(() => fieldInput.value?.[0]?.focus()),
);
watch(
  () => branches.at,
  () => void nextTick(() => box.value?.querySelector('[data-on="true"]')?.scrollIntoView({ block: "nearest" })),
);

useShortcuts(
  {
    ArrowDown: { inInput: true, repeat: true, run: () => (branches.menuFor ? branches.moveMenu(1) : branches.move(1)) },
    ArrowLeft: { inInput: true, run: () => branches.menuFor && branches.back(), when: () => !!branches.menuFor },
    ArrowRight: { inInput: true, run: () => branches.right(), when: () => !branches.field },
    ArrowUp: { inInput: true, repeat: true, run: () => (branches.menuFor ? branches.moveMenu(-1) : branches.move(-1)) },
    Enter: { inInput: true, run: () => branches.enter() },
  },
  { when: () => branches.isOpen },
);

// Escape steps back out of the side menu, the name field or a compare first, and Ink closes the popover once nothing is left.
const onEscape = (event: KeyboardEvent): void => {
  if (!branches.menuFor && !branches.field && !branches.compareFrom) return;
  event.stopPropagation();
  branches.back();
};
</script>

<template>
  <Popover
    align="start"
    :anchor="head"
    label="Branches"
    :offset="8"
    :open="true"
    placement="bottom"
    width="w-auto"
    @update:open="(open) => !open && branches.close()"
  >
    <div
      ref="box"
      class="pop"
      data-region="review-git-branches"
      :style="width ? { width: `${width}px` } : undefined"
      @keydown.esc="onEscape"
    >
      <MenuField v-model="branches.search" label="Search branches" :placeholder="placeholder" />
      <MenuList :autofocus="false" label="Branches" :rows="11">
        <template v-for="(row, index) in branches.rows" :key="index">
          <MenuLabel v-if="row.kind === 'head'">{{ row.text }}</MenuLabel>
          <MenuSeparator v-else-if="row.kind === 'line'" />
          <div v-else-if="row.kind === 'field' && branches.field" class="field">
            <input
              ref="fieldInput"
              v-model="branches.field.name"
              class="field-plain name-field"
              spellcheck="false"
              aria-label="Branch name"
            />
            <div class="field-sub">{{ fieldSub }}</div>
          </div>
          <Tooltip v-else-if="row.kind === 'action'" :label="row.tip">
            <MenuItem
              :current="isSel(row) && !row.isOff"
              :data-on="isSel(row)"
              :disabled="row.isOff"
              @click="pressAction(row)"
            >
              {{ row.label }}
              <template #end
                ><span class="sub">{{ row.sub }}</span></template
              >
            </MenuItem>
          </Tooltip>
          <Tooltip v-else-if="row.kind === 'branch'" :label="rowTip(row) ?? ''" :open="rowTip(row) ? undefined : false">
            <MenuItem
              :checked="row.row.isCurrent"
              :current="isSel(row)"
              :data-on="isSel(row)"
              @click="branches.pickRow(row.row)"
              @contextmenu.prevent="branches.openMenu(row.row)"
            >
              <span class="name">{{ row.row.name }}</span>
              <template #end>
                <OrgAgentIcon
                  v-if="typeof row.row.holder?.person?.icon === 'number'"
                  :born="row.row.holder.person.born"
                  :icon="row.row.holder.person.icon"
                  :name="row.row.holder.person.name"
                  :presence="row.row.holder.person.isOnline ? 'online' : 'offline'"
                  :role="row.row.holder.person.role"
                  :size="16"
                />
                <span class="meta">{{ row.row.meta }}</span>
              </template>
            </MenuItem>
          </Tooltip>
        </template>
      </MenuList>
    </div>
    <Popover
      v-if="branches.menuFor && menuRow"
      align="start"
      :anchor="menuRow"
      :offset="6"
      :open="true"
      placement="right"
      width="w-56"
      @update:open="(open) => !open && branches.back()"
    >
      <MenuList :autofocus="false" :label="branches.menuFor.name">
        <Tooltip
          v-for="(one, index) in branches.menu"
          :key="one.label"
          :label="(one.tip || undefined) ?? ''"
          :open="one.tip || undefined ? undefined : false"
        >
          <MenuItem :current="index === branches.menuAt" @click="one.run()">{{ one.label }}</MenuItem>
        </Tooltip>
      </MenuList>
    </Popover>
  </Popover>
</template>

<style scoped>
.pop {
  @apply flex flex-col p-1;
}

.field-plain {
  @apply min-w-0 flex-1 border-0 bg-transparent p-0 ink-text-body text-ink outline-none;
}

.field {
  @apply flex flex-col gap-0.5 rounded-md bg-surface-raised px-2 pt-1 pb-1.25;
}

.name-field {
  @apply h-6 w-full font-mono font-medium;
}

.field-sub {
  @apply ink-text-caption text-pretty text-ink-secondary;
}

.sub {
  @apply max-w-48 min-w-0 truncate ink-text-caption text-ink-secondary;
}

.name {
  @apply block min-w-0 truncate font-mono;
}

.meta {
  @apply flex-none ink-text-meta font-mono text-ink-secondary tabular-nums;
}
</style>
