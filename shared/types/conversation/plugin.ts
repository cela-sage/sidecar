export const PLUGIN_SCOPES = ["user", "project", "local"] as const;

export const PLUGIN_ID = /^[a-zA-Z0-9][\w.-]*@[a-zA-Z0-9][\w.-]*$/;

export type PluginScope = (typeof PLUGIN_SCOPES)[number];

export interface InstalledPlugin {
  id: string;
  name: string;
  from: string;
  version?: string;
  scope?: PluginScope;
  isEnabled: boolean;
  isLocked: boolean;
  folder?: string;
}

export interface PluginOffer {
  id: string;
  name: string;
  description: string;
  installs?: number;
}

export interface PluginList {
  installed: InstalledPlugin[];
  available: PluginOffer[];
  scopes: PluginScope[];
}

export interface PluginAdds {
  kind: string;
  items: string;
}

export type PluginAct = "install" | "update" | "uninstall" | "enable" | "disable";

export interface PluginDone {
  version?: string;
  oldVersion?: string;
}
