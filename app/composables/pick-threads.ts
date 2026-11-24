import type { ArtifactReviewReply } from "~~/shared/types/artifact";
import type { PickAnchor } from "~~/shared/types/pick";
import type { PickThreadRef } from "~~/shared/utils/pick-block";

export interface PickThreadsSaveOptions {
  anchors: Map<string, PickAnchor>;
  words: string;
}

export const usePickThreads = (): {
  save: (options: PickThreadsSaveOptions) => Promise<Map<string, PickThreadRef>>;
} => {
  const sc = useSidecar();

  const save = async ({ anchors, words }: PickThreadsSaveOptions): Promise<Map<string, PickThreadRef>> => {
    const saved = new Map<string, PickThreadRef>();
    if (!words) return saved;
    for (const [id, anchor] of anchors) {
      const got = await $fetch<ArtifactReviewReply>(`/api/artifacts/${anchor.slug}/review`, {
        body: {
          action: "create",
          anchor: {
            label: anchor.label,
            page: anchor.page && Web.addressOf(anchor.page),
            quote: anchor.quote,
            sel: anchor.selector,
            text: anchor.block,
          },
          body: words,
        },
        method: "POST",
      }).catch(() => undefined);
      if (!got?.thread) continue;
      saved.set(id, { n: got.thread.n, slug: anchor.slug });
      if (sc.artifact.value?.slug === anchor.slug) sc.artifact.value = { ...sc.artifact.value, threads: got.threads };
    }
    return saved;
  };

  return { save };
};
