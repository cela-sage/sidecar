<script lang="ts" setup>
import { Tooltip } from "@cela/design";
import type { DockProject } from "~/stores/dock";
import type { PillFace } from "~/utils/background-shell";

interface Kept {
  where: DockProject;
  count: number;
  tip: string;
  faces: PillFace[];
}

const { project } = defineProps<{ project: string }>();

const dock = $dock();
const agents = $agentShells();

// What still runs in the projects the tool window does not show.
const kept = computed((): Kept[] => {
  const terminals = dock.tabs.filter((tab) => tab.kind === "shell" && tab.project !== project);
  const running = agents.shells.filter((one) => one.isRunning && one.project !== project);
  return [...new Set([...terminals, ...running].map((one) => one.project))].map((other) => {
    const where = dock.groupOf(other);
    const shells = running.filter((one) => one.project === other);
    const yours = terminals.filter((one) => one.project === other).length;
    return {
      where,
      count: yours + shells.length,
      tip: AgentShell.pillTipOf({ terminals: yours, shells, project: where.name }),
      faces: AgentShell.facesOf(shells),
    };
  });
});
</script>

<template>
  <Tooltip v-for="{ count, faces, tip, where } in kept" :key="where.key" :label="tip">
    <span class="kept">
      <ProjectFace
        v-if="where.project && where.tint"
        :icon="where.project.icon"
        :image="where.project.image"
        :name="where.project.name"
        :project="where.project.key"
        :tint="where.tint"
      />
      {{ where.name }} · {{ plural(count, "shell") }} still running
      <span v-if="faces.length" class="faces">
        <OrgAgentIcon
          v-for="one in faces"
          :key="one.key"
          :face="one.face"
          :name="one.face.name"
          :role="one.role"
          :size="14"
        />
      </span>
    </span>
  </Tooltip>
</template>

<style scoped>
.kept {
  @apply inline-flex h-6 flex-none items-center gap-1.5 rounded-full bg-surface-raised px-2.25 ink-text-meta tracking-wider text-ink-secondary;
}

.faces {
  @apply inline-flex items-center gap-0.5 pl-1;
}
</style>
