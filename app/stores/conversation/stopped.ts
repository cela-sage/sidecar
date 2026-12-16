import { useDebounceFn } from "@vueuse/core";
import z from "zod";
import { NotSent, type StoppedResult, type StoppedRow } from "~~/shared/types/conversation/stopped";
import type { StoppedBatch } from "~/utils/notice/cards";

const Result = z.object({
  key: z.string(),
  isSent: z.boolean(),
  why: z.enum(NotSent).optional(),
}) satisfies z.ZodType<StoppedResult>;

const KEPT_MS = 3000;
const SETTLE_MS = 400;

export const $stopped = defineStore(() => {
  const rows = ref<StoppedRow[]>([]);
  const isLoaded = ref(false);
  const batch = ref<StoppedBatch>();
  const answered = ref<Record<string, { at: number; result: StoppedResult }>>({});
  const failures = ref<Partial<Record<string, string>>>({});
  let timer: ReturnType<typeof setTimeout> | undefined;

  const load = async (): Promise<void> => {
    const got = await $fetch<StoppedRow[]>("/api/stopped").catch(() => undefined);
    isLoaded.value = true;
    if (!got) return;
    rows.value = got;
    const kept = batch.value;
    if (kept && !kept.isSending && Object.values(kept.results).some((one) => one.why === "failed")) {
      const open = kept.rows.filter((one) => got.some((now) => now.key === one.key));
      if (!open.length) batch.value = undefined;
    }
  };

  const hear = useDebounceFn(load, SETTLE_MS);

  // A Continue that failed keeps its sentence by conversation, for the stopped row to show under it.
  const sent = ({ key, at }: StoppedRow): Promise<StoppedResult> =>
    $notices()
      .answerFor({ id: Notices.stoppedId(key, at), reply: { pick: "Continue" }, schema: Result })
      .catch((error: unknown): StoppedResult => {
        failures.value = {
          ...failures.value,
          [key]: withNextStep(failReason(error) ?? "Could not send continue", "Press Continue again in a moment."),
        };
        return { key, isSent: false, why: "failed" };
      });

  const press = async (pressed: StoppedRow[]): Promise<void> => {
    if (!pressed.length || batch.value?.isSending) return;
    clearTimeout(timer);
    batch.value = { total: pressed.length, rows: pressed, results: {}, isSending: true };
    const got = await Promise.all(pressed.map(sent));
    const results = Object.fromEntries(got.map((one) => [one.key, one]));
    batch.value = { total: pressed.length, rows: pressed, results, isSending: false };
    answered.value = {
      ...answered.value,
      ...Object.fromEntries(
        pressed.flatMap((one) => (results[one.key] ? [[one.key, { at: one.at, result: results[one.key]! }]] : [])),
      ),
    };
    if (!got.some((one) => one.why === "failed")) timer = setTimeout(() => (batch.value = undefined), KEPT_MS);
    await load();
  };

  const clear = (): void => {
    clearTimeout(timer);
    batch.value = undefined;
  };

  return { answered, batch, clear, failures, hear, isLoaded, load, press, rows };
});
