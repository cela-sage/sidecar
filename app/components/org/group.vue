<script lang="ts" setup>
import type { ProjectMenuTarget } from "~/components/project/menu.vue";
import type { NoticeAim } from "~/stores/notice/bell";
import type { OrgMoving } from "~/stores/org";
import type { OrgConversation, OrgDomain, OrgProject, OrgTask } from "~/utils/org/seat";
import type { TaskMeta } from "~/utils/workstream/look";

const { group, isBare = false } = defineProps<{ group: OrgProject; isBare?: boolean }>();
const emit = defineEmits<{ menu: [event: MouseEvent, meta: TaskMeta] }>();

const sc = useSidecar();
const task = $task();
const desk = $desk();
const nav = $nav();
const conversationMenu = $conversationMenu();
const folds = useOrgFolds();
const tree = useOrgTree();
const order = $orgOrder();

const projects = computed(() => tree.value.projects.map((one) => one.project.key));
const asProject = computed((): OrgMoving => ({ kind: "project", key: group.project.key }));
const isMoving = (key: string): boolean => order.moving?.key === key;

const front = (row: OrgConversation): boolean => !task.slug && row.key === sc.sessionKey.value;

const holdsTask = (one: OrgTask): boolean => one.meta.slug === task.slug || one.leads.some(front);

const holdsInView = computed(
  () =>
    Org.rowsOf(group).some(front) ||
    group.domains.some((one) => one.meta.slug === task.slug) ||
    Org.tasksOf(group).some(holdsTask),
);

// A project or domain head marks what is under it only while folded, since open, each row under it shows its own.
const isOpen = computed(
  () => isBare || folds.isOpen(group.project.key, Org.isActNow(group.mark) || holdsInView.value),
);
const base = computed(() => (isBare ? 0 : 1));

const domainFold = (one: OrgDomain): string => `domain:${one.meta.slug}`;
const seatsOf = (one: OrgDomain): OrgConversation[] => one.leads.filter((row) => row.role === "DL");
const isDomainFront = (one: OrgDomain): boolean => one.meta.slug === task.slug;
const isDomainOpen = (one: OrgDomain): boolean =>
  folds.isOpen(
    domainFold(one),
    Org.isActNow(one.mark) || isDomainFront(one) || one.leads.some(front) || one.teams.some(holdsTask),
  );

const openConversation = (row: OrgConversation): void => nav.go({ kind: "conversation", key: row.key });

const aimOf = ({
  slugs,
  tasks,
  leads,
}: {
  slugs: string[];
  tasks: OrgTask[];
  leads: OrgConversation[];
}): NoticeAim => ({
  slugs: [...slugs, ...tasks.map((one) => one.meta.slug)],
  keys: [...leads, ...tasks.flatMap((one) => one.leads)].map((row) => row.key),
});

const projectAim = computed(() =>
  aimOf({
    slugs: group.domains.map((one) => one.meta.slug),
    tasks: Org.tasksOf(group),
    leads: [...group.domains.flatMap((one) => one.leads), ...group.conversations],
  }),
);

const menuFor = (event: MouseEvent, row: OrgConversation): void =>
  conversationMenu.openFor(event, { key: row.key, title: row.title, open: () => openConversation(row), isInTree: true });

const flow = $projectFlow();
const placeMenu = useTemplateRef<{ openFor: (event: MouseEvent, target: ProjectMenuTarget) => void }>("placeMenu");

// A rename that fails says so under the domain's row, until the next rename starts.
const renameFailure = ref<{ slug: string; text: string }>();

const renameDomain = async (slug: string, title: string): Promise<void> => {
  flow.renamingDomain = undefined;
  renameFailure.value = undefined;
  await $fetch(`/api/domains/${encodeURIComponent(slug)}/title`, { body: { title }, method: "PUT" }).catch(
    (error: unknown) => (renameFailure.value = { slug, text: failLine(error, "The domain was not renamed") }),
  );
  await task.readTasks();
};

const over = (event: DragEvent): void => {
  if (order.moving) order.aimAt(event, { target: asProject.value, shown: projects.value });
};

const drop = (event: DragEvent): void => {
  if (order.moving) order.land(event);
};

</script>

<template>
  <div
    class="group"
    :data-bare="isBare"
    :data-drop="order.sideOf(group.project.key)"
    :data-ghost="isMoving(group.project.key)"
    @dragleave="order.leave"
    @dragover="over"
    @drop="drop"
  >
    <OrgHead
      v-if="!isBare"
      class="project"
      draggable="true"
      :aim="projectAim"
      :is-open="isOpen"
      kind="project"
      :mark="isOpen ? undefined : group.mark"
      :name="group.project.name"
      @contextmenu.prevent="placeMenu?.openFor($event, { project: group.project })"
      @dragend="order.letGo"
      @dragstart="order.lift($event, asProject)"
      @fold="folds.toggle(group.project.key, isOpen)"
      @name="folds.toggle(group.project.key, isOpen)"
    >
      <template #lead><ProjectFace :icon="group.project.icon" :image="group.project.image" :name="group.project.name" :project="group.project.key" :tint="group.tint" /></template>
    </OrgHead>

    <template v-if="isOpen">
      <template v-for="domain in group.domains" :key="domain.meta.slug">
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
          class="domain"
          :aim="aimOf({ slugs: [domain.meta.slug], tasks: domain.teams, leads: domain.leads })"
          :depth="base"
          :faces="isDomainOpen(domain) ? [] : seatsOf(domain)"
          :is-front="isDomainFront(domain)"
          :is-open="isDomainOpen(domain)"
          kind="domain"
          :mark="isDomainOpen(domain) ? undefined : domain.mark"
          :name="domain.meta.title"
          @contextmenu.prevent="
            placeMenu?.openFor($event, { project: group.project, domain: { slug: domain.meta.slug, word: domain.word } })
          "
          @fold="folds.toggle(domainFold(domain), isDomainOpen(domain))"
          @name="task.show({ slug: domain.meta.slug })"
        >
          <template #lead>
            <ProjectFaceIcon
              :id="domain.meta.slug"
              class="domain-icon"
              :emoji="domain.meta.task.emoji"
              :icon="domain.meta.task.icon"
              :name="domain.meta.title"
              :size="14"
            />
          </template>
        </OrgHead>
        <OrgFailure v-if="renameFailure?.slug === domain.meta.slug" :depth="base" :text="renameFailure.text" />
        <template v-if="isDomainOpen(domain)">
          <OrgRow
            v-for="row in domain.leads"
            :key="row.key"
            :agent="row.agent"
            :conversation="row.key"
            :depth="base + 1"
            :is-front="front(row)"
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
            :depth="base + 1"
            :list="domain.meta.slug"
            :one="one"
            :shown="domain.teams.map((team) => team.meta.slug)"
            @menu="(event, meta) => emit('menu', event, meta)"
          />
        </template>
      </template>

      <OrgRow
        v-for="row in group.conversations"
        :key="row.key"
        class="carry"
        :agent="row.agent"
        :conversation="row.key"
        :data-ghost="desk.carrying === row.key"
        :depth="base"
        draggable="true"
        :is-front="front(row)"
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
  @apply relative mt-1 flex flex-col rounded-lg outline-2 outline-offset-1 outline-transparent transition-colors duration-quick ease-out;
}

.group[data-bare="true"] {
  @apply mt-0;
}

.domain[data-depth="0"] {
  @apply mt-1;
}

.group[data-ghost="true"] {
  @apply opacity-50;
}

.group[data-drop="before"]::before,
.group[data-drop="after"]::after {
  content: "";
  @apply pointer-events-none absolute right-1 left-1 h-0.5 rounded-full bg-invert;
}

.group[data-drop="before"]::before {
  @apply -top-1;
}

.group[data-drop="after"]::after {
  @apply -bottom-1;
}

.project {
  @apply cursor-grab;
}

.carry {
  @apply cursor-grab;
}

.carry[data-ghost="true"] {
  @apply border-dashed border-line-strong opacity-50;
}

.domain-icon {
  @apply text-ink-secondary;
}
</style>
