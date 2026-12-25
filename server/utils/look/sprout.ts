import { limitAsync } from "es-toolkit";
import { Refusal } from "../../../lib/refusal.ts";
import { errorText } from "../../../lib/text.ts";
import type { LeadDrawing } from "../../../shared/types/look.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { filled } from "../../../shared/utils/filled.ts";
import type { Drawing } from "../../../shared/utils/look/outfit.ts";
import { Seating } from "../team/seating.ts";
import { LeadArt, type Reviewed } from "./art.ts";
import { DomainLooks } from "./domain.ts";
import { type DomainLook, LookStore } from "./store.ts";

export interface LeadAsk {
  slug: string;
  told?: string;
  isMore?: boolean;
}

const AT_ONCE = 2;

const jobs = new Map<string, LeadDrawing>();
const queued = new Set<string>();

const keyOf = (file: TaskFile): string => LookStore.keyOf(DomainLooks.atOf(file));

const jobOf = (file: TaskFile): LeadDrawing | undefined => jobs.get(keyOf(file));

const isBusy = (file: TaskFile): boolean => ["checking", "drawing"].includes(jobOf(file)?.kind ?? "");

const at = (file: TaskFile, job?: LeadDrawing): void => {
  if (job) jobs.set(keyOf(file), job);
  else jobs.delete(keyOf(file));
  DomainLooks.changed(DomainLooks.atOf(file).project);
};

const runsOf = ({ title, description }: TaskFile): string =>
  LeadArt.runsOf({ title, ...filled({ note: description }) });

const redrawn = ({ drawn, worn, ...look }: DomainLook, better: Drawing[]): DomainLook => ({
  ...look,
  ...filled({ worn: worn && LeadArt.improved(worn, better) }),
  drawn: drawn.map((one) => LeadArt.improved(one, better)),
});

const sketch = async (file: TaskFile, { told }: LeadAsk): Promise<Drawing[]> => {
  const { drawn, worn } = DomainLooks.lookOf(file);
  return LeadArt.sketch({
    offered: [...drawn, ...(worn ? [worn] : [])].map(({ object }) => object),
    onDrawing: (one, awaited) => {
      at(file, { kind: "drawing", awaited });
      DomainLooks.change(file, (look) => ({
        ...look,
        ...filled({ worn: told ? one : undefined }),
        drawn: [...look.drawn, one],
      }));
    },
    runs: runsOf(file),
    ...filled({ now: worn, told }),
  });
};

// A drawing the user put on while Sprout looked again stays the way they saw it.
const amend = (file: TaskFile, { best, better, told }: Reviewed & { told?: string }): void => {
  DomainLooks.change(file, (look) => {
    const kept = told ? undefined : look.worn?.id;
    const next = redrawn(
      look,
      better.filter(({ id }) => id !== kept),
    );
    return { ...next, ...filled({ worn: next.worn ?? next.drawn.find(({ id }) => id === best) }) };
  });
};

const draw = async (ask: LeadAsk): Promise<void> => {
  const file = DomainLooks.fileOf(ask.slug);
  if (isBusy(file)) throw new Refusal(`Sprout is still drawing for ${file.title}, so ask again once it is done`, 2);
  DomainLooks.change(file, ({ before, drawn, ...look }) => ({
    ...look,
    ...(ask.isMore ? { before } : { before: look.worn ?? before }),
    drawn: ask.isMore ? drawn : [],
  }));
  at(file, { kind: "drawing", awaited: LeadArt.countOf(ask.told) });
  try {
    const drawings = await sketch(file, ask);
    at(file, { kind: "checking" });
    const { color } = DomainLooks.lookOf(file);
    const reviewed = await LeadArt.review({ color, drawings, runs: runsOf(file) });
    amend(file, { ...reviewed, ...filled({ told: ask.told }) });
    at(file);
  } catch (error) {
    at(file, { kind: "failed", failure: errorText(error) });
    throw error;
  }
};

const isLed = (file: TaskFile): boolean => {
  const { domain, project } = DomainLooks.atOf(file);
  return [...Seating.all().values()].some(
    (seat) => seat.role === "DL" && !seat.probe && seat.project === project && seat.domain === domain,
  );
};

const dressOne = limitAsync(async (file: TaskFile): Promise<void> => {
  await draw({ slug: file.slug }).catch((error: unknown) => console.error("[look] a lead got nothing to wear", error));
  queued.delete(keyOf(file));
}, AT_ONCE);

// One that failed waits until it is asked for, so a limit that was hit is not hit again every minute.
const dress = async (): Promise<void> => {
  const isBare = (file: TaskFile): boolean =>
    !DomainLooks.lookOf(file).worn && !jobOf(file) && !queued.has(keyOf(file));
  const bare = DomainLooks.live().filter((one) => isBare(one) && isLed(one));
  for (const file of bare) queued.add(keyOf(file));
  await Promise.all(bare.map(dressOne));
};

export const Sprout = { draw, dress, isBusy, jobOf };
