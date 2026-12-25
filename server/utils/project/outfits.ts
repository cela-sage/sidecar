import { limitAsync } from "es-toolkit";
import z from "zod";
import { errorText } from "../../../lib/text.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { type Drawing, type OutfitLine, Outfits } from "../../../shared/utils/look/outfit.ts";
import { Palette } from "../../../shared/utils/look/palette.ts";
import { LeadArt } from "../look/art.ts";
import { LeadSheets } from "../look/sheet.ts";

const Lead = z.object({
  color: z.enum(Palette.COLORS),
  id: z.string(),
  name: z.string().trim().min(1),
  note: z.string().default(""),
  /** What the user wants it to be, and what it wears now. */
  change: z
    .object({
      now: Outfits.Drawing.omit({ id: true }).optional(),
      told: z.string().trim().min(1).max(1200),
    })
    .optional(),
});

const Asked = z.object({ leads: z.array(Lead).min(1).max(16) });

type Lead = z.infer<typeof Lead>;

export interface OutfitsWriting {
  asked: z.infer<typeof Asked>;
  onLine: (line: OutfitLine) => void;
  signal: AbortSignal;
}

interface Dressing extends Omit<OutfitsWriting, "asked"> {
  lead: Lead;
}

const AT_ONCE = 3;

/** One that the user asked for goes on as soon as it is drawn, and is looked at again only where it measures wrong. */
const dress = async ({ lead: { change, color, id, name, note }, onLine, signal }: Dressing): Promise<void> => {
  signal.throwIfAborted();
  const runs = LeadArt.runsOf({ title: name, ...filled({ note }) });
  // One that measures wrong waits for the second look, so a lead who starts early never wears it.
  const show = async (drawing: Drawing): Promise<boolean> => {
    const faults = await LeadSheets.faultsOf(drawing.wear);
    if (!faults.length) onLine({ drawing, id, kind: "drawing" });
    return !faults.length;
  };
  const shown: Promise<boolean>[] = [];
  const drawings = await LeadArt.sketch({ onDrawing: (one) => shown.push(show(one)), runs, signal, ...change });
  const [isSound] = await Promise.all(shown);
  const [first] = drawings;
  if (change && first && isSound) return onLine({ id, kind: "outfit", outfit: { drawn: drawings, worn: first } });
  const { best, better } = await LeadArt.review({ color, drawings, runs, signal });
  const drawn = drawings.map((one) => LeadArt.improved(one, better));
  const worn = drawn.find((one) => one.id === best);
  if (worn) onLine({ id, kind: "outfit", outfit: { drawn, worn } });
};

const dressOne = limitAsync(dress, AT_ONCE);

/** Sprout draws what the leads of a project wear while the user sets it up, each sent as it is done. */
const write = async ({ asked, onLine, signal }: OutfitsWriting): Promise<void> => {
  const drawFor = (lead: Lead): Promise<void> =>
    dressOne({ lead, onLine, signal }).catch((error: unknown) => {
      if (signal.aborted) return;
      console.error(`[outfits] nothing to wear for ${lead.name}`, error);
      onLine({ failure: errorText(error), id: lead.id, kind: "missed" });
    });
  await Promise.all(asked.leads.map(drawFor));
  onLine({ kind: "done" });
};

export const OutfitWriter = { Asked, write };
