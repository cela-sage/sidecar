import { Agent } from "@cela/design";
import type { ComputedRef } from "vue";
import type { Role } from "~~/shared/types/workstream/state";

export interface Talker {
  color?: string;
  face?: Agent;
  /** Only Chief of Staff never sleeps, since they answer whoever is up. */
  isAsleep?: boolean;
  name: string;
  role?: Role;
}

/** Who a chat is with, as its face, its bubbles and its prompt name them. */
export const useTalker = (keyOf: () => string | undefined): ComputedRef<Talker> => {
  const sc = useSidecar();
  const chief = $chief();
  const helpers = $helper();
  const tree = useOrgTree();
  return computed(() => {
    const key = keyOf() ?? "";
    const session = sc.sessions.value.find((one) => one.key === key);
    const role = chief.isIts(key) ? "EA" : session?.seat?.role;
    if (role === "EA") return { face: faceOf({ name: ROLE_NAME.EA, role }), name: ROLE_NAME.EA, role };
    if (role === "OA") {
      const name = ROLE_NAME.OA;
      const isAsleep = helpers.isGone(key) || isOffline(sc.sessions.value, key);
      return { face: faceOf({ name, role }), isAsleep, name, role };
    }
    const row = Org.placeOf(tree.value, key)?.row;
    const agent = row?.agent ?? session?.agent;
    const name = agent?.name ?? row?.name ?? (session ? nameOf(session) : "");
    if (!agent) return { name, role };
    return {
      color: Agent.hue(faceColorOf({ name, born: agent.born, role })),
      face: faceOf({ name, born: agent.born, role }),
      isAsleep: isOffline(sc.sessions.value, key),
      name,
      role,
    };
  });
};
