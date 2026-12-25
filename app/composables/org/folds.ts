import { createSharedComposable } from "@vueuse/core";

export interface OrgFolds {
  isOpen: (key: string, fallback?: boolean) => boolean;
  toggle: (key: string, now: boolean) => void;
}

export const useOrgFolds = createSharedComposable((): OrgFolds => {
  const saved = $saved();

  const isOpen = (key: string, fallback = false): boolean => saved.org.folds[key] ?? fallback;

  const toggle = (key: string, now: boolean): void => {
    saved.org.folds = { ...saved.org.folds, [key]: !now };
  };

  return { isOpen, toggle };
});
