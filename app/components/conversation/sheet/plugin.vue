<script lang="ts" setup>
import type {
  InstalledPlugin,
  PluginAct,
  PluginDone,
  PluginList,
  PluginOffer,
  PluginScope,
} from "~~/shared/types/plugins";
import { OwnerAsks } from "~~/shared/utils/owner-asks";
import type { PluginTold } from "./plugin-row.vue";
import type { SheetTab } from "./tabs.vue";

type Tab = "installed" | "discover";

interface Change {
  id: string;
  change: PluginAct;
  scope?: PluginScope;
}

const { conversation } = defineProps<{ conversation: string }>();
const emit = defineEmits<{ close: [] }>();

const LOADS = "It loads in new sessions, and Reload brings it into this one.";
const STOPS = "Its skills and hooks stop in new sessions, and a reload stops them in this one.";
const REFUSED: Partial<Record<PluginAct, string>> = { install: "It isn't installed", enable: "It stays off" };

const chrome = useChrome();

const list = ref<PluginList>();
const failed = ref<string>();
const tab = ref<Tab>("installed");
const query = ref("");
const told = ref<Partial<Record<string, PluginTold>>>({});
const fresh = ref<string>();
const working = ref<string>();
const workingWord = ref("Working");
const refused = ref<Partial<Record<string, string>>>({});

const url = computed(() => `/api/sessions/${encodeURIComponent(conversation)}/plugins`);
const needle = computed(() => query.value.trim().toLowerCase());
const installed = computed(() => list.value?.installed ?? []);
const available = computed(() => list.value?.available ?? []);
const installedShown = computed(() =>
  installed.value.filter((one) => `${one.name} ${one.from}`.toLowerCase().includes(needle.value)),
);
const offers = computed(() =>
  available.value.filter((one) => `${one.name} ${one.description}`.toLowerCase().includes(needle.value)),
);
const tabs = computed((): SheetTab<Tab>[] => [
  { id: "installed", label: "Installed", count: installed.value.length },
  { id: "discover", label: "Discover", count: available.value.length },
]);

const load = async (): Promise<void> => {
  failed.value = undefined;
  list.value = await $fetch<PluginList>(url.value).catch((error: unknown) => {
    failed.value = failReason(error) ?? "Claude Code did not list your plugins";
    return undefined;
  });
};

onMounted(load);

const act = async ({ id, change, scope }: Change): Promise<PluginDone | undefined> => {
  working.value = id;
  workingWord.value = OwnerAsks.plugin({ act: change, id, scope }) ? "Waiting for your fingerprint" : "Working";
  refused.value = { ...refused.value, [id]: undefined };
  const done = await $fetch<PluginDone>(url.value, { body: { act: change, id, scope }, method: "POST" }).catch(
    (error: unknown) => {
      const why = failReason(error);
      const said = why ? OwnerAsks.saying(REFUSED[change] ?? "", why) : undefined;
      refused.value = {
        ...refused.value,
        [id]:
          said && REFUSED[change]
            ? said
            : withNextStep(why ?? `The plugin did not ${change}`, "Try again, or run /plugin in the terminal."),
      };
      return undefined;
    },
  );
  working.value = undefined;
  return done;
};

const tell = (id: string, said: PluginTold): void => {
  told.value = { ...told.value, [id]: said };
};

const flip = async (plugin: InstalledPlugin): Promise<void> => {
  const isTurningOn = !plugin.isEnabled;
  if (!(await act({ id: plugin.id, change: isTurningOn ? "enable" : "disable", scope: plugin.scope }))) return;
  plugin.isEnabled = isTurningOn;
  tell(plugin.id, { note: isTurningOn ? LOADS : STOPS });
};

const update = async (plugin: InstalledPlugin): Promise<void> => {
  const done = await act({ id: plugin.id, change: "update", scope: plugin.scope });
  if (!done) return;
  if (!done.version) return tell(plugin.id, { note: "It is on its latest version." });
  plugin.version = done.version;
  tell(plugin.id, { note: `Updated from ${done.oldVersion}. ${LOADS}` });
  fresh.value = plugin.id;
};

const uninstall = async ({ id, scope }: InstalledPlugin): Promise<void> => {
  if (await act({ id, change: "uninstall", scope })) {
    tell(id, { note: "It is uninstalled, and a reload stops it in this conversation.", isGone: true });
  }
};

const install = async ({ id }: PluginOffer, scope: PluginScope): Promise<void> => {
  if (!(await act({ id, change: "install", scope }))) return;
  await load();
  tell(id, { note: LOADS });
  fresh.value = id;
  tab.value = "installed";
  query.value = "";
  const added = installed.value.find((one) => one.id === id);
  if (list.value && added) list.value.installed = [added, ...installed.value.filter((one) => one.id !== id)];
};

const reload = async (id: string): Promise<void> => {
  refused.value = { ...refused.value, [id]: undefined };
  const sent = await $fetch(`/api/sessions/${encodeURIComponent(conversation)}/command`, {
    body: { name: "reload-plugins", args: "" },
    method: "POST",
  }).catch(() => undefined);
  if (sent) chrome.toast("Reloaded the plugins in this conversation", "success");
  else
    refused.value = {
      ...refused.value,
      [id]: "The reload did not reach this conversation. Resume it and press Reload again.",
    };
};
</script>

<template>
  <ConversationSheetFrame meta="for you" title="Plugins" @close="emit('close')">
    <template #head>
      <ConversationSheetSearch v-model="query" placeholder="Search plugins" />
      <ConversationSheetTabs v-model="tab" label="Which ones" :tabs="tabs" />
    </template>

    <ConversationSheetNote v-if="failed">{{ failed }}</ConversationSheetNote>
    <ConversationSheetNote v-else-if="!list">Reading your plugins</ConversationSheetNote>
    <template v-else-if="tab === 'installed'">
      <ConversationSheetNote v-if="!installedShown.length">No plugin matches {{ query.trim() }}</ConversationSheetNote>
      <ConversationSheetBody v-else>
        <ConversationSheetPluginRow
          v-for="plugin in installedShown"
          :key="plugin.id"
          :conversation="conversation"
          :is-fresh="fresh === plugin.id"
          :refused="refused[plugin.id]"
          :working="working === plugin.id ? workingWord : undefined"
          :plugin="plugin"
          :told="told[plugin.id]"
          @flip="flip(plugin)"
          @reload="reload(plugin.id)"
          @uninstall="uninstall(plugin)"
          @update="update(plugin)"
        />
      </ConversationSheetBody>
    </template>
    <template v-else>
      <ConversationSheetNote v-if="!offers.length">No plugin matches {{ query.trim() }}</ConversationSheetNote>
      <ConversationSheetBody v-else>
        <ConversationSheetPluginOffers
          :offers="offers"
          :refused="refused"
          :working="working"
          :working-word="workingWord"
          @install="install"
        />
      </ConversationSheetBody>
    </template>
  </ConversationSheetFrame>
</template>
