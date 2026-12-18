import type { MaybeRefOrGetter, Ref } from "vue";
import { Json } from "~~/lib/json";
import { CanvasChange, type CanvasIndex, type CanvasPatch } from "~~/shared/types/canvas";

export interface CanvasView {
  editions: Ref<Record<string, number>>;
  failure: Ref<string | undefined>;
  index: Ref<CanvasIndex | undefined>;
  save: (patch: CanvasPatch) => Promise<void>;
}

export const useCanvas = (slug: MaybeRefOrGetter<string>): CanvasView => {
  const index = ref<CanvasIndex>();
  const failure = ref<string>();
  const editions = ref<Record<string, number>>({});
  let source: EventSource | undefined;

  const address = (): string => `/api/artifacts/${encodeURIComponent(toValue(slug))}/canvas`;

  const load = async (): Promise<void> => {
    const read = await $fetch<CanvasIndex>(address()).catch((error: unknown) => {
      failure.value = failLine(error, "This canvas could not be read");
      return undefined;
    });
    if (!read) return;
    index.value = read;
    failure.value = undefined;
  };

  const take = (message: MessageEvent<string>): void => {
    const change = Json.parse(CanvasChange, message.data);
    if (!change) return;
    if (!change.file) return void load();
    editions.value = { ...editions.value, [change.file]: (editions.value[change.file] ?? 0) + 1 };
  };

  const save = async (patch: CanvasPatch): Promise<void> => {
    const saved = await $fetch<CanvasIndex>(address(), { body: patch, method: "PATCH" }).catch((error: unknown) => {
      failure.value = failLine(error, "That change could not be saved");
      return undefined;
    });
    if (saved) index.value = saved;
  };

  watch(
    () => toValue(slug),
    () => {
      source?.close();
      index.value = undefined;
      editions.value = {};
      void load();
      source = Stream.open(`${address()}/stream`);
      source.addEventListener("changed", take);
      source.addEventListener("ready", () => {
        if (index.value) void load();
      });
    },
    { immediate: true },
  );
  onScopeDispose(() => source?.close());

  return { editions, failure, index, save };
};
