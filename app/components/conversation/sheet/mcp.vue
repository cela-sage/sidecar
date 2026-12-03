<script lang="ts" setup>
import { useIntervalFn } from "@vueuse/core";
import type { McpAct, McpDone, McpList, McpServer } from "~~/shared/types/mcp";

const { conversation } = defineProps<{ conversation: string }>();
const emit = defineEmits<{ close: [] }>();

const LOGIN_POLL_MS = 2000;
const SETTLE_MS = 3000;
const SETTLE_TRIES = 3;

interface Change {
  server: string;
  change: McpAct;
}

const chrome = useChrome();
const dock = $dock();
const presence = $presence();

const list = ref<McpList>();
const working = ref<string>();
const refused = ref<Partial<Record<string, string>>>({});
const waiting = ref<Partial<Record<string, string>>>({});
const loggedIn = ref<string>();

const url = computed(() => `/api/sessions/${encodeURIComponent(conversation)}/mcp`);
const servers = computed(() => (list.value?.state === "read" ? list.value.servers : []));
const isWaiting = computed(() => Object.keys(waiting.value).length > 0);

const load = async (): Promise<void> => {
  list.value = await $fetch<McpList>(url.value).catch((): McpList => ({ state: "older" }));
};

const settleLogins = (): void => {
  for (const { name, state } of servers.value) {
    if (!waiting.value[name] || state === "auth") continue;
    const { [name]: _done, ...rest } = waiting.value;
    waiting.value = rest;
    loggedIn.value = name;
  }
};

const { pause, resume } = useIntervalFn(
  async () => {
    await load();
    settleLogins();
  },
  LOGIN_POLL_MS,
  { immediate: false },
);

watch(isWaiting, (now) => (now ? resume() : pause()));

// A session connects its servers for a few seconds after it starts, so a server missing from its tools may only be late.
onMounted(async () => {
  await load();
  for (let tries = 0; tries < SETTLE_TRIES && servers.value.some(({ state }) => state === "notin"); tries += 1) {
    await new Promise((done) => setTimeout(done, SETTLE_MS));
    await load();
  }
});

watch(
  () => presence.isOffline,
  () => void load(),
);

const act = async ({ server, change }: Change): Promise<McpDone> => {
  working.value = server;
  const { [server]: _gone, ...rest } = refused.value;
  refused.value = rest;
  const done = await $fetch<McpDone>(url.value, { body: { act: change, server }, method: "POST" }).catch(
    (error: unknown): McpDone => ({ deny: failReason(error) ?? "This conversation did not answer" }),
  );
  working.value = undefined;
  return done;
};

const reconnect = async ({ name }: McpServer): Promise<void> => {
  const { deny } = await act({ server: name, change: "reconnect" });
  await load();
  const now = servers.value.find((one) => one.name === name);
  if (!deny && now?.state !== "failed") return;
  const said = deny ?? `Failed to reconnect to ${name}`;
  refused.value = { ...refused.value, [name]: now?.reason ? `${said}. ${now.reason}` : said };
};

const logIn = async ({ name }: McpServer): Promise<void> => {
  const { url: page, deny } = await act({ server: name, change: "login" });
  if (!page) {
    refused.value = { ...refused.value, [name]: deny ?? "It gave no page to log in on" };
    return;
  }
  waiting.value = { ...waiting.value, [name]: page };
  window.open(page, "_blank", "noopener");
};

const openLogin = ({ name }: McpServer): void => {
  const page = waiting.value[name];
  if (page) window.open(page, "_blank", "noopener");
};

const flip = async ({ name, state }: McpServer): Promise<void> => {
  const { deny } = await act({ server: name, change: state === "off" ? "enable" : "disable" });
  if (deny) chrome.toast(deny, "destructive");
  await load();
};

const openTerminal = (): void => {
  emit("close");
  dock.attach(conversation, "/mcp").catch(() => chrome.toast("/mcp did not open in the terminal", "destructive"));
};

const lookOf = ({ state }: McpServer): "failed" | "warned" | "asleep" | "good" => {
  if (state === "failed") return "failed";
  if (state === "auth") return "warned";
  return state === "on" ? "good" : "asleep";
};

const WORD: Record<McpServer["state"], string> = {
  failed: "Failed to connect",
  auth: "Needs authentication",
  on: "Connected",
  notin: "Not in this session",
  off: "Off in this project",
};

const statusOf = (server: McpServer): string => {
  if (working.value === server.name && server.state === "failed") return "Reconnecting";
  return waiting.value[server.name] ? "Waiting for the browser" : WORD[server.state];
};

const isBusy = ({ name }: McpServer): boolean => working.value === name || !!waiting.value[name];

const toneOf = ({ name }: McpServer): "soft" | undefined =>
  waiting.value[name] || loggedIn.value === name ? "soft" : undefined;
</script>

<template>
  <ConversationSheetFrame meta="this project and yours" title="MCP servers" @close="emit('close')">
    <template #head>
      <span class="line">
        A problem comes first. Enable and Disable last for this project, and a server from claude.ai comes with your
        account.
      </span>
    </template>

    <ConversationOffline
      v-if="list?.state === 'offline'"
      class="fill"
      is-stacked
      reason="Offline, so it can't read its servers"
    />
    <ConversationSheetNote v-else-if="list?.state === 'older'">
      <span>This conversation started before this screen, so its servers open in the terminal.</span>
      <UiButton size="xs" variant="primary" @click="openTerminal">Open /mcp</UiButton>
    </ConversationSheetNote>
    <ConversationSheetNote v-else-if="!list">Reading your servers</ConversationSheetNote>
    <ConversationSheetNote v-else-if="!servers.length">
      No MCP servers yet. Add one with claude mcp add in a terminal.
    </ConversationSheetNote>
    <ConversationSheetBody v-else>
      <ConversationSheetRow
        v-for="server in servers"
        :key="server.name"
        is-sub-mono
        :is-working="isBusy(server) && server.state !== 'on'"
        :look="lookOf(server)"
        :name="server.name"
        :status="statusOf(server)"
        :sub="server.target"
        :tone="toneOf(server)"
      >
        <template #end>
          <UiButton
            v-if="waiting[server.name]"
            data-tip="The same page in your browser"
            size="xs"
            variant="outline"
            @click="openLogin(server)"
          >
            Open again
          </UiButton>
          <UiButton
            v-else-if="server.state === 'failed' && working !== server.name"
            :data-tip="`/mcp reconnect ${server.name}`"
            size="xs"
            variant="outline"
            @click="reconnect(server)"
          >
            Reconnect
          </UiButton>
          <UiButton
            v-else-if="server.state === 'auth' && working !== server.name"
            data-tip="Opens your browser"
            size="xs"
            variant="outline"
            @click="logIn(server)"
          >
            Log in
          </UiButton>
          <ConversationSheetSwitch
            v-if="server.state !== 'notin'"
            :is-on="server.state !== 'off'"
            :label="server.name"
            :tip="`/mcp ${server.state === 'off' ? 'enable' : 'disable'} ${server.name}`"
            @flip="flip(server)"
          />
        </template>
        <span v-if="refused[server.name]" class="said" data-look="failed" role="status">{{
          refused[server.name]
        }}</span>
        <span v-else-if="waiting[server.name]" class="said" role="status">
          Finish in your browser, and its tools reach this session with no restart.
        </span>
        <span v-else-if="loggedIn === server.name" class="said" role="status">
          Logged in, and its tools are in this session now.
        </span>
        <span v-else-if="server.state === 'notin'" class="said" role="status">
          It was added after this session started, so it works in a new session.
        </span>
      </ConversationSheetRow>
    </ConversationSheetBody>
  </ConversationSheetFrame>
</template>

<style scoped>
.line {
  @apply ink-text-caption text-pretty text-ink-secondary;
}

.fill {
  @apply flex-1;
}

.said {
  @apply px-2 pb-2 ink-text-caption text-pretty text-ink-secondary;
}

.said[data-look="failed"] {
  @apply text-danger;
}
</style>
