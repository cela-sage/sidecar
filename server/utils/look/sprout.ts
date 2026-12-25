import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { limitAsync } from "es-toolkit";
import { Refusal } from "../../../lib/refusal.ts";
import { errorText } from "../../../lib/text.ts";
import type { LeadDrawing } from "../../../shared/types/look.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { mintId } from "../../../shared/utils/text.ts";
import { Agent } from "../model/agent.ts";
import { Seating } from "../team/seating.ts";
import { LeadBlocks, type LeadBlock } from "./block.ts";
import { LeadBriefs } from "./brief.ts";
import { DomainLooks } from "./domain.ts";
import { LeadSheets } from "./sheet.ts";
import { type Drawing, type DomainLook, LookStore } from "./store.ts";

export interface LeadAsk {
  slug: string;
  told?: string;
  isMore?: boolean;
}

interface Drawn {
  file: TaskFile;
  drawings: Drawing[];
}

const COUNT = 4;
const AT_ONCE = 2;
const TIMEOUT_MS = 4 * 60_000;
const ID_CHARS = 6;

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

const runsOf = ({ title, description }: TaskFile): string => (description ? `${title}. ${description}` : title);

const redrawn = ({ drawn, worn, ...look }: DomainLook, better: Drawing[]): DomainLook => {
  const latest = (one: Drawing): Drawing => better.find(({ id }) => id === one.id) ?? one;
  return { ...look, ...filled({ worn: worn && latest(worn) }), drawn: drawn.map(latest) };
};

const sketch = async (file: TaskFile, { told }: LeadAsk): Promise<Drawing[]> => {
  const count = told ? 1 : COUNT;
  const { drawn, worn } = DomainLooks.lookOf(file);
  const offered = [...drawn, ...(worn ? [worn] : [])].map(({ object }) => object);
  const drawings: Drawing[] = [];
  const land = ({ object, wear }: LeadBlock): void => {
    if (drawings.length === count) return;
    const one = { id: mintId(ID_CHARS), object, wear };
    drawings.push(one);
    at(file, { kind: "drawing", awaited: count - drawings.length });
    DomainLooks.change(file, (look) => ({
      ...look,
      ...filled({ worn: told ? one : undefined }),
      drawn: [...look.drawn, one],
    }));
  };
  await Agent.opusLines({
    effort: "medium",
    onLine: LeadBlocks.reader(land),
    prompt: LeadBriefs.askOf({ count, offered, runs: runsOf(file), ...filled({ told }) }),
    system: LeadBriefs.SYSTEM,
    timeoutMs: TIMEOUT_MS,
  });
  if (!drawings.length) throw new Error("Claude drew nothing");
  return drawings;
};

const review = async ({ file, drawings }: Drawn): Promise<string> => {
  const dir = mkdtempSync(join(tmpdir(), "sidecar-look-"));
  const path = join(dir, "leads.png");
  const { color } = DomainLooks.lookOf(file);
  try {
    writeFileSync(path, await LeadSheets.picture({ color, wears: drawings.map(({ wear }) => wear) }));
    const faults = await Promise.all(drawings.map(({ wear }) => LeadSheets.faultsOf(wear)));
    return await Agent.opus({
      cwd: dir,
      effort: "medium",
      prompt: LeadBriefs.reviewOf({
        blocks: drawings.map(LeadBlocks.textOf),
        faults: faults.flatMap((found, n) => found.map((fault) => `Of number ${n + 1}, ${fault}`)),
        picture: path,
        runs: runsOf(file),
      }),
      system: LeadBriefs.SYSTEM,
      timeoutMs: TIMEOUT_MS,
      tools: ["Read"],
    });
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
};

// A drawing the user put on while Sprout looked again stays the way they saw it.
const amend = ({ file, drawings }: Drawn, { answer, told }: { answer: string; told?: string }): void => {
  const better = LeadBlocks.allIn(answer).flatMap(({ n = 0, object, wear }) => {
    const was = drawings[n - 1];
    return was ? [{ id: was.id, object, wear }] : [];
  });
  const best = drawings[(LeadBlocks.bestIn(answer) ?? 1) - 1] ?? drawings[0];
  DomainLooks.change(file, (look) => {
    const kept = told ? undefined : look.worn?.id;
    const next = redrawn(
      look,
      better.filter(({ id }) => id !== kept),
    );
    const worn = next.worn ?? next.drawn.find(({ id }) => id === best?.id);
    return { ...next, ...filled({ worn }) };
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
  at(file, { kind: "drawing", awaited: ask.told ? 1 : COUNT });
  try {
    const drawings = await sketch(file, ask);
    at(file, { kind: "checking" });
    const answer = await review({ file, drawings }).catch((error: unknown) => {
      console.error("[look] the drawings were not looked at again", error);
      return "";
    });
    amend({ file, drawings }, { answer, ...filled({ told: ask.told }) });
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
