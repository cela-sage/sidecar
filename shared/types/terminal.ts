import z from "zod";

export const TerminalSize = z.object({
  cols: z.number().int().min(2).max(500),
  rows: z.number().int().min(2).max(300),
});
export type TerminalSize = z.infer<typeof TerminalSize>;
