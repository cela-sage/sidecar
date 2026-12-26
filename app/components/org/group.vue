<script lang="ts" setup>
import type { ObjectDirective } from "vue";
import type { ProjectMenuTarget } from "~/components/project/menu.vue";
import type { OrgConversation, OrgDomain, OrgProject, OrgTask } from "~/utils/org/seat";
import type { TaskMeta } from "~/utils/workstream/look";

const { group, isBare = false } = defineProps<{ group: OrgProject; isBare?: boolean }>();
const emit = defineEmits<{ menu: [event: MouseEvent, meta: TaskMeta] }>();

const sidecar = $sidecar();
const task = $task();
const desk = $desk();
const nav = $nav();
const channel = $channel();
const { menu } = $conversation();
const folds = useOrgFolds();
const { run: rename } = useAction(api.domain.rename);

const front = (row: OrgConversation): boolean => !task.slug && row.key === sidecar.sessionKey;

const holdsTask = (one: OrgTask): boolean => one.meta.slug === task.slug || one.leads.some(front);

const holdsInView = computed(
  () =>
    Org.rowsOf(group).some(front) ||
    group.domains.some((one) => one.meta.slug === task.slug) ||
    Org.tasksOf(group).some(holdsTask),
);

// A project or domain head marks what is under it only while folded, since open, each row under it shows its own.
const isOpen = computed(() => isBare || folds.isOpen(group.project.key, Org.isActNow(group.mark) || holdsInView.value));
const base = computed(() => (isBare ? 0 : 1));

const domainFold = (one: OrgDomain): string => `domain:${one.meta.slug}`;
const seatsOf = (one: OrgDomain): OrgConversation[] => one.leads.filter((row) => row.role === "DL");
const isDomainOpen = (one: OrgDomain): boolean => folds.isOpen(domainFold(one), true);
const isAt = (row: OrgConversation): boolean => nav.isAt({ kind: "conversation", key: row.key });

const openConversation = (row: OrgConversation): void => nav.go({ kind: "conversation", key: row.key });

const menuFor = (event: MouseEvent, row: OrgConversation): void =>
  menu.openFor(event, { key: row.key, title: row.title, isInTree: true });

const { flow } = $project();
const placeMenu = useTemplateRef<{ openFor: (event: MouseEvent, target: ProjectMenuTarget) => void }>("placeMenu");

const leaving = useOrgLeaving();
const vLeaves: ObjectDirective<HTMLElement, string> = {
  beforeUnmount: (el, { value }) => leaving.place(el, value),
};

// A rename that fails says so under the domain's row, until the next rename starts.
const renameFailure = ref<{ slug: string; text: string }>();

const renameDomain = async (slug: string, title: string): Promise<void> => {
  flow.renamingDomain = undefined;
  renameFailure.value = undefined;
  await rename(slug, title).catch(
    (error: unknown) => (renameFailure.value = { slug, text: failLine(error, "The domain was not renamed") }),
  );
  await task.readTasks();
};
</script>

<template>
  <div class="group" :data-bare="isBare" :data-id="group.project.key">
    <OrgHead
      v-if="!isBare"
      :is-open="isOpen"
      kind="project"
      :mark="isOpen ? undefined : group.mark"
      :name="group.project.name"
      @contextmenu.prevent="placeMenu?.openFor($event, { project: group.project })"
      @fold="folds.toggle(group.project.key, isOpen)"
      @name="folds.toggle(group.project.key, isOpen)"
    >
      <template #lead>
        <ProjectFace
          :icon="group.project.icon"
          :image="group.project.image"
          :lead="group.project.lead"
          :name="group.project.name"
          :project="group.project.key"
        />
      </template>
    </OrgHead>

    <template v-if="isOpen">
      <div
        v-for="domain in group.domains"
        :key="domain.meta.slug"
        v-leaves="domain.meta.slug"
        class="domain"
        role="none"
        :data-id="domain.meta.slug"
        data-list="domains"
      >
        <OrgDraft
          v-if="flow.renamingDomain === domain.meta.slug"
          action="Rename"
          :depth="base"
          :initial="domain.meta.title"
          label="Rename the domain"
          placeholder="Name the domain"
          tip="Renames it, and its channel keeps its name"
          @cancel="flow.renamingDomain = undefined"
          @name="(title) => renameDomain(domain.meta.slug, title)"
        />
        <OrgHead
          v-else
          data-grip="true"
          :depth="base"
          :faces="isDomainOpen(domain) ? [] : seatsOf(domain)"
          :is-front="nav.isAt({ kind: 'channel', slug: domain.meta.slug })"
          :is-open="isDomainOpen(domain)"
          kind="domain"
          :mark="isDomainOpen(domain) ? undefined : domain.mark"
          :name="domain.meta.title"
          @contextmenu.prevent="
            placeMenu?.openFor($event, {
              project: group.project,
              domain: { slug: domain.meta.slug, word: domain.word },
            })
          "
          @fold="folds.toggle(domainFold(domain), isDomainOpen(domain))"
          @name="nav.go({ kind: 'channel', slug: domain.meta.slug })"
          @pointerenter="channel.warm(domain.meta.slug)"
        />
        <OrgFailure v-if="renameFailure?.slug === domain.meta.slug" :depth="base" :text="renameFailure.text" />
        <template v-if="isDomainOpen(domain)">
          <OrgRow
            v-for="row in domain.leads"
            :key="row.key"
            :agent="row.agent"
            :conversation="row.key"
            :depth="base"
            :is-front="isAt(row)"
            :latest="row.latest"
            :mark="row.mark"
            :presence="row.presence"
            :name="row.name"
            :role="row.role"
            :tip="row.title"
            @contextmenu.prevent="menuFor($event, row)"
            @open="openConversation(row)"
          />
          <OrgStream
            v-for="one in domain.teams"
            :key="one.meta.slug"
            :depth="base"
            :one="one"
            @menu="(event, meta) => emit('menu', event, meta)"
          />
        </template>
      </div>

      <OrgRow
        v-for="row in group.conversations"
        :key="row.key"
        class="carry"
        :agent="row.agent"
        :conversation="row.key"
        :data-ghost="desk.carrying === row.key"
        :depth="base"
        draggable="true"
        :is-front="isAt(row)"
        :latest="row.latest"
        :mark="row.mark"
        :presence="row.presence"
        :name="row.name"
        :role="row.role"
        :tip="row.title"
        @contextmenu.prevent="menuFor($event, row)"
        @dragend="desk.letGo"
        @dragstart="desk.carry($event, row)"
        @open="openConversation(row)"
      />
    </template>
    <ProjectMenu ref="placeMenu" />
  </div>
</template>

<style scoped>
.group {
  @apply relative mt-1 flex flex-col;
}

.group[data-bare="true"] {
  @apply mt-0;
}

.domain {
  @apply relative flex flex-col;
}

.carry {
  @apply cursor-grab;
}

.carry[data-ghost="true"] {
  @apply border-dashed border-line-strong opacity-50;
}
</style>
