import { useDebounceFn } from "@vueuse/core";
import type { ComputedRef, Ref } from "vue";
import type { RuleAddress } from "~~/lib/rule/store";
import type { RuleFile, RulePage } from "~~/shared/types/project";
import { RuleSize, RuleText, type RuleLines } from "~~/shared/utils/rule";
import type { RulePlace } from "~/utils/rule";

export interface UseRules {
  address: RuleAddress;
  place: ComputedRef<RulePlace>;
}

export interface RulesDraft {
  beside: Ref<RuleFile[]>;
  doc: ComputedRef<RuleText>;
  edit: (lines: RuleLines) => void;
  failure: ComputedRef<string | undefined>;
  isDrafting: Ref<boolean>;
  isRead: Ref<boolean>;
  isSaved: Ref<boolean>;
  lines: Ref<RuleLines>;
  writeAgain: () => Promise<void>;
}

const SAVE_MS = 600;

/** One level's rules as lines, saved as they change and read again when somebody else writes them. */
export const useRules = ({ address, place }: UseRules): RulesDraft => {
  const { domain, project, team } = address;
  const path = `/api/projects/${encodeURIComponent(project)}/rule`;
  const base = ref("");
  const beside = ref<RuleFile[]>([]);
  const lines = ref<RuleLines>({});
  const refusal = ref<string>();
  const isDirty = ref(false);
  const isDrafting = ref(false);
  const isRead = ref(false);
  const isSaved = ref(false);
  let saved = "";

  const names = computed((was?: string[]): string[] => {
    const now = place.value.takers.map(({ id }) => id);
    return was && was.join("\n") === now.join("\n") ? was : now;
  });
  const doc = computed(() => RuleText.read(base.value, names.value));
  const text = computed(() =>
    RuleText.write({ ...doc.value, title: doc.value.title || `# ${place.value.name}` }, lines.value),
  );
  const failure = computed(() => RuleSize.missOf({ name: place.value.name, text: text.value }) ?? refusal.value);

  const take = (now: string): void => {
    saved = now;
    base.value = now;
    lines.value = RuleText.linesOf(doc.value);
  };

  const load = async (): Promise<void> => {
    try {
      const page = await $fetch<RulePage>(path, { query: { domain, team } });
      beside.value = page.beside;
      isDrafting.value = page.isDrafting;
      if (!isRead.value || (!isDirty.value && page.text !== saved)) take(page.text);
      isRead.value = true;
      refusal.value = undefined;
    } catch (error) {
      refusal.value = failLine(error, "The rules could not be read.");
    }
  };

  const save = async (): Promise<void> => {
    const sent = text.value;
    if (!isDirty.value || sent.length > RuleSize.MAX_CHARS) return;
    try {
      await $fetch(path, { body: { text: sent }, method: "PUT", query: { domain, team } });
      saved = sent;
      refusal.value = undefined;
      isDirty.value = text.value !== sent;
      isSaved.value = !isDirty.value;
    } catch (error) {
      refusal.value = failLine(error, "The rules were not saved.");
    }
  };
  const saveSoon = useDebounceFn(save, SAVE_MS);

  const edit = (next: RuleLines): void => {
    lines.value = next;
    isDirty.value = true;
    isSaved.value = false;
    void saveSoon();
  };

  /** Has the project's folders read again and these rules written anew from them. */
  const writeAgain = async (): Promise<void> => {
    isDrafting.value = true;
    try {
      await $fetch(`${path}/draft`, { body: { isReplacing: true }, method: "POST" });
    } catch (error) {
      isDrafting.value = false;
      refusal.value = failLine(error, "Sidecar did not start reading the folders.");
    }
  };

  watch(names, () => {
    if (!isDirty.value && saved === base.value) take(saved);
  });

  useEvents().on("rule.changed", ({ data }) => {
    if (data.project === project && data.domain === domain && data.team === team) void load();
  });

  onBeforeUnmount(save);
  void load();

  return { beside, doc, edit, failure, isDrafting, isRead, isSaved, lines, writeAgain };
};
