import { StorageSerializers, useLocalStorage, type RemovableRef } from "@vueuse/core";
import type { Place } from "~~/shared/types/place";
import type { ChatDetail, ThemePick } from "~~/shared/types/settings";
import type { Tester } from "~~/shared/types/workstream/state";
import type { FirstStatus } from "~/types/project-lead";
import type { OrgOrder } from "~/utils/org/seat";
import type { ProjectDraft, SetUpTalk } from "~/utils/project";
import type { DockTool } from "./dock";
import type { Face } from "./face";

type By<T> = Record<string, T>;

const kept = <T>(key: string, initial: T): RemovableRef<T> =>
  useLocalStorage<T>(key, structuredClone(initial), { mergeDefaults: true });

/** Everything this window still knows after a reload, by what it is about. Review starts on the diff, because its hunks are what get approved there. */
export const $saved = defineStore(() => {
  const artifact = reactive({ openedAt: kept<By<number>>("sc:opened", {}) });

  const channel = reactive({
    emojiUsed: kept<By<number>>("sc:emoji-used", {}),
    seen: kept<By<string>>("sc:channel-seen", {}),
  });

  const chat = reactive({
    detail: kept<ChatDetail>("cela-chat-view", "default"),
    firsts: kept<Partial<By<FirstStatus>>>("sc:chief-first", {}),
    foldedAt: kept("sc:chief-folded", 0),
    isWaitingFolded: kept("sc:waiting-folded", false),
    setUp: kept<SetUpTalk>("sc:chief-set-up", { at: 0, talk: [] }),
  });

  const dock = reactive({
    height: kept("sc:dock-height", 300),
    isOpen: kept("sc:dock-open", false),
    order: kept<By<string[]>>("sc:dock-order", {}),
    tool: kept<DockTool>("sc:dock-tool", "terminal"),
  });

  const face = reactive({
    last: kept<Face>("sc:sidebar-last", "artifacts"),
    listWidth: kept<number>("sc:pane", Pane.list.initial),
    picked: kept("sc:sidebar-face", ""),
    width: kept<number>("sc:sidebar", Pane.sidebar.initial),
  });

  const look = reactive({ theme: kept<ThemePick>("cela-theme", "dark") });

  const nav = reactive({
    place: useLocalStorage<Place | undefined>("sc:place", undefined, { serializer: StorageSerializers.object }),
    project: kept("sc:project", ""),
  });

  const org = reactive({
    folds: kept<Partial<By<boolean>>>("sc:org-folds", {}),
    hasLatest: kept("sc:latest", true),
    order: kept<OrgOrder>("sc:org-order", { domains: {}, projects: [], seats: {}, streams: {} }),
    width: kept<number>("sc:tree", Pane.tree.initial),
  });

  const preview = reactive({
    inFiles: kept("sc:preview:files", true),
    inReview: kept("sc:preview:review", false),
    isSynced: kept("sc:preview:synced", true),
  });

  const project = reactive({
    draft: kept<ProjectDraft>("sc:project-draft-voices", ProjectDrafts.EMPTY),
    run: kept<By<string>>("sc:run-picked", {}),
  });

  const ticket = reactive({ testers: kept<Tester[]>("sc:tested-by", ["you"]) });
  const version = reactive({ seen: kept<By<number>>("sc:history-seen", {}) });
  const workstream = reactive({ hasRail: kept("sc:task-rail", true) });

  return { artifact, channel, chat, dock, face, look, nav, org, preview, project, ticket, version, workstream };
});
