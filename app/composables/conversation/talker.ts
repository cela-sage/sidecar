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

const chiefOfStaff = (): Talker => ({
  face: faceOf({ name: ROLE_NAME.EA, role: "EA" }),
  name: ROLE_NAME.EA,
  role: "EA",
});

// A chat on a ticket is with whoever has it, which is Chief of Staff until a lead does.
/** Who a chat is with, as its face, its bubbles and its prompt name them. */
export const useTalker = (keyOf: () => string | undefined): ComputedRef<Talker> => {
  const sidecar = $sidecar();
  const chief = $chief();
  const helpers = $helper();
  const tree = useOrgTree();

  const ownerOf = (slug: string): string => {
    const task = sidecar.metaOf(slug)?.task;
    return (task && TicketOwner.of(task, sidecar.sessions)?.key) ?? "";
  };

  return computed(() => {
    const at = keyOf() ?? "";
    const slug = TicketKey.slugOf(at);
    const key = slug ? ownerOf(slug) : at;
    if ((slug && !key) || chief.isIts(key)) return chiefOfStaff();
    const session = sidecar.sessionOf(key);
    const role = session?.seat?.role;
    if (role === "EA") return chiefOfStaff();
    if (role === "OA") {
      const name = ROLE_NAME.OA;
      const isAsleep = helpers.isGone(key) || isOffline(sidecar.sessions, key);
      return { face: faceOf({ name, role }), isAsleep, name, role };
    }
    const row = Org.placeOf(tree.value, key)?.row;
    const agent = row?.agent ?? session?.agent;
    const name = agent?.name ?? row?.name ?? (session ? nameOf(session) : "");
    if (!agent) return { name, role };
    return {
      color: Agent.hue(faceColorOf({ ...agent, name, role })),
      face: faceOf({ ...agent, name, role }),
      isAsleep: isOffline(sidecar.sessions, key),
      name,
      role,
    };
  });
};
