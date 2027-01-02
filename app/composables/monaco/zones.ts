import type * as MonacoApi from "monaco-editor";
import { SideZones } from "~/utils/monaco/side-zones";

export interface ZoneHost {
  host: HTMLElement;
  id: string;
}

export interface ZoneHosts {
  hosts: ShallowRef<ZoneHost[]>;
  sync: (rows: ZoneRow[]) => void;
  zones: SideZones;
}

export interface ZoneHostsOptions {
  api: typeof MonacoApi;
  editor: MonacoApi.editor.ICodeEditor;
  surface: string;
}

export interface ZoneRow {
  afterLine: number;
  id: string;
}

/** A place under a line for each thing that stands there, as tall as what is drawn in it. */
export const useZoneHosts = ({ api, editor, surface }: ZoneHostsOptions): ZoneHosts => {
  const zones = SideZones.attach({ api, editor });
  const hosts = shallowRef<ZoneHost[]>([]);
  const lines = new Map<string, number>();
  const sizes = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const id = entry.target instanceof HTMLElement ? entry.target.dataset.sideZone : undefined;
      if (id) zones.fit(id, Math.ceil(entry.borderBoxSize[0]?.blockSize ?? 0));
    }
  });

  const open = ({ afterLine, id }: ZoneRow): ZoneHost => {
    const host = document.createElement("div");
    host.className = "side-zone";
    host.dataset.sideZone = id;
    host.dataset.surface = surface;
    zones.place({ afterLine, host, id });
    sizes.observe(host);
    return { host, id };
  };

  const close = ({ host, id }: ZoneHost): void => {
    sizes.unobserve(host);
    zones.remove(id);
    lines.delete(id);
  };

  const sync = (rows: ZoneRow[]): void => {
    const kept = new Map(hosts.value.map((one) => [one.id, one]));
    hosts.value = rows.map((row) => {
      const had = kept.get(row.id);
      if (had && lines.get(row.id) !== row.afterLine) zones.move(row.id, row.afterLine);
      kept.delete(row.id);
      lines.set(row.id, row.afterLine);
      return had ?? open(row);
    });
    for (const gone of kept.values()) close(gone);
  };

  onBeforeUnmount(() => {
    sizes.disconnect();
    zones.dispose();
  });

  return { hosts, sync, zones };
};
