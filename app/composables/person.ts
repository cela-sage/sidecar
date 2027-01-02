import type { RulePart, Rules } from "@cela/design";
import { useDebounceFn } from "@vueuse/core";
import type { ComputedRef, Ref, ShallowRef } from "vue";
import type { MemoryLine } from "~~/shared/types/person";

export interface AgentMemory {
  edit: (rules: Rules) => void;
  failure: Ref<string | undefined>;
  isRead: Ref<boolean>;
  isSaved: Ref<boolean>;
  parts: ComputedRef<RulePart[]>;
  rules: ShallowRef<Rules>;
}

const SAVE_MS = 600;

export const useAgentMemory = (key: string): AgentMemory => {
  const { run: read } = useAction(api.person.memory);
  const { run: write } = useAction(api.person.amend);
  const kept = shallowRef<MemoryLine[]>([]);
  const rules = shallowRef<Rules>({});
  const failure = ref<string>();
  const isDirty = ref(false);
  const isRead = ref(false);
  const isSaved = ref(false);
  let isWriting = false;
  let edits = 0;

  const take = (now: MemoryLine[]): void => {
    kept.value = now;
    rules.value = MemoryRules.rulesOf(now);
  };

  const load = async (): Promise<void> => {
    const before = edits;
    try {
      const now = await read(key);
      if (isDirty.value || before !== edits) return;
      take(now);
      isRead.value = true;
      failure.value = undefined;
    } catch (error) {
      failure.value = failLine(error, "This memory could not be read.");
    }
  };

  const save = async (): Promise<void> => {
    if (isWriting || !isDirty.value) return;
    const sent = edits;
    const changes = MemoryRules.changesOf(kept.value, rules.value);
    isWriting = true;
    try {
      const now = changes.length ? await write(key, changes) : kept.value;
      isDirty.value = sent !== edits;
      isSaved.value = !isDirty.value;
      failure.value = undefined;
      if (isDirty.value) kept.value = now;
      else take(now);
    } catch (error) {
      failure.value = failLine(error, "This change was not saved.");
      return;
    } finally {
      isWriting = false;
    }
    if (isDirty.value) void saveSoon();
  };
  const saveSoon = useDebounceFn(save, SAVE_MS);

  const edit = (next: Rules): void => {
    edits += 1;
    rules.value = MemoryRules.named(next);
    isDirty.value = true;
    isSaved.value = false;
    void saveSoon();
  };

  useShownReads({ key: () => key, read: load, topics: ["memory.changed"] });
  onBeforeUnmount(save);

  return { edit, failure, isRead, isSaved, parts: computed(() => MemoryRules.partsOf(rules.value)), rules };
};
