export type HookPlace = "user" | "project" | "local";

export interface SettingsHook {
  id: string;
  event: string;
  matcher: string;
  command: string;
  place: HookPlace;
}

export interface HookList {
  hooks: SettingsHook[];
  file: string;
}
