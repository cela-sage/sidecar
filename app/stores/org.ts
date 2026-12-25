import { useLocalStorage } from "@vueuse/core";
import type { ProjectCreated } from "~~/server/utils/project/edit";
import type { OrgOrder } from "~/utils/org/seat";

export type OrgMoving = { kind: "project"; key: string } | { kind: "stream"; key: string; project: string };

export interface OrgAim {
  key: string;
  side: "before" | "after";
  from: OrgMoving;
  shown: string[];
}

export interface OrgTarget {
  target: OrgMoving;
  shown: string[];
}

const listOf = (one: OrgMoving): string => (one.kind === "project" ? "projects" : `streams:${one.project}`);

export const $orgOrder = defineStore(() => {
  const saved = useLocalStorage<OrgOrder>(
    "sc:org-order",
    { domains: {}, projects: [], streams: {} },
    { mergeDefaults: true },
  );
  const moving = ref<OrgMoving>();
  const aim = ref<OrgAim>();

  const lift = (event: DragEvent, what: OrgMoving): void => {
    event.dataTransfer?.setData("application/x-sidecar-org", what.key);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
    requestAnimationFrame(() => (moving.value = what));
  };

  const letGo = (): void => {
    moving.value = undefined;
    aim.value = undefined;
  };

  const aimAt = (event: DragEvent, { target, shown }: OrgTarget): void => {
    const from = moving.value;
    const el = event.currentTarget;
    if (!from || listOf(from) !== listOf(target) || !(el instanceof HTMLElement)) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
    if (target.key === from.key) return void (aim.value = undefined);
    const { top, height } = el.getBoundingClientRect();
    aim.value = { key: target.key, side: event.clientY < top + height / 2 ? "before" : "after", from, shown };
  };

  // Moving between a row's own children fires a leave too, so only leaving the target itself clears the line.
  const leave = (event: DragEvent): void => {
    const el = event.currentTarget;
    const into = event.relatedTarget;
    if (el instanceof Node && into instanceof Node && el.contains(into)) return;
    aim.value = undefined;
  };

  const save = (from: OrgMoving, ids: string[]): void => {
    saved.value =
      from.kind === "project"
        ? { ...saved.value, projects: ids }
        : { ...saved.value, streams: { ...saved.value.streams, [from.project]: ids } };
  };

  /** A new project stands in the order its chart was drawn in. */
  const begin = ({ domains, key }: ProjectCreated): void => {
    const { domains: before, streams } = saved.value;
    saved.value = {
      ...saved.value,
      domains: { ...before, [key]: domains.map(({ slug }) => slug) },
      streams: { ...streams, ...Object.fromEntries(domains.map(({ slug, teams }) => [slug, teams])) },
    };
  };

  const land = (event: DragEvent): void => {
    const was = aim.value;
    letGo();
    if (!was) return;
    event.preventDefault();
    event.stopPropagation();
    const { from, key, side, shown } = was;
    const others = shown.filter((one) => one !== from.key);
    const to = others.indexOf(key) + (side === "after" ? 1 : 0);
    const before = from.kind === "project" ? saved.value.projects : saved.value.streams[from.project];
    save(from, Order.placed({ shown, saved: before, id: from.key, to }));
  };

  const sideOf = (key: string): OrgAim["side"] | undefined => (aim.value?.key === key ? aim.value.side : undefined);

  return { aimAt, begin, land, leave, letGo, lift, moving, saved, sideOf };
});
