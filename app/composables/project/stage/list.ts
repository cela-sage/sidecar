export const scrolledIn = (scene: HTMLElement | undefined, domain: string): number =>
  scene?.querySelector(`[data-teams="${CSS.escape(domain)}"]`)?.scrollTop ?? 0;
