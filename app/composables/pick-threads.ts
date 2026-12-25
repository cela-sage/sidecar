import type { PickAnchor } from "~~/shared/types/pick";
import type { PickThreadRef } from "~~/shared/utils/pick-block";

export interface PickThreadsSaveOptions {
  anchors: Map<string, PickAnchor>;
  words: string;
}

export const usePickThreads = (): {
  save: (options: PickThreadsSaveOptions) => Promise<Map<string, PickThreadRef>>;
} => {
  const sidecar = $sidecar();
  const { run: review } = useAction(api.artifact.review);

  const save = async ({ anchors, words }: PickThreadsSaveOptions): Promise<Map<string, PickThreadRef>> => {
    const saved = new Map<string, PickThreadRef>();
    if (!words) return saved;
    for (const [id, anchor] of anchors) {
      const got = await review(anchor.slug, {
        action: "create",
        anchor: {
          label: anchor.label,
          page: anchor.page && Web.addressOf(anchor.page),
          quote: anchor.quote,
          sel: anchor.selector,
          text: anchor.block,
        },
        body: words,
      }).catch(() => undefined);
      if (!got?.thread) continue;
      saved.set(id, { n: got.thread.n, slug: anchor.slug });
      if (sidecar.artifact?.slug === anchor.slug) sidecar.artifact = { ...sidecar.artifact, threads: got.threads };
    }
    return saved;
  };

  return { save };
};
