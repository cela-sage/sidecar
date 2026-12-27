import type { DockTab } from "../types/dock.ts";

const PROMPTS = /^-?(bash|fish|sh|zsh)$/;

const isAtPrompt = ({ title }: DockTab): boolean => PROMPTS.test(title);

const isBusy = (tab: DockTab): boolean =>
  tab.kind === "run" ? tab.status === "running" : tab.kind === "shell" && !isAtPrompt(tab);

export const DockWork = { isAtPrompt, isBusy };
