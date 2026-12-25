import { statSync } from "node:fs";
import { orderBy } from "es-toolkit";
import z from "zod";
import { Host } from "../../../lib/claude.ts";
import type { ModelList, SessionModel } from "../../../shared/types/models.ts";
import { ModelIds } from "../../../shared/utils/model.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Control } from "../claude/control.ts";

const HELD_MS = 5 * 60_000;

const Row = z.object({
  value: z.string(),
  resolvedModel: z.string(),
  displayName: z.string(),
  description: z.string().optional(),
});

type Row = z.output<typeof Row>;

const Answer = z.object({ models: z.array(Row) });

let held: { path: string; mtimeMs: number; at: number; list: Promise<ModelList> } | undefined;

// The default row names the model it resolves to, so that model's own row is the one the picker keeps.
const modelsOf = (rows: Row[]): SessionModel[] => {
  const models = new Map<string, SessionModel>();
  for (const { value, resolvedModel: id, displayName, description } of rows) {
    if (value === "default") continue;
    const before = models.get(id);
    const about = before?.about ?? (description || undefined);
    models.set(id, { id, name: before?.name ?? displayName, ...filled({ about }) });
  }
  return [...models.values()];
};

const listOf = (models: SessionModel[]): ModelList => {
  const read = models.map((model) => ({ family: "other", major: 0, minor: 0, ...ModelIds.parse(model.id), model }));
  const groups = [...Map.groupBy(read, ({ family }) => family)].map(([family, found]) => ({
    family: ModelIds.labelOf(family),
    models: orderBy(found, ["major", "minor"], ["desc", "desc"]).map(({ model }) => model),
  }));
  return {
    current: groups.flatMap(({ models: [newest] }) => (newest ? [newest] : [])),
    older: groups
      .map(({ family, models: [, ...rest] }) => ({ family, models: rest }))
      .filter((one) => one.models.length),
  };
};

const read = async (): Promise<ModelList> => {
  const answer = await Control.ask({ request: { subtype: "initialize" }, shape: Answer });
  const models = modelsOf(answer.models);
  if (!models.length) throw new Error("Claude Code listed no models");
  return listOf(models);
};

export const listed = async (): Promise<ModelList> => {
  const path = Host.installed();
  if (!path) throw new Error("claude is not installed");
  const { mtimeMs } = statSync(path);
  if (held?.path === path && held.mtimeMs === mtimeMs && Date.now() - held.at < HELD_MS) return held.list;
  const list = read();
  held = { path, mtimeMs, at: Date.now(), list };
  return list.catch((error: unknown) => {
    if (held?.list === list) held = undefined;
    throw error;
  });
};
