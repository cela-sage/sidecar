import type { ProjectCreated } from "~~/server/utils/project/edit";
import type { OrgListed } from "~/utils/org";

export interface OrgArranging extends OrgListed {
  all: string[];
  shown: string[];
}

export const $orgOrder = defineStore(() => {
  const { order: saved } = toRefs($saved().org);

  const arrange = ({ all, home, kept, shown }: OrgArranging): void => {
    const order = Order.woven(all, shown);
    const gone = (saved.value[kept][home] ?? []).filter((one) => !order.includes(one));
    saved.value = { ...saved.value, [kept]: { ...saved.value[kept], [home]: [...order, ...gone] } };
  };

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
