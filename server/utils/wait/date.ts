import z from "zod";
import { Refusal } from "../../../lib/refusal.ts";
import type { Waited, WaitVerdict } from "../../../shared/types/wait.ts";
import { When } from "../../../shared/utils/when.ts";

const MORNING = "09:00";

const LocalDate = z
  .string()
  .trim()
  .transform((given) => given.replace(" ", "T"))
  .pipe(z.union([z.iso.date().transform((day) => `${day}T${MORNING}`), z.iso.datetime({ local: true })]))
  .transform((at) => new Date(at));

// Read again at each look and never kept as an instant, so nine in the morning stays that after the Mac changes its time zone.
const dateOf = (of: string): Date => {
  const at = LocalDate.safeParse(of).data;
  if (!at) throw new Refusal(`${of} is no date: write "2027-01-04 09:00", or the day alone for ${MORNING}`, 2);
  return at;
};

const named = (of: string): string => When.full(dateOf(of));

const look = (of: string): WaitVerdict | undefined =>
  Date.now() < dateOf(of).getTime() ? undefined : { isMet: true, line: `${named(of)} has come` };

const open = async ({ about, of }: Waited): Promise<void> => {
  if (look(of)) throw new Refusal(`${named(of)} has passed already, so pick a later one`, 2);
  if (!about) throw new Refusal("say in `about` what to do then, since you may remember nothing of it by that day", 2);
};

export const WaitDate = { dateOf, look, named, open };
