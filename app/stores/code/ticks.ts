import { omit } from "es-toolkit";
import type { CodeCommitFile } from "~~/shared/types/code";
import type { GitBox, GitRows } from "~~/shared/types/git/change";
import type { ReviewFile } from "~~/shared/types/review";
import type { CodePart } from "~/utils/code";
import { $picked } from "./picked.ts";

/** A whole file left out is `true`, and one that goes in whole is not here. */
type Left = Record<string, CodePart | true>;

const NONE: GitRows = { new: [], old: [] };

/** What of the picked folder goes into the next commit, which is all of it until something is left out. */
export const $ticks = defineStore(() => {
  const picked = $picked();
  const kept = shallowRef<Record<string, Left>>({});

  const key = computed(() => `${picked.work?.tree?.path} ${picked.work?.sha}`);
  const left = computed(() => kept.value[key.value] ?? {});
  const keep = (next: Left): void => {
    kept.value = { ...kept.value, [key.value]: next };
  };

  const boxOf = (path: string): GitBox => {
    const one = left.value[path];
    if (!one) return "on";
    return one === true ? "off" : "mix";
  };

  const tickFiles = (paths: string[], isOn: boolean): void => {
    const rest = omit(left.value, paths);
    keep(isOn ? rest : { ...rest, ...Object.fromEntries(paths.map((path) => [path, true as const])) });
  };

  const outOf = (path: string, file: ReviewFile): GitRows => {
    const one = left.value[path];
    if (!one) return NONE;
    return one === true ? CodeTicks.allOf(file) : CodeTicks.carried(one, file);
  };

  const put = (path: string, part: CodePart): void => {
    const box = CodeTicks.stateOf(part);
    if (box === "mix") keep({ ...left.value, [path]: part });
    else tickFiles([path], box === "on");
  };

  const tickRows = (path: string, { file, isOn, rows }: { file: ReviewFile; isOn: boolean; rows: GitRows }): void =>
    put(path, { file, out: CodeTicks.ticked({ file, isOn, out: outOf(path, file), rows }) });

  // The server takes lines only for the text they were picked in, so they move to the one on screen as it changes.
  const follow = (path: string, file: ReviewFile): void => {
    const one = left.value[path];
    if (one && one !== true && one.file.hash !== file.hash) put(path, { file, out: outOf(path, file) });
  };

  const files = computed(() =>
    picked.files.flatMap(({ path }): CodeCommitFile[] => {
      const one = left.value[path];
      if (one === true) return [];
      const { file, out } = one ?? {};
      return [{ path, ...(file?.hash && out ? { part: { hash: file.hash, without: out } } : {}) }];
    }),
  );

  return { boxOf, files, follow, outOf, tickFiles, tickRows };
});
