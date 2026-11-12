<script lang="ts" setup>
import { TicketBoard } from "~/utils/ticket/board";
import { SquareKanban } from "@lucide/vue";
import type { ProjectMenuTarget } from "~/components/project/menu.vue";
import type { NoticeAim } from "~/stores/notices";
import type { OrgMoving } from "~/stores/org-order";
import type { OrgConversation, OrgDomain, OrgProject, OrgTask } from "~/utils/org";
import type { TaskMeta } from "~/utils/tasks";

const { group } = defineProps<{ group: OrgProject }>();
const emit = defineEmits<{ menu: [event: MouseEvent, meta: TaskMeta] }>();

const sc = useSidecar();
const task = $task();
const ticket = $ticket();
const desk = $desk();
const nav = $nav();
const conversationMenu = $conversationMenu();
const chrome = useChrome();
const folds = useOrgFolds();
const tree = useOrgTree();
const order = $orgOrder();
const hot = ref(false);

const waitsOnYou = computed(
  () => TicketBoard.ticketsOf(sc.catalogue.value, group.project.key).filter(TicketBoard.waitsOnYou).length,
);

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

const isOpen = computed(() => folds.isOpen(group.project.key, Org.isForYou(group.mark) || holdsInView.value));

const domainFold = (one: OrgDomain): string => `domain:${one.meta.slug}`;
const isDomainFront = (one: OrgDomain): boolean => one.meta.slug === task.slug;
const isDomainOpen = (one: OrgDomain): boolean =>
  folds.isOpen(
    domainFold(one),
    Org.isForYou(one.mark) || isDomainFront(one) || one.leads.some(front) || one.teams.some(holdsTask),
  );

const noDomainOpens = computed(
  () => group.noDomain.some((one) => Org.isForYou(one.mark) || holdsTask(one)) || group.adrift.some(front),
);

const faces = computed(() => (group.domains.length ? [] : group.leads));

const openConversation = (row: OrgConversation): void => nav.go({ kind: "conversation", key: row.key });

const nameClick = (): void => {
  if (group.alone) openConversation(group.alone);
  else folds.toggle(group.project.key, isOpen.value);
};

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
    leads: [...group.leads, ...group.strays, ...group.conversations],
  }),
);

const nameTip = computed(() =>
  group.alone ? `Opens ${group.alone.agent?.name ?? group.alone.name}'s conversation` : group.project.name,
);

const menuFor = (event: MouseEvent, row: OrgConversation): void =>
  conversationMenu.openFor(event, { key: row.key, title: row.title, open: () => openConversation(row) });

const flow = $projectFlow();
const placeMenu = useTemplateRef<{ openFor: (event: MouseEvent, target: ProjectMenuTarget) => void }>("placeMenu");

const renameDomain = async (slug: string, title: string): Promise<void> => {
  flow.renamingDomain = undefined;
  await $fetch("/api/cli/domain/rename", { body: { session: "", given: slug, title }, method: "POST" }).catch(
    (error: unknown) => chrome.toast(failReason(error) ?? "The domain was not renamed", "destructive"),
  );
  await task.readTasks();
};

const dragged = computed(() => tree.value.inbox.find((one) => one.slug === desk.dragging));

const carried = useCarriedRow();

const isHome = (row: OrgConversation): boolean => group.conversations.some((one) => one.key === row.key);

const over = (event: DragEvent): void => {
  if (order.moving) return order.aimAt(event, { target: asProject.value, shown: projects.value });
  const row = carried.value;
  if (row && !isOpen.value) folds.toggle(group.project.key, false);
  if (row ? isHome(row) : !dragged.value || !group.project.folder) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
  hot.value = true;
};

const leave = (event: DragEvent): void => {
  hot.value = false;
  order.leave(event);
};

const drop = (event: DragEvent): void => {
  hot.value = false;
  if (order.moving) return order.land(event);
  const row = carried.value;
  if (row) {
    desk.letGo();
    if (isHome(row)) return;
    event.preventDefault();
    return void desk.bring(row, group.project);
  }
  const meta = dragged.value;
  if (!meta) return;
  event.preventDefault();
  desk.dragging = undefined;
  void desk.place(meta, group.project);
};

</script>

<template>
  <div
    class="group"
    :data-drop="order.sideOf(group.project.key)"
    :data-ghost="isMoving(group.project.key)"
    :data-hot="hot"
    @dragleave="leave"
    @dragover="over"
    @drop="drop"
  >
    <OrgHead
      class="project"
      draggable="true"
      :aim="projectAim"
      :faces="faces"
      :has-chevron="!group.alone"
      :is-open="isOpen"
      is-project
      :mark="group.mark"
      :name="group.project.name"
      :tip="nameTip"
      @contextmenu.prevent="placeMenu?.openFor($event, { project: group.project })"
      @dragend="order.letGo"
      @dragstart="order.lift($event, asProject)"
      @fold="folds.toggle(group.project.key, isOpen)"
      @name="nameClick"
    >
      <template #lead><OrgAvatar :project="group.project" :tint="group.tint" /></template>
      <span v-if="hot" class="drop mono-meta">{{ carried ? `as [${group.project.token}]` : "to its Domain Lead" }}</span>
    </OrgHead>

    <template v-if="isOpen && !group.alone">
      <button
        class="board plain-button focusable"
        type="button"
        :data-front="ticket.project === group.project.key"
        data-tip="Every ticket of the project, in six columns"
        @click="nav.go({ kind: 'board', project: group.project.key })"
      >
        <UiIcon :icon="SquareKanban" size="xs" />Board
        <span v-if="waitsOnYou" class="waits mono-meta">{{ waitsOnYou }}</span>
      </button>
      <template v-for="domain in group.domains" :key="domain.meta.slug">
        <OrgDraft
          v-if="flow.renamingDomain === domain.meta.slug"
          action="Rename"
          :depth="1"
          :initial="domain.meta.title"
          label="Rename the domain"
          placeholder="Name the domain"
          tip="Renames it, and its channel keeps its name"
          @cancel="flow.renamingDomain = undefined"
          @name="(title) => renameDomain(domain.meta.slug, title)"
        />
        <OrgHead
          v-else
          :aim="aimOf({ slugs: [domain.meta.slug], tasks: domain.teams, leads: domain.leads })"
          :depth="1"
          :faces="isDomainOpen(domain) ? [] : domain.leads"
          :is-front="isDomainFront(domain)"
          :is-open="isDomainOpen(domain)"
          :mark="domain.mark"
          :name="domain.meta.title"
          :tip="`Opens #${domain.meta.slug}${domain.meta.description ? ` · ${domain.meta.description}` : ''}`"
          @contextmenu.prevent="
            placeMenu?.openFor($event, { project: group.project, domain: { slug: domain.meta.slug, word: domain.word } })
          "
          @fold="folds.toggle(domainFold(domain), isDomainOpen(domain))"
          @name="task.show({ slug: domain.meta.slug })"
        >
          <template #lead><OrgDomainEmoji :meta="domain.meta" /></template>
        </OrgHead>
        <template v-if="isDomainOpen(domain)">
          <OrgRow
            v-for="row in domain.leads"
            :key="row.key"
            :agent="row.agent"
            :conversation="row.key"
            :depth="2"
            :is-front="front(row)"
            :mark="row.mark"
            :name="row.name"
            :role="row.role"
            :tip="row.title"
            @contextmenu.prevent="menuFor($event, row)"
            @open="openConversation(row)"
          />
          <OrgStream
            v-for="one in domain.teams"
            :key="one.meta.slug"
            :depth="2"
            :list="domain.meta.slug"
            :one="one"
            :shown="domain.teams.map((team) => team.meta.slug)"
            @menu="(event, meta) => emit('menu', event, meta)"
          />
        </template>
      </template>

      <OrgStream
        v-for="one in group.tasks"
        :key="one.meta.slug"
        :depth="1"
        :list="group.project.key"
        :one="one"
        :shown="group.tasks.map((team) => team.meta.slug)"
        @menu="(event, meta) => emit('menu', event, meta)"
      />

      <OrgRow
        v-for="row in group.strays"
        :key="row.key"
        :agent="row.agent"
        :conversation="row.key"
        :depth="1"
        :is-front="front(row)"
        :mark="row.mark"
        :name="row.name"
        :role="row.role"
        :tip="row.title"
        @contextmenu.prevent="menuFor($event, row)"
        @open="openConversation(row)"
      />

      <OrgRow
        v-for="row in group.conversations"
        :key="row.key"
        class="carry"
        :agent="row.agent"
        :conversation="row.key"
        :data-ghost="desk.carrying === row.key"
        :depth="1"
        draggable="true"
        :is-front="front(row)"
        :mark="row.mark"
        :name="row.name"
        :role="row.role"
        :tip="row.title"
        @contextmenu.prevent="menuFor($event, row)"
        @dragend="desk.letGo"
        @dragstart="desk.carry($event, row)"
        @open="openConversation(row)"
      />

      <template v-if="group.noDomain.length || group.adrift.length">
        <OrgFold
          :depth="1"
          :fold="`nodomain:${group.project.key}`"
          :label="`${group.noDomain.length + group.adrift.length} no domain`"
          :opens="noDomainOpens"
        />
        <template v-if="folds.isOpen(`nodomain:${group.project.key}`, noDomainOpens)">
          <OrgRow
            v-for="row in group.adrift"
            :key="row.key"
            :agent="row.agent"
            :conversation="row.key"
            :depth="2"
            :is-front="front(row)"
            :mark="row.mark"
            :name="row.name"
            :role="row.role"
            :tip="row.title"
            @contextmenu.prevent="menuFor($event, row)"
            @open="openConversation(row)"
          />
          <OrgTaskRow
            v-for="one in group.noDomain"
            :key="one.meta.slug"
            :depth="2"
            :one="one"
            @menu="(event) => emit('menu', event, one.meta)"
            @open="openConversation"
          />
        </template>
      </template>

      <template v-if="group.archived.length">
        <OrgFold :depth="1" :fold="`archived:${group.project.key}`" :label="`${group.archived.length} archived`" />
        <template v-if="folds.isOpen(`archived:${group.project.key}`)">
          <OrgTaskRow
            v-for="one in group.archived"
            :key="one.meta.slug"
            :depth="2"
            :one="one"
            @menu="(event) => emit('menu', event, one.meta)"
            @open="openConversation"
          />
        </template>
      </template>
    </template>
    <ProjectMenu ref="placeMenu" />
  </div>
</template>

<style scoped>
.group {
  @apply relative mt-1.5 flex flex-col gap-px rounded-lg outline-2 outline-offset-1 outline-transparent transition-colors duration-(--duration-fast) ease-out;
}

.group[data-hot="true"] {
  @apply bg-primary-soft outline-primary outline-dashed;
}

.group[data-ghost="true"] {
  @apply opacity-50;
}

.group[data-drop="before"]::before,
.group[data-drop="after"]::after {
  content: "";
  @apply pointer-events-none absolute right-1 left-1 h-0.5 rounded-full bg-primary;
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

.board {
  @apply flex h-7.5 items-center gap-1.5 rounded-lg border-0 bg-transparent pr-2 pl-6 text-left typo-body text-muted hover:bg-sunken hover:text-fg;
}

.board[data-front="true"] {
  @apply bg-sunken text-fg;
}

.waits {
  @apply ml-auto text-error;
}

.drop {
  @apply flex-none text-primary-deep normal-case;
}

.carry {
  @apply cursor-grab;
}

.carry[data-ghost="true"] {
  @apply border-dashed border-border-strong opacity-50;
}
</style>
