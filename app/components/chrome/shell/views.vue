<script lang="ts" setup>
import { Folder, Network, SquareKanban } from "@lucide/vue";
import type { StripeTool } from "~/components/chrome/shell/stripe.vue";

const sc = useSidecar();
const chrome = useChrome();
const ticket = $ticket();
const task = $task();
const nav = $nav();
const follow = $follow();
const project = useFrontProject();

const isFiles = computed(() => !ticket.project && !task.slug && chrome.view.current.value === "files");

const toFiles = (): void => {
  const key = sc.sessionKey.value;
  ticket.close();
  task.close();
  if (key) follow.show({ face: "files", key });
};

const boarded = computed(() => project.value ?? task.projects[0]);

const toBoard = (): void => {
  if (ticket.project) ticket.toBoard();
  else if (boarded.value) nav.go({ kind: "board", project: boarded.value.key });
};

void task.loadProjects();

const tools = computed((): StripeTool[] => [
  {
    key: "org",
    name: "Org",
    tip: "Org, the teams and who answers for them",
    icon: Network,
    isOn: !ticket.project && !isFiles.value,
    go: ticket.close,
  },
  {
    key: "board",
    name: "Board",
    tip: boarded.value ? `Board, every ticket of ${boarded.value.name}` : "Board, once there is a project",
    icon: SquareKanban,
    isOn: !!ticket.project,
    isOff: !boarded.value,
    go: toBoard,
  },
  {
    key: "files",
    name: "Files",
    tip: "Files of the folder this conversation works in",
    icon: Folder,
    isOn: isFiles.value,
    isOff: !sc.sessionKey.value,
    go: toFiles,
  },
]);
</script>

<template>
  <ChromeShellStripe label="Views" :tools="tools" />
</template>
