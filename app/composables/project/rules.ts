import type { RulePart, RuleProposal, RuleTaker as Taker } from "@cela/design";
import type { ComputedRef, WritableComputedRef } from "vue";
import { RuleTaker, RuleText, type RuleLines } from "~~/shared/utils/rule";
import type { DraftDomain } from "~/utils/project";

export interface LeadRules {
  guess: (text: string) => string | undefined;
  /** Its rules are written, so the card has something to hold. */
  isWritten: ComputedRef<boolean>;
  lines: WritableComputedRef<RuleLines>;
  parts: ComputedRef<RulePart[]>;
  proposed: ComputedRef<RuleProposal[]>;
  /** Changes with the parts, which the editor is drawn for once. */
  shape: ComputedRef<string>;
  takers: ComputedRef<Taker[]>;
}

type Line = RuleLines[string][number];

const has = (lines: Line[], { taker, text }: Line): boolean =>
  lines.some((one) => one.text === text && one.taker === taker);

/** One lead's rules as lines to type in, with what a text to it would change shown beside them until it is kept or dropped. */
export const useLeadRules = (domain: () => DraftDomain): LeadRules => {
  const chart = $projectChart();
  const rules = $projectRule();
  const id = computed(() => domain().id);
  const base = ref(rules.storedOf(id.value));
  const edited = ref<RuleLines>({});
  let saved = base.value;

  const others = computed(() => chart.domains.filter((one) => one.id !== id.value));
  const names = others.value.map(({ name }) => name);
  const takers = computed(() =>
    others.value.map(({ lead, name }): Taker => ({
      agent: faceOf({ name: lead, role: "DL" }),
      detail: name,
      id: name,
    })),
  );
  const doc = computed(() => RuleText.read(base.value, names));

  const take = (text: string): void => {
    saved = text;
    base.value = text;
    edited.value = RuleText.linesOf(doc.value);
  };
  take(saved);
  watch(
    () => rules.storedOf(id.value),
    (now) => now !== saved && take(now),
  );

  const next = computed(() => {
    const job = rules.jobOf(id.value);
    return job?.kind === "proposed" ? RuleText.read(job.text, names) : undefined;
  });
  const wanted = computed(() => next.value && RuleText.linesOf(next.value));

  // What the change would take out is gone already while it is only proposed, and comes back if it is dropped.
  const shown = (): RuleLines => {
    const after = wanted.value;
    if (!after) return edited.value;
    return Object.fromEntries(
      Object.entries(edited.value).map(([part, held]) => [part, held.filter((one) => has(after[part] ?? [], one))]),
    );
  };
  const lines = computed({
    get: shown,
    set: (now) => {
      if (wanted.value) return;
      edited.value = now;
      saved = RuleText.write({ ...doc.value, title: doc.value.title || `# ${domain().name}` }, now);
      rules.type(id.value, saved);
    },
  });

  const proposed = computed(() =>
    Object.entries(wanted.value ?? {}).flatMap(([part, after]) =>
      after
        .filter((one) => !has(edited.value[part] ?? [], one))
        .map(({ taker, text }): RuleProposal => ({ part, text, ...(taker ? { taker } : {}) })),
    ),
  );

  const sections = computed(() => (next.value ?? doc.value).sections);

  return {
    guess: (text) => RuleTaker.of(text, names),
    isWritten: computed(() => !!base.value.trim() && rules.jobOf(id.value)?.kind !== "writing"),
    lines,
    parts: computed(() => RuleParts.of({ hasTakers: !!names.length, sections: sections.value, voice: "i" })),
    proposed,
    shape: computed(() => sections.value.map((one) => one.id).join()),
    takers,
  };
};
