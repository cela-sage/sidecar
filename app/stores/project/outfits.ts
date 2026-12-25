import { until } from "@vueuse/core";
import { type Drawing, type Outfit, type OutfitLine, Outfits } from "~~/shared/utils/look";
import type { DraftDomain } from "~/utils/project";
import { $editor } from "./editor.ts";

/** What Sprout is drawing for one lead, under the name its domain had when it was asked. */
interface OutfitJob {
  drawn: Drawing[];
  failure?: string;
  name: string;
  /** Which ask draws it, so nothing of an earlier one lands. */
  run: symbol;
}

export interface OutfitChange {
  /** The domain whose lead it is. */
  id: string;
  /** What the user wants it to be, in their words. */
  told: string;
  /** Changes of one ask come back with one undo. */
  ask?: symbol;
  signal?: AbortSignal;
}

interface PuttingOn extends Pick<OutfitChange, "ask"> {
  domain: DraftDomain;
  outfit: Outfit;
}

interface OutfitRun {
  leads: DraftDomain[];
  signal: AbortSignal;
  change?: OutfitChange;
}

// The user waits for a first drawing only where they made the project before Sprout had one.
const WAIT_MS = 20_000;
const HALFWAY = "Sprout stopped halfway.";

/** What each lead wears for its job, drawn while the project is set up, so nobody's face changes once it runs. */
export const $outfits = defineStore(() => {
  const editor = $editor();
  const jobs = ref<Record<string, OutfitJob>>({});
  const { run: writeOutfits } = useAction(api.project.outfits);
  let stopper = new AbortController();

  const domains = computed(() => editor.draft.domains);
  const domainOf = (id: string): DraftDomain | undefined => domains.value.find((one) => one.id === id);
  const jobOf = ({ id, name }: DraftDomain): OutfitJob | undefined => {
    const job = jobs.value[id];
    return job?.name === name ? job : undefined;
  };
  const missing = computed((): DraftDomain[] =>
    domains.value.filter((one) => one.name.trim() && DraftLeads.isBare(one, domains.value) && !jobOf(one)),
  );
  const isDue = computed(() => missing.value.length > 0);

  const coming = computed((): string[] =>
    domains.value.flatMap((one) => {
      const job = jobOf(one);
      return job && !job.failure && !job.drawn.length ? [one.lead] : [];
    }),
  );

  const forget = (id: string): void => {
    const { [id]: _, ...rest } = jobs.value;
    jobs.value = rest;
  };

  // What the user asked for is one step of theirs to undo, and beside it stays everything that was there already.
  const putOn = ({ ask, domain: { id, name }, outfit }: PuttingOn): void => {
    const next = { ...outfit, isAsked: true, name };
    const put = (): void => editor.edit(ProjectDrafts.amended(domains.value, { change: { outfit: next }, id }));
    if (ask) editor.editFor(ask, put);
    else put();
  };

  /** Answers with what is left of the ask once it is over: the leads it found nothing for. */
  const draw = async ({ change, leads, signal }: OutfitRun): Promise<OutfitJob[]> => {
    const run = Symbol("outfits");
    for (const { id, name } of leads) jobs.value[id] = { drawn: [], name, run };
    const mineOf = (id: string): { domain: DraftDomain; job: OutfitJob } | undefined => {
      const domain = domainOf(id);
      if (!domain) return undefined;
      const job = jobOf(domain);
      return job?.run === run ? { domain, job } : undefined;
    };
    const land = (line: OutfitLine): void => {
      if (line.kind === "failed") return failWith(line.failure);
      if (line.kind === "done") return;
      const mine = mineOf(line.id);
      if (!mine) return;
      const { domain, job } = mine;
      if (line.kind === "drawing") job.drawn.push(line.drawing);
      if (line.kind === "missed") job.failure = line.failure;
      if (line.kind !== "outfit") return;
      const { drawn, worn } = line.outfit;
      const { drawn: before = [] } = DraftLeads.wardrobeOf(domain, domains.value);
      forget(domain.id);
      if (change) putOn({ ask: change.ask, domain, outfit: { drawn: [...before, ...drawn], worn } });
      else editor.amend(domain.id, { outfit: { drawn, name: job.name, worn } });
    };
    const asked = {
      leads: leads.map((one) => {
        const { color, id, name, note } = one;
        const now = DraftLeads.wardrobeOf(one, domains.value).worn;
        return { color, id, name, note, ...(change ? { change: { told: change.told, ...filled({ now }) } } : {}) };
      }),
    };
    const read = async (): Promise<void> =>
      jsonLines(await writeOutfits({ asked, signal }), { onLine: land, shape: Outfits.Line, signal });
    await read().catch((error: unknown) => {
      for (const { id } of leads) {
        const job = mineOf(id)?.job;
        if (job) job.failure = failReason(error) ?? HALFWAY;
      }
    });
    return leads.flatMap(({ id }) => mineOf(id)?.job ?? []);
  };

  const drawMissing = async (): Promise<void> => {
    if (isDue.value) await draw({ leads: missing.value, signal: stopper.signal });
  };

  /** Draws one lead again the way the user says and puts it on. What was under way for that lead is dropped. */
  const change = async (asked: OutfitChange): Promise<void> => {
    const { id, signal } = asked;
    const lead = domainOf(id);
    if (!lead) return;
    const [left] = await draw({
      change: asked,
      leads: [lead],
      signal: AbortSignal.any([stopper.signal, ...(signal ? [signal] : [])]),
    });
    if (!left) return;
    forget(id);
    signal?.throwIfAborted();
    failWith(left.failure ?? HALFWAY);
  };

  /** Puts on the next of what is there already, and answers whether there is another. */
  const another = (id: string, ask?: symbol): boolean => {
    const domain = domainOf(id);
    const { drawn = [], worn } = domain ? DraftLeads.wardrobeOf(domain, domains.value) : {};
    const next = drawn[(drawn.findIndex((one) => one.id === worn?.id) + 1) % drawn.length];
    if (!domain || !next || next.id === worn?.id) return false;
    putOn({ ask, domain, outfit: { drawn, worn: next } });
    return true;
  };

  const stop = (): void => {
    stopper.abort();
    stopper = new AbortController();
    jobs.value = {};
  };

  /** Lands once every lead can start with a face. One whose drawings still wait for a second look wears the first. */
  const settled = async (): Promise<void> => {
    void drawMissing();
    if (coming.value.length) await until(coming).toMatch((left) => !left.length, { timeout: WAIT_MS });
    for (const one of domains.value) {
      const { drawn = [] } = jobOf(one) ?? {};
      const [worn] = drawn;
      if (worn) editor.amend(one.id, { outfit: { drawn, name: one.name, worn } });
    }
    stop();
  };

  return { another, change, clear: stop, coming, drawMissing, isDue, settled };
});
