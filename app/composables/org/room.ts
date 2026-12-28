import type { ComputedRef } from "vue";
import type { LatestMessage } from "~~/shared/types/conversation/status";
import type { Mark, OrgConversation } from "~/utils/org";

export interface ProjectRoomOptions {
  project: () => string | undefined;
  waits: () => { count: number; newest: number };
}

export interface ProjectRoom {
  latest: ComputedRef<LatestMessage | undefined>;
  mark: ComputedRef<Mark>;
  room: ComputedRef<OrgConversation | undefined>;
}

export const useProjectRoom = ({ project, waits }: ProjectRoomOptions): ProjectRoom => {
  const tree = useOrgTree();
  const room = computed(() => tree.value.assistants.find((one) => one.project === project()));

  const latest = computed((): LatestMessage | undefined => {
    const { count, newest } = waits();
    if (room.value?.latest || !count) return room.value?.latest;
    const text = count === 1 ? "One thing needs you" : `${count} things need you`;
    return { at: newest, by: "agent", text };
  });

  const mark = computed((): Mark => {
    const own = room.value?.mark;
    return Org.isLive(own) || own === "unseen" ? own : "idle";
  });

  return { latest, mark, room };
};
