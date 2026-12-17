import z, { type ZodType } from "zod";
import type { ConfigChange, ConfigList, ConfigRow, ConfigValue } from "../../../../shared/types/conversation/config.ts";
import { Asked } from "../../question/record.ts";

interface ConfigSet {
  key: string;
  value: ConfigValue;
}

const Value: ZodType<ConfigValue> = z.union([z.boolean(), z.string(), z.number(), z.array(z.string())]);

const Row: ZodType<ConfigRow> = z.object({
  key: z.string(),
  label: z.string(),
  description: z.string().optional(),
  kind: z.enum(["boolean", "choice", "text", "number"]),
  value: Value,
  options: z.array(z.string()).optional(),
  isLocked: z.boolean(),
});

const Rows = z.object({ rows: z.array(Row) });

const Change: ZodType<ConfigChange> = z.union([z.object({ deny: z.string() }), z.object({ value: Value })]);

const list = async (key: string): Promise<ConfigList> => {
  const { isReached, answer } = await Asked.session({ key, name: "sidecar-config-list", schema: Rows });
  if (!isReached) return { state: "offline" };
  return answer ? { state: "read", rows: answer.rows } : { state: "older" };
};

const set = async (key: string, change: ConfigSet): Promise<ConfigChange> => {
  const { answer } = await Asked.session({
    key,
    name: "sidecar-config-set",
    args: JSON.stringify(change),
    schema: Change,
  });
  return answer ?? { deny: "This conversation did not answer" };
};

export const Config = { list, set };
