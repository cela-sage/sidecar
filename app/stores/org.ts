import { useLocalStorage } from "@vueuse/core";
import type { ProjectCreated } from "~~/server/utils/project/edit";
import type { OrgListed } from "~/utils/org";
import type { OrgOrder } from "~/utils/org/seat";

export interface OrgArranging extends OrgListed {
  /** Everyone in the list, in the order they stand now. */
  all: string[];
  /** The new order of those on screen. */
  shown: string[];
}

export const $orgOrder = defineStore(() => {
  const saved = useLocalStorage<OrgOrder>(
    "sc:org-order",
    { domains: {}, projects: [], seats: {}, streams: {} },
    { mergeDefaults: true },
  );

  const arrange = ({ all, home, kept, shown }: OrgArranging): void => {
    const order = Order.woven(all, shown);
    const gone = (saved.value[kept][home] ?? []).filter((one) => !order.includes(one));
    saved.value = { ...saved.value, [kept]: { ...saved.value[kept], [home]: [...order, ...gone] } };
  };

  /** A new project stands in the order its chart was drawn in. */
  const begin = ({ domains, key }: ProjectCreated): void => {
    const { domains: before, streams } = saved.value;
    saved.value = {
      ...saved.value,
      domains: { ...before, [key]: domains.map(({ slug }) => slug) },
      streams: { ...streams, ...Object.fromEntries(domains.map(({ slug, teams }) => [slug, teams])) },
    };
  };

  return { arrange, begin, saved };
});
