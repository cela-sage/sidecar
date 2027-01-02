import type { CodeAt } from "~~/shared/api/code";
import type { CodeRef } from "~~/shared/types/code";
import { CodeKeys } from "~~/shared/utils/code";
import type { CodeLeft } from "~/types/code";

const NEW: CodeLeft = { tabs: [] };

export const $place = defineStore(() => {
  const front = $frontProject();
  const ticket = $ticket();
  const { code } = $saved();

  const project = computed(() => front.project?.key ?? "");
  const folders = computed(() => front.project?.folders ?? []);
  const folder = computed(
    () => folders.value.find((one) => one === code.folder[project.value]) ?? folders.value[0] ?? "",
  );
  const at = computed((): CodeAt | undefined =>
    folder.value ? { folder: folder.value, project: project.value } : undefined,
  );
  const key = computed(() => CodeKeys.of(project.value));
  const left = computed(() => code.left[folder.value] ?? NEW);

  const isOpen = computed(() => ticket.page === "code" && ticket.project === project.value);
  const isGitOpen = computed(() => $dock().isOpen && $dock().tool === "git");
  const isShown = computed(() => isOpen.value || isGitOpen.value);

  const keep = (next: Partial<CodeLeft>): void => {
    code.left = { ...code.left, [folder.value]: { ...left.value, ...next } };
  };

  const pick = (next: string, ref?: CodeRef): void => {
    code.folder = { ...code.folder, [project.value]: next };
    if (ref) keep({ isAll: false, ref });
  };

  const open = (): void => $nav().go({ kind: "code", project: project.value });

  return { at, folder, folders, isGitOpen, isOpen, isShown, keep, key, left, open, pick, project };
});
