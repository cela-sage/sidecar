import { Agent } from "@cela/design";
import type { ComputedRef } from "vue";
import type { Role } from "~~/shared/types/workstream/state";

export interface Talker {
  color?: string;
  face?: Agent;
  /** Chief of Staff and a Project Lead never sleep, since they answer whoever is up. */
  isAsleep?: boolean;
  name: string;
  role?: Role;
}

// A chat on a ticket is with whoever has it, which is the Project Lead until another lead does.
/** Who a chat is with, as its face, its bubbles and its prompt name them. */
export const useTalker = (keyOf: () => string | undefined): ComputedRef<Talker> => {
  const sidecar = $sidecar();
  const chief = $chief();
  const { lead: projectLead } = $project();
  const helpers = $helper();
  const tree = useOrgTree();

  const ownerOf = (slug: string): string => {
    const task = sidecar.metaOf(slug)?.task;
    return (task && TicketOwner.of(task, sidecar.sessions)?.key) ?? "";
  };

  const front = computed((): Talker => {
    const { face, look } = projectLead;
    return { face, name: look.name, role: "PL", ...filled({ color: Agent.hue(look.color) }) };
  });

  return computed(() => {
    const at = keyOf() ?? "";
    const slug = TicketKey.slugOf(at);
    const key = slug ? ownerOf(slug) : at;
    if ((slug && !key) || projectLead.isIts(key)) return front.value;
    const session = sidecar.sessionOf(key);
    const role = session?.seat?.role;
    if (chief.isIts(key) || role === "EA") return { face: chief.face, name: ROLE_NAME.EA, role: "EA" };
    if (role === "OA") {
      const name = ROLE_NAME.OA;
      const isAsleep = helpers.isGone(key) || isOffline(sidecar.sessions, key);
      const color = session?.seat?.project ? projectLead.look.color : undefined;
      return { face: faceOf({ name, role, ...filled({ color }) }), isAsleep, name, role };
    }
    const row = Org.placeOf(tree.value, key)?.row;
    const agent = row?.agent ?? session?.agent;
    const name = agent?.name ?? row?.name ?? (session ? nameOf(session) : "");
    if (!agent) return { name, role };
    return {
      color: Agent.hue(faceColorOf({ ...agent, name, role })),
      face: faceOf({ ...agent, name, role }),
      isAsleep: role !== "PL" && isOffline(sidecar.sessions, key),
      name,
      role,
    };
  });
};
