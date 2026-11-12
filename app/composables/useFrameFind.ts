import type { FindTarget } from "~/stores/find";

// Electron has no find bar, so the island finds in the page itself.
export const useFrameFind = (docs: () => Document[]): void => {
  const find = $find();
  const shown = useFaceShown();

  let hits: Range[] = [];
  let at = 0;
  let asked = "";

  const target: FindTarget = {
    clear: () => {
      hits = [];
      PageFind.paint({ docs: docs(), ranges: [] });
    },
    focus: () => docs()[0]?.defaultView?.focus(),
    search: (query, { forward, fresh }) => {
      if (fresh || query !== asked) {
        hits = docs().flatMap((doc) => PageFind.search(doc, query));
        asked = query;
        at = 0;
      } else if (hits.length) at = (at + (forward ? 1 : -1) + hits.length) % hits.length;
      const active = hits[at];
      PageFind.paint({ docs: docs(), ranges: hits, active });
      if (active) PageFind.reveal(active);
      find.result = { active: active ? at + 1 : 0, matches: hits.length };
    },
    stop: () => PageFind.paint({ docs: docs(), ranges: [] }),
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
