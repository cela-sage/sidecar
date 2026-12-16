import type { MaybeRefOrGetter, Ref } from "vue";
import type { ArtifactMeta } from "~~/shared/types/artifact";

export interface DomainIconPick {
  name: string;
  icon: string;
}

export interface DomainIcons {
  misses: Ref<string[]>;
  iconOf: (name: string) => string | undefined;
  pick: (picked: DomainIconPick) => void;
  setAll: () => Promise<boolean>;
}

const putIcon = async (slug: string, icon: string): Promise<boolean> => {
  try {
    await $fetch(`/api/domains/${encodeURIComponent(slug)}/icon`, { body: { icon }, method: "PUT" });
    return true;
  } catch {
    return false;
  }
};

// Icons picked before a project's domains exist, keyed by name, and set once they do, since the calls that open them carry none.
export const useDomainIcons = (project: MaybeRefOrGetter<string>): DomainIcons => {
  const sc = useSidecar();
  const picked = ref<Record<string, string>>({});
  const misses = ref<string[]>([]);

  const domainOf = (title: string): ArtifactMeta | undefined =>
    sc.catalogue.value.find(
      ({ task, title: named }) =>
        !!task && Workstreams.isDomain(task) && task.project === toValue(project) && named === title,
    );

  const iconOf = (name: string): string | undefined =>
    name in picked.value ? picked.value[name] || undefined : domainOf(name)?.task?.icon;

  const pick = ({ name, icon }: DomainIconPick): void => {
    picked.value = { ...picked.value, [name]: icon };
  };

  // A miss keeps the icon the name picks, and the caller says so beside the domain.
  const setAll = async (): Promise<boolean> => {
    const asked = Object.entries(picked.value);
    const missed: string[] = [];
    await Promise.all(
      asked.map(async ([title, icon]) => {
        const slug = domainOf(title)?.slug;
        if (!slug || !(await putIcon(slug, icon))) missed.push(title);
      }),
    );
    misses.value = missed;
    return missed.length < asked.length;
  };

  return { iconOf, misses, pick, setAll };
};
