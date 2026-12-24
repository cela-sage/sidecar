import type { ComputedRef, Ref } from "vue";
import type { Maybe, MaybeComputed } from "~/composables/conversation/list";
import type { BaselineOrigin, FileDiff, FileVersion, VersionContent } from "~~/shared/types/version";
import type { UseApiOptions } from "~/composables/api/read";

export interface ReadVersions {
  at: Maybe<number>;
  baseline: MaybeComputed<BaselineOrigin>;
  content: Maybe<VersionContent>;
  diffState: MaybeComputed<DiffState>;
  head: MaybeComputed<FileVersion>;
  list: ComputedRef<FileVersion[]>;
  reading: Ref<boolean>;
  skipped: MaybeComputed<string>;
  unreachable: Ref<boolean>;
}

export interface VersionsInput {
  path: Maybe<string>;
  sessionKey: Maybe<string>;
  // True for a markdown artifact: a non-creation version reads as a diff of that turn, not the whole file.
  diffable?: MaybeComputed<boolean>;
}

/** `at` unset means the file as it sits on disk, which is what Latest returns you to. */
// The version at turn-1 is whatever preceded this turn, not literally turn-1; versionAt walks back to it.
export const useReadVersions = ({ path, sessionKey, diffable }: VersionsInput): ReadVersions => {
  const at = ref<number>();
  const { data: found, status } = useApi(
    () => (sessionKey.value && path.value ? api.version.list(sessionKey.value, path.value) : undefined),
    { resets: true, watch: [sessionKey, path] },
  );
  const unreachable = computed(() => status.value === "error");

  const file = computed(() => found.value?.files.find((one) => one.path === path.value));
  const baseline = computed(() => file.value?.baseline);
  const list = computed<FileVersion[]>(() => file.value?.versions ?? []);
  const head = computed(() => list.value.at(-1));
  const skipped = computed(() => file.value?.skipped);
  const diffState = computed<DiffState | undefined>(() =>
    diff.value
      ? Diff.read({
          file: {
            path: path.value || "",
            baseline: baseline.value ?? "unknown",
            versions: list.value,
            skipped: skipped.value,
          },
          to: diff.value.to,
          diff: diff.value,
        })
      : undefined,
  );

  watch([sessionKey, path], () => {
    at.value = undefined;
  });

  const isDiffed = (turn: number): boolean =>
    !!diffable?.value && !list.value.find((version) => version.turn === turn)?.created;

  const pick: UseApiOptions = { immediate: false, resets: true, watch: [at, sessionKey, path] };
  const { data: content, isPending: isReadingContent } = useApi(() => {
    const [turn, key, one] = [at.value, sessionKey.value, path.value];
    if (!turn || !key || !one || isDiffed(turn)) return undefined;
    return api.version
      .read(key, { path: one, turn })
      .catch((): VersionContent => ({ path: one, turn, found: false, reason: "store-failed" }));
  }, pick);
  const { data: diff, isPending: isReadingDiff } = useApi(() => {
    const [turn, key, one] = [at.value, sessionKey.value, path.value];
    if (!turn || !key || !one || !isDiffed(turn)) return undefined;
    const span = { from: turn - 1, path: one, to: turn };
    return api.version.diff(key, span).catch((): FileDiff => ({ ...span, computed: false, reason: "store-failed" }));
  }, pick);
  const reading = computed(() => isReadingContent.value || isReadingDiff.value);

  return { at, baseline, content, diffState, head, list, reading, skipped, unreachable };
};
