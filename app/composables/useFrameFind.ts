import type { FindTarget } from "~/stores/find";
import type { FindRoot } from "~/utils/page-find";

// Electron has no find bar, so the island finds in the page itself.
export const useFrameFind = (roots: () => FindRoot[]): void => {
  const find = $find();
  const shown = useFaceShown();

  let hits: Range[] = [];
  let at = 0;
  let asked = "";

  const target: FindTarget = {
    clear: () => {
      hits = [];
      PageFind.paint({ ranges: [], roots: roots() });
    },
    focus: () => {
      const [root] = roots();
      if (root) PageFind.docOf(root).defaultView?.focus();
    },
    search: (query, { forward, fresh }) => {
      if (fresh || query !== asked) {
        hits = roots().flatMap((root) => PageFind.search(root, query));
        asked = query;
        at = 0;
      } else if (hits.length) at = (at + (forward ? 1 : -1) + hits.length) % hits.length;
      const active = hits[at];
      PageFind.paint({ active, ranges: hits, roots: roots() });
      if (active) PageFind.reveal(active);
      find.result = { active: active ? at + 1 : 0, matches: hits.length };
    },
    stop: () => PageFind.paint({ ranges: [], roots: roots() }),
  };

  let detach: (() => void) | undefined;
  watch(
    shown,
    (on) => {
      detach?.();
      detach = on ? find.attach(target) : undefined;
    },
    { immediate: true },
  );
  onScopeDispose(() => detach?.());
};
