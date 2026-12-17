import type { FindTarget } from "~/stores/find";
import { type FindRoot, PageFind } from "~~/lib/web/page/find";

export const usePageFind = (roots: () => FindRoot[]): FindTarget => {
  const find = $find();
  let hits: Range[] = [];
  let at = 0;
  let asked = "";

  return {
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
};

// Electron has no find bar, so the island finds in the page itself.
export const useFrameFind = (target: () => FindTarget | undefined): void => {
  const find = $find();
  const shown = useFaceShown();

  const held: FindTarget = {
    clear: () => target()?.clear(),
    focus: () => target()?.focus(),
    search: (query, how) => target()?.search(query, how),
    stop: () => target()?.stop(),
  };

  let detach: (() => void) | undefined;
  watch(
    shown,
    (on) => {
      detach?.();
      detach = on ? find.attach(held) : undefined;
    },
    { immediate: true },
  );
  onScopeDispose(() => detach?.());
};
