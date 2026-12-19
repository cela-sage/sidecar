<script lang="ts" setup>
import { Button, Icon, IconButton, Tooltip } from "@cela/design";

const np = $newProject();
const editing = ref<string>();
const named = ref("");
const addingTo = ref<string>();
const added = ref("");

const vFocus = { mounted: (el: HTMLInputElement) => el.focus() };

const startRename = (id: string, name: string): void => {
  editing.value = id;
  named.value = name;
};

const finishRename = (domainId: string): void => {
  if (editing.value && named.value.trim()) np.renameTeam({ domainId, teamId: editing.value, name: named.value.trim() });
  editing.value = undefined;
};

const finishAdd = (domainId: string): void => {
  if (added.value.trim()) np.addTeam(domainId, added.value.trim());
  added.value = "";
  addingTo.value = undefined;
};
</script>

<template>
  <div class="teams">
    <ProjectReading v-if="np.phase !== 'ready'" :phase="np.phase" :proposal="np.proposal" />
    <section v-for="domain in np.draft.domains" v-else :key="domain.id" class="domain" :aria-label="domain.name">
      <header class="head">
        <Icon :name="NameIcon.pick({ icon: domain.icon, name: domain.name })" :size="16" />
        <span class="name">{{ domain.name }}</span>
        <span class="count">{{ domain.teams.length || "No teams yet" }}</span>
      </header>
      <TransitionGroup class="rows" name="ink-fold" role="list" tag="div">
        <div v-for="team in domain.teams" :key="team.id" class="ink-fold" role="listitem">
          <div class="ink-fold__body">
            <div class="row">
              <span class="hash" aria-hidden="true">#</span>
              <input
                v-if="editing === team.id"
                v-model="named"
                v-focus
                class="rename"
                aria-label="Team name"
                @blur="finishRename(domain.id)"
                @keydown.enter="finishRename(domain.id)"
                @keydown.esc.stop="editing = undefined"
              />
              <button v-else class="team plain-button focusable" type="button" @click="startRename(team.id, team.name)">
                <span class="team-name">{{ team.name }}</span>
                <span v-if="team.note" class="team-note">{{ team.note }}</span>
              </button>
              <Tooltip label="Leave it out">
                <IconButton
                  class="leave"
                  icon="x"
                  label="Leave it out"
                  size="sm"
                  @click="np.removeTeam(domain.id, team.id)"
                />
              </Tooltip>
            </div>
          </div>
        </div>
      </TransitionGroup>
      <div class="add">
        <input
          v-if="addingTo === domain.id"
          v-model="added"
          v-focus
          class="rename"
          :aria-label="`A new team in ${domain.name}`"
          placeholder="The team's name"
          @blur="finishAdd(domain.id)"
          @keydown.enter="finishAdd(domain.id)"
          @keydown.esc.stop="addingTo = undefined"
        />
        <Button v-else size="sm" variant="ghost" @click="addingTo = domain.id">
          <Icon name="plus" :size="12" />Add a team
        </Button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.teams {
  @apply grid grid-cols-2 gap-4;
}

.domain {
  @apply flex flex-col rounded-lg border border-line bg-surface-raised p-1.5;
  --ink-fill: var(--surface);
}

.head {
  @apply flex h-10 items-center gap-2 px-2.5;
}

.name {
  @apply min-w-0 flex-1 truncate ink-text-body font-medium;
}

.count {
  @apply flex-none ink-text-meta text-ink-secondary;
}

.rows {
  @apply flex flex-col;
}

.row {
  @apply flex h-10 items-center gap-2 rounded-md pr-1 pl-2.5 hover:bg-surface;
}

.hash {
  @apply w-3 flex-none ink-text-body text-ink-tertiary;
}

.team {
  @apply flex min-w-0 flex-1 items-baseline gap-2 text-left;
}

.team-name {
  @apply flex-none ink-text-body text-ink;
}

.team-note {
  @apply min-w-0 truncate ink-text-caption text-ink-secondary;
}

.leave {
  @apply opacity-0 transition-opacity duration-quick;
}

.row:hover .leave,
.row:focus-within .leave {
  @apply opacity-100;
}

.rename {
  @apply h-8 min-w-0 flex-1 rounded-md border border-line bg-surface px-2 ink-text-body text-ink outline-none;
}

.add {
  @apply flex h-10 items-center px-1;
}
</style>
