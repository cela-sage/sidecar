<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";
import { useShortcuts } from "~/composables/chrome/shortcut";
import { onClickOutside } from "@vueuse/core";
import type { GitRepo } from "~~/shared/types/git";
import type { GitPopRow } from "~/stores/git-branches";

const { repo } = defineProps<{ repo: GitRepo }>();

const branches = $gitBranches();
const box = useTemplateRef<HTMLElement>("box");
const searchField = useTemplateRef<HTMLInputElement>("searchField");
const fieldInput = useTemplateRef<HTMLInputElement[]>("fieldInput");
const place = ref({ left: 0, top: 0 });
const hasRoomLeft = ref(true);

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

onClickOutside(box, () => branches.close(), { ignore: ["[data-branch-toggle]"] });
onMounted(() => {
  const POP_W = 372;
  const MENU_W = 230;
  const GAP = 8;
  const toggle = document.querySelector("[data-branch-toggle]")?.getBoundingClientRect();
  const left = Math.max(GAP, Math.min(toggle?.left ?? GAP, window.innerWidth - POP_W - GAP));
  place.value = { left, top: (toggle?.bottom ?? GAP) + GAP };
  hasRoomLeft.value = left > MENU_W;
  searchField.value?.focus();
});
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
    Escape: { inInput: true, run: () => branches.back() },
  },
  { when: () => branches.isOpen },
);
</script>

<template>
  <Teleport to="body">
    <div
      ref="box"
      class="pop"
      role="menu"
      aria-label="Branches"
      data-region="review-git-branches"
      :style="{ left: `${place.left}px`, top: `${place.top}px` }"
    >
      <label class="search">
        <Icon class="glass" name="search" :size="12" />
        <input
          ref="searchField"
          v-model="branches.search"
          class="field-plain"
          :placeholder="placeholder"
          aria-label="Search branches"
        />
      </label>
      <div class="rows">
        <template v-for="(row, index) in branches.rows" :key="index">
          <div v-if="row.kind === 'head'" class="head mono-meta">{{ row.text }}</div>
          <div v-else-if="row.kind === 'line'" class="line" />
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
            <div
              class="item"
              role="menuitem"
              :aria-disabled="row.isOff"
              :data-off="row.isOff"
              :data-on="isSel(row)"
              @click="pressAction(row)"
            >
              <span class="label">{{ row.label }}</span>
              <span class="sub">{{ row.sub }}</span>
            </div>
          </Tooltip>
          <Tooltip v-else-if="row.kind === 'branch'" :label="rowTip(row) ?? ''" :open="rowTip(row) ? undefined : false">
            <div
              class="item"
              role="menuitem"
              :data-on="isSel(row)"
              @click="branches.pickRow(row.row)"
              @contextmenu.prevent="branches.openMenu(row.row)"
            >
              <span class="tick"><Icon v-if="row.row.isCurrent" name="check" :size="12" /></span>
              <span class="name" :data-current="row.row.isCurrent" :title="row.row.name">{{ row.row.name }}</span>
              <OrgAgentIcon
                v-if="typeof row.row.holder?.person?.icon === 'number'"
                :icon="row.row.holder.person.icon"
                :name="row.row.holder.person.name"
                :presence="row.row.holder.person.isOnline ? 'online' : 'offline'"
                :role="row.row.holder.person.role"
                :size="16"
              />
              <span class="spacer" />
              <span class="meta">{{ row.row.meta }}</span>
            </div>
          </Tooltip>
        </template>
      </div>
      <div
        v-if="branches.menuFor"
        class="menu"
        role="menu"
        :aria-label="branches.menuFor.name"
        :data-side="hasRoomLeft ? 'left' : 'right'"
      >
        <Tooltip
          v-for="(one, index) in branches.menu"
          :key="one.label"
          :label="(one.tip || undefined) ?? ''"
          :open="one.tip || undefined ? undefined : false"
        >
          <div class="item" role="menuitem" :data-on="index === branches.menuAt" @click="one.run()">
            <span class="label">{{ one.label }}</span>
          </div>
        </Tooltip>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.pop {
  @apply fixed z-30 flex w-93 flex-col rounded-lg border border-line-strong bg-surface p-1 shadow-float;
}

.search {
  @apply mb-0.5 flex h-7.5 items-center gap-1.5 px-2;
}

.glass {
  @apply flex-none text-ink-secondary;
}

.field-plain {
  @apply min-w-0 flex-1 border-0 bg-transparent p-0 ink-text-body text-ink outline-none;
}

.rows {
  @apply flex max-h-100 flex-col overflow-auto;
}

.head {
  @apply px-2 pt-2 pb-0.75 text-ink-tertiary normal-case;
}

.line {
  @apply mx-2 my-1 h-px bg-line;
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

.item {
  @apply flex min-h-7 cursor-pointer items-center gap-1.5 rounded-md py-0 pr-2 pl-1.5;
}

@media (hover: hover) and (pointer: fine) {
  .item:hover {
    @apply bg-surface-raised;
  }
}

.item[data-on="true"] {
  @apply bg-surface-raised;
}

.item[data-off="true"] {
  @apply cursor-not-allowed opacity-50;
}

.label {
  @apply flex-none ink-text-body text-ink;
}

.sub {
  @apply min-w-0 truncate ink-text-caption text-ink-secondary;
}

.tick {
  @apply inline-flex w-3.5 flex-none justify-center text-ink;
}

.name {
  @apply min-w-0 truncate ink-text-body font-mono font-medium;
}

.name[data-current="true"] {
  @apply font-medium;
}

.spacer {
  @apply flex-1;
}

.meta {
  @apply flex-none ink-text-meta font-mono text-ink-secondary tabular-nums;
}

.menu {
  @apply absolute top-20 z-31 flex w-56 flex-col rounded-lg border border-line-strong bg-surface p-1 shadow-float;
}

.menu[data-side="left"] {
  @apply right-full mr-1.5;
}

.menu[data-side="right"] {
  @apply left-full ml-1.5;
}
</style>
