import { refAutoReset } from "@vueuse/core";
import type { ComputedRef, Ref } from "vue";
import type { PermissionRule, RuleList, SavePlace } from "~~/shared/types/permission";
import { OwnerAsks } from "~~/shared/utils/owner";

export interface RuleRow extends PermissionRule {
  id: string;
  isGone: boolean;
}

export interface RuleNote {
  text: string;
  tone?: "error" | "warning";
}

export interface RuleEditsOptions {
  conversation: string;
  /** The list on screen, and none while the screen shows something else. */
  list: () => RuleList | undefined;
  /** Runs after each write. */
  onWrite: () => void;
}

export interface RuleEdits {
  add: () => Promise<void>;
  /** The rule added a moment ago, by its id. */
  added: Ref<string | undefined>;
  canAdd: ComputedRef<boolean>;
  isWrong: ComputedRef<boolean>;
  note: ComputedRef<RuleNote | undefined>;
  place: Ref<SavePlace>;
  remove: (row: RuleRow) => Promise<void>;
  /** What the list holds, and what was removed a moment ago where it stood. */
  rows: ComputedRef<RuleRow[]>;
  typed: Ref<string>;
  undo: (id: string) => Promise<void>;
}

interface Removed {
  at: number;
  id: string;
  index: number;
  one: PermissionRule & { place: SavePlace };
  timer: ReturnType<typeof setTimeout>;
}

const REMOVED_STANDS_MS = 5000;
const ADDED_STANDS_MS = 1600;

const idOf = ({ list, place, rule }: PermissionRule): string => `${list} ${place} ${rule}`;

/** Adding, removing and putting back a conversation's permission rules, one write at a time. */
export const useRuleEdits = ({ conversation, list, onWrite }: RuleEditsOptions): RuleEdits => {
  const { rules } = $permission();
  const typed = ref("");
  const place = ref<SavePlace>("local");
  const removed = ref<Removed[]>([]);
  const added = refAutoReset<string | undefined>(undefined, ADDED_STANDS_MS);
  const isAsking = ref(false);
  const refusal = ref<string>();

  const all = computed(() => rules.of(conversation));
  const rule = computed(() => typed.value.trim());
  const problem = computed(() => (rule.value ? RuleSyntax.problemOf(rule.value) : undefined));
  const canAdd = computed(() => !!rule.value && !problem.value && !isAsking.value);
  const isClash = computed(
    () => list() !== "deny" && all.value.some((one) => one.list === "deny" && one.rule === rule.value),
  );

  const rows = computed((): RuleRow[] => {
    const listed = all.value
      .filter((one) => one.list === list())
      .map((one): RuleRow => ({ ...one, id: idOf(one), isGone: false }));
    for (const { id, index, one } of removed.value) {
      if (one.list === list()) listed.splice(index, 0, { ...one, id, isGone: true });
    }
    return listed;
  });

  const note = computed((): RuleNote | undefined => {
    if (isAsking.value) return { text: "Waiting for your fingerprint." };
    const wrong = refusal.value ?? problem.value;
    if (wrong) return { text: wrong, tone: "error" };
    if (isClash.value) return { text: "Deny holds this one too, and Deny wins, so it never runs.", tone: "warning" };
    return added.value ? { text: "It works at once, with no restart." } : undefined;
  });

  const forget = (id: string): void => {
    removed.value = removed.value.filter((one) => one.id !== id);
  };

  const forgetSoon = (id: string): Removed["timer"] => setTimeout(() => forget(id), REMOVED_STANDS_MS);

  const asking = <T>(asks: string | undefined, write: () => Promise<T>): Promise<T> => {
    refusal.value = undefined;
    isAsking.value = !!asks;
    return write().finally(() => (isAsking.value = false));
  };

  const refuse = (lead: string, why: string): void => {
    refusal.value = OwnerAsks.saying(lead, why) ?? why;
  };

  const add = async (): Promise<void> => {
    const into = list();
    if (!canAdd.value || !into) return;
    const edit = { list: into, place: place.value, rule: rule.value };
    const refused = await asking(OwnerAsks.ruleAdded(edit), () => rules.add(conversation, edit));
    if (refused) return refuse("It isn't saved", refused);
    forget(idOf(edit));
    typed.value = "";
    added.value = idOf(edit);
    onWrite();
  };

  const remove = async (row: RuleRow): Promise<void> => {
    if (row.place === "managed" || isAsking.value) return;
    const index = rows.value.indexOf(row);
    const one = { list: row.list, place: row.place, rule: row.rule };
    const gone = await asking(OwnerAsks.ruleRemoved(one), () => rules.remove(conversation, one));
    if ("refusal" in gone) return refuse("It isn't removed", gone.refusal);
    removed.value = [...removed.value, { at: gone.at, id: row.id, index, one, timer: forgetSoon(row.id) }];
    onWrite();
  };

  const undo = async (id: string): Promise<void> => {
    const gone = removed.value.find((one) => one.id === id);
    if (!gone || isAsking.value) return;
    clearTimeout(gone.timer);
    const back = { ...gone.one, at: gone.at };
    const refused = await asking(OwnerAsks.ruleBack(gone.one), () => rules.add(conversation, back));
    if (refused) {
      gone.timer = forgetSoon(id);
      return refuse("It stays removed", refused);
    }
    forget(id);
    onWrite();
  };

  watch([typed, list], () => (refusal.value = undefined));

  onScopeDispose(() => {
    for (const { timer } of removed.value) clearTimeout(timer);
  });

  return { add, added, canAdd, isWrong: computed(() => !!problem.value), note, place, remove, rows, typed, undo };
};
