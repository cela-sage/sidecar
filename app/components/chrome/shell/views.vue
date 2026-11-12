<script lang="ts" setup>
import { Asterisk, Folder, Network, Play, SquareKanban, Terminal } from "@lucide/vue";
import type { StripeTool } from "~/components/chrome/shell/stripe.vue";
import type { DockTool } from "~/stores/dock";

const route = useRoute();
const sc = useSidecar();
const dock = $dock();
const key = computed(() => String(route.params.key ?? ""));
const chrome = useChrome();
const ticket = $ticket();
const task = $task();
const nav = $nav();
const follow = $follow();
const { project } = useFrontProject();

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

const isAway = computed(() => !!ticket.project || !!task.slug || !key.value);
const run = computed(() => {
  const runs = dock.tabsOf(dock.projectOf(key.value).key, "run");
  return runs.find((one) => one.status === "failed") ?? runs.find((one) => one.status === "running");
});

const isShown = (tool: DockTool): boolean => dock.isOpen && dock.tool === tool && !isAway.value;

const low = computed((): StripeTool[] => [
  {
    key: "terminal",
    name: "Terminal",
    tip: "Terminal · ⌥F12",
    icon: Terminal,
    isOn: isShown("terminal"),
    isOff: isAway.value,
    go: () => (isShown("terminal") ? dock.toggle() : dock.open("terminal")),
  },
  {
    key: "run",
    name: "Run",
    tip: run.value ? `Run, ${run.value.title} · ${run.value.status}` : "Run, what the run box started",
    icon: Play,
    isOn: isShown("run"),
    isOff: isAway.value,
    isLive: run.value?.status === "running",
    go: () => (isShown("run") ? dock.toggle() : dock.open("run", run.value)),
  },
  {
    key: "claude",
    name: "Claude",
    tip: "Claude, the conversation in front attached to a terminal",
    icon: Asterisk,
    isOn: isShown("claude"),
    isOff: isAway.value,
    go: () => (isShown("claude") ? dock.toggle() : dock.open("claude")),
  },
]);
</script>

<template>
  <ChromeShellStripe label="Views and tool windows" :low="low" :tools="tools" />
</template>
