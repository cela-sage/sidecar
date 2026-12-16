import type { ComputedRef, Ref } from "vue";
import type { AttachedFile } from "~~/shared/types/file";
import type { ComposerRoster } from "~/components/composer/input.vue";
import type { MaybeComputed } from "~/composables/conversation/list";
import type { ChannelPick } from "~/utils/channel/picker";
import type { MentionRow, Picking, Typed } from "~/utils/mentions";
import type { OrgConversation } from "~/utils/org/seat";
import type { TaskMeta } from "~/utils/workstream/look";

export interface MentionMenuOptions {
  typed: () => Typed;
  candidates: () => OrgConversation[];
  tickets: () => TaskMeta[];
  edit: (change: (from: Typed) => Typed) => void;
  attached?: () => AttachedFile[];
  roster?: () => ComposerRoster | undefined;
  isBlocked?: () => boolean;
  hasShell?: boolean;
}

export interface MentionMenu {
  choose: (row: ChannelPick | MentionRow) => void;
  cursor: Ref<number>;
  isRoster: ComputedRef<boolean>;
  menu: ComputedRef<{ label: string; none: string }>;
  onKey: (event: KeyboardEvent) => boolean;
  picking: MaybeComputed<Picking>;
  picks: ComputedRef<ChannelPick[]>;
  rows: ComputedRef<MentionRow[]>;
}

const STEPS: Partial<Record<string, number>> = { ArrowDown: 1, ArrowUp: -1 };

export const useMentionMenu = ({
  typed,
  candidates,
  tickets,
  edit,
  attached = () => [],
  roster = () => undefined,
  isBlocked = () => false,
  hasShell = true,
}: MentionMenuOptions): MentionMenu => {
  const task = $task();
  const cursor = ref(0);
  const isDismissed = ref(false);

  const picking = computed(() => {
    const hit = isDismissed.value ? undefined : Mentions.typing(typed(), hasShell);
    if (!hit || isBlocked()) return undefined;
    if (hit.symbol === "@" && attached().some((one) => one.name === hit.query)) return undefined;
    const isOffered =
      hit.symbol === "@" && roster()
        ? true
        : Mentions.canOffer(hit.symbol, { candidates: candidates(), tickets: tickets() });
    return isOffered ? hit : undefined;
  });
  const isRoster = computed(() => !!roster() && picking.value?.symbol === "@");
  const picks = computed(() => (picking.value && isRoster.value ? (roster()?.offer(picking.value.query) ?? []) : []));
  const rows = computed(() =>
    picking.value && !isRoster.value
      ? Mentions.rowsOf({ ...picking.value, candidates: candidates(), tickets: tickets(), projects: task.projects })
      : [],
  );
  const menu = computed(() => {
    const { label, thing } = Mentions.menus[picking.value?.symbol ?? "@"];
    return { label, none: `No ${isRoster.value ? "agent" : thing} matches ${picking.value?.query ?? ""}` };
  });
  const choices = computed(() => (isRoster.value ? picks.value.length : rows.value.length));

  const choose = (row: ChannelPick | MentionRow): void =>
    edit((from) => Mentions.put(from, "handle" in row ? row.handle : row.text));

  const pickAt = (at: number): void => {
    const row = picks.value[at] ?? rows.value[at];
    if (row) choose(row);
  };

  const onKey = (event: KeyboardEvent): boolean => {
    if (!picking.value) return false;
    const step = STEPS[event.key];
    if (step) cursor.value = Math.min(Math.max(cursor.value + step, 0), Math.max(choices.value - 1, 0));
    else if ((event.key === "Enter" || event.key === "Tab") && cursor.value < choices.value) pickAt(cursor.value);
    else if (event.key === "Escape") isDismissed.value = true;
    else return false;
    event.preventDefault();
    return true;
  };

  watch(
    () => typed().text,
    () => {
      isDismissed.value = false;
      cursor.value = 0;
    },
  );

  return { choose, cursor, isRoster, menu, onKey, picking, picks, rows };
};
