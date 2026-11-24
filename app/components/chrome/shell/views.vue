<script lang="ts" setup>
import { Asterisk, Folder, Network, Play, SquareKanban, Terminal } from "@lucide/vue";
import type { StripeTool } from "~/components/chrome/shell/stripe.vue";
import type { DockTool } from "~/stores/dock";

const sc = useSidecar();
const dock = $dock();
const chrome = useChrome();
const ticket = $ticket();
const task = $task();
const nav = $nav();
const follow = $follow();
const bar = $frontProject();

const isFiles = computed(() => !ticket.project && !task.slug && chrome.view.current.value === "files");

const toFiles = (): void => {
  if (isFiles.value) {
    chrome.view.close();
    return;
  }
  const key = sc.sessionKey.value;
  ticket.close();
  task.close();
  if (key) follow.show({ face: "files", key });
};

const boarded = computed(() => bar.project ?? task.projects[0]);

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
    isOn: !ticket.project,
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
    tip: isFiles.value ? "Close Files" : "Files of the folder this conversation works in",
    icon: Folder,
    isOn: isFiles.value,
    isOff: !sc.sessionKey.value,
    go: toFiles,
  },
]);

const run = computed(() => {
  const runs = dock.tabsOf(dock.home.key, "run");
  return runs.find((one) => one.status === "failed") ?? runs.find((one) => one.status === "running");
});

const isShown = (tool: DockTool): boolean => dock.isOpen && dock.tool === tool && (tool !== "claude" || dock.isFacing);

const low = computed((): StripeTool[] => [
  {
    key: "terminal",
    name: "Terminal",
    tip: `Terminal of ${dock.home.name} · ⌥F12`,
    icon: Terminal,
    isOn: isShown("terminal"),
    isOff: !dock.isReady,
    go: () => (isShown("terminal") ? dock.toggle() : dock.open("terminal")),
  },
  {
    key: "run",
    name: "Run",
    tip: run.value ? `Run, ${run.value.title} · ${run.value.status}` : "Run, what the run box started",
    icon: Play,
    isOn: isShown("run"),
    isOff: !dock.isReady,
    isLive: run.value?.status === "running",
    go: () => (isShown("run") ? dock.toggle() : dock.open("run", run.value)),
  },
  {
    key: "claude",
    name: "Claude",
    tip: "Claude, the conversation in front attached to a terminal",
    icon: Asterisk,
    isOn: isShown("claude"),
    isOff: !dock.isFacing,
    go: () => (isShown("claude") ? dock.toggle() : dock.open("claude")),
  },
]);
</script>

<template>
  <ChromeShellStripe label="Views and tool windows" :low="low" :tools="tools" />
</template>
