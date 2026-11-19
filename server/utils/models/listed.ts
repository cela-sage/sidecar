import { spawn } from "node:child_process";
import { statSync } from "node:fs";
import { tmpdir } from "node:os";
import { createInterface } from "node:readline";
import z from "zod";
import { Host } from "../../../lib/host/index.ts";
import { Json } from "../../../lib/json.ts";
import type { ModelList, SessionModel } from "../../../shared/types/models.ts";
import { ModelIds } from "../../../shared/utils/model-ids.ts";

const REQUEST_ID = "sidecar-models";
const NO_ANSWER = "Claude Code did not answer";
const ANSWER_MS = 20_000;
const HELD_MS = 5 * 60_000;

const Row = z.object({
  value: z.string(),
  resolvedModel: z.string(),
  displayName: z.string(),
  description: z.string().optional(),
});

type Row = z.output<typeof Row>;

const Answer = z.object({
  type: z.literal("control_response"),
  response: z.object({
    request_id: z.string(),
    error: z.string().optional(),
    response: z.object({ models: z.array(Row) }).optional(),
  }),
});

let held: { path: string; mtimeMs: number; at: number; list: Promise<ModelList> } | undefined;

const rowsOf = (path: string): Promise<Row[]> =>
  new Promise((resolve, reject) => {
    const child = spawn(
      path,
      [
        "--safe-mode",
        "-p",
        "--input-format",
        "stream-json",
        "--output-format",
        "stream-json",
        "--verbose",
        "--no-session-persistence",
      ],
      { cwd: tmpdir(), env: Host.env(), stdio: ["pipe", "pipe", "ignore"] },
    );
    const done = (settle: () => void): void => {
      clearTimeout(timer);
      child.kill();
      settle();
    };
    const timer = setTimeout(() => done(() => reject(new Error(NO_ANSWER))), ANSWER_MS);
    child.on("error", (error) => done(() => reject(error)));
    child.on("close", () => done(() => reject(new Error(NO_ANSWER))));
    child.stdin.on("error", () => undefined);
    createInterface({ input: child.stdout }).on("line", (line) => {
      const answer = Json.parse(Answer, line);
      if (answer?.response.request_id !== REQUEST_ID) return;
      const { error, response } = answer.response;
      done(() => (response ? resolve(response.models) : reject(new Error(error ?? NO_ANSWER))));
    });
    child.stdin.write(
      `${JSON.stringify({ type: "control_request", request_id: REQUEST_ID, request: { subtype: "initialize" } })}\n`,
    );
  });

// The default row names the model it resolves to, so that model's own row is the one the picker keeps.
const modelsOf = (rows: Row[]): SessionModel[] => {
  const models = new Map<string, SessionModel>();
  for (const { value, resolvedModel: id, displayName, description } of rows) {
    if (value === "default") continue;
    const before = models.get(id);
    const about = before?.about ?? (description || undefined);
    models.set(id, { id, name: before?.name ?? displayName, ...(about ? { about } : {}) });
  }
  return [...models.values()];
};

const listOf = (models: SessionModel[]): ModelList => {
  const families = new Map<string, { model: SessionModel; major: number; minor: number }[]>();
  for (const model of models) {
    const { family = "other", major = 0, minor = 0 } = ModelIds.parse(model.id) ?? {};
    families.set(family, [...(families.get(family) ?? []), { model, major, minor }]);
  }
  const groups = [...families].map(([family, found]) => ({
    family: ModelIds.labelOf(family),
    models: found.sort((a, b) => b.major - a.major || b.minor - a.minor).map(({ model }) => model),
  }));
  return {
    current: groups.flatMap(({ models: [newest] }) => (newest ? [newest] : [])),
    older: groups
      .map(({ family, models: [, ...rest] }) => ({ family, models: rest }))
      .filter((one) => one.models.length),
  };
};

const read = async (path: string): Promise<ModelList> => {
  const models = modelsOf(await rowsOf(path));
  if (!models.length) throw new Error("Claude Code listed no models");
  return listOf(models);
};

export const listed = async (): Promise<ModelList> => {
  const path = Host.installed();
  if (!path) throw new Error("claude is not installed");
  const { mtimeMs } = statSync(path);
  if (held?.path === path && held.mtimeMs === mtimeMs && Date.now() - held.at < HELD_MS) return held.list;
  const list = read(path);
  held = { path, mtimeMs, at: Date.now(), list };
  return list.catch((error: unknown) => {
    if (held?.list === list) held = undefined;
    throw error;
  });
};
