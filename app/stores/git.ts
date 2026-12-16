import type {
  GitBox,
  GitChange,
  GitCommit,
  GitDiff,
  GitLanding,
  GitPanel,
  GitRepo,
  GitRows,
  GitScope,
  GitStep,
  GitTurnFile,
  GitTurnGroup,
  GitView,
  GitWorkChange,
} from "~~/shared/types/git";

export type ReviewTab = "ledger" | "git";
export type GitChip = "work" | "against" | "log" | "worktrees" | "compare";
export type GitZone = "commits" | "list" | "diff";
export type GitRollArm = { kind: "file" } | { kind: "hunk"; change: number };

export interface GitPick {
  scope: GitScope;
  path: string;
  from?: string;
}

export interface GitFilesGroup {
  kind: "files";
  id: GitScope;
  label: string;
  scope: GitScope;
  files: GitChange[];
}

export interface GitCommitsGroup {
  kind: "commits";
  id: "commits";
  label: string;
  total: number;
  commits: GitCommit[];
}

export type GitGroup = GitFilesGroup | GitCommitsGroup;

export interface GitHeld {
  id: string;
  panel: GitPanel;
  run: () => unknown;
  label?: string;
  tip?: string;
}

export interface GitHost {
  readonly repo: GitRepo | undefined;
  readonly held: GitHeld | undefined;
  chip: GitChip;
  arm: (next: GitHeld) => void;
  closeArms: () => void;
  post: (tail: string, payload?: object) => Promise<void>;
  refresh: () => Promise<void>;
  tried: <T>(asked: Promise<T>) => Promise<T | undefined>;
}

export interface GitRevs {
  rev?: string;
  to?: string;
}

export interface GitButton {
  label: string;
  tip: string;
  isOff: boolean;
}

export interface GitSecondButton extends GitButton {
  isPrimary: boolean;
  run: () => void;
}

export interface GitStepOptions {
  label: string;
  sub: string;
  command: string;
}

export const $git = defineStore(() => {
  const sc = useSidecar();
  const log = $gitLog();
  const branches = $gitBranches();
  const trees = $gitTrees();
  const tab = ref<ReviewTab>("ledger");
  const view = shallowRef<GitView>();
  const chip = ref<GitChip>("work");
  const picked = ref<GitPick>();
  const diff = shallowRef<GitDiff>();
  const zone = ref<GitZone>("list");
  const hunkAt = ref(0);
  const linesOf = ref<number>();
  const isArmed = ref(false);
  const pushArm = ref<"confirm" | "why">();
  const isPushArmed = computed(() => pushArm.value === "confirm");
  const rollArm = ref<GitRollArm>();
  const held = shallowRef<GitHeld>();
  const isFetching = ref(false);
  const subject = ref("");
  const body = ref("");
  const isAmend = ref(false);
  const isDrafting = ref(false);
  const hasDraft = ref(false);
  const isRecentOpen = ref(false);
  const isByTurn = ref(false);
  const turnGroups = shallowRef<GitTurnGroup[]>([]);
  let draftAbort: AbortController | undefined;
  let beforeAmend: { body: string; subject: string } | undefined;

  const urlOf = (tail = ""): string | undefined => {
    const key = sc.sessionKey.value;
    return key ? `/api/sessions/${encodeURIComponent(key)}/git${tail}` : undefined;
  };

  const repo = computed(() => (view.value?.kind === "repo" ? view.value : undefined));
  const workCount = computed(() => repo.value?.work.length ?? 0);
  const stagedCount = computed(() => repo.value?.work.filter((one) => one.box !== "off").length ?? 0);
  const isRunning = computed(() => repo.value?.landing?.phase === "running");
  const file = computed(() => (diff.value && "file" in diff.value ? diff.value.file : undefined));
  const pick = computed(() => (diff.value && "pick" in diff.value ? diff.value.pick : undefined));

  const groups = computed<GitGroup[]>(() => {
    if (chip.value === "log") {
      const files = log.card?.files;
      return files ? [{ files, id: "against", kind: "files", label: "Files", scope: "against" }] : [];
    }
    const against = chip.value === "compare" ? branches.compare : repo.value?.against;
    if ((chip.value !== "against" && chip.value !== "compare") || !against?.total) return [];
    return [
      { commits: against.commits, id: "commits", kind: "commits", label: "Commits", total: against.total },
      { files: against.files, id: "against", kind: "files", label: "Files", scope: "against" },
    ];
  });

  const listed = computed<GitChange[]>(() => {
    if (chip.value === "work") return repo.value?.work ?? [];
    const group = groups.value.find((one): one is GitFilesGroup => one.kind === "files");
    return group?.files ?? [];
  });

  const scopeNow = computed<GitScope>(() => (chip.value === "work" ? "work" : "against"));

  const current = computed<GitPick | undefined>(() => {
    const held = listed.value.find((one) => one.path === picked.value?.path && picked.value?.scope === scopeNow.value);
    const row = held ?? listed.value[0];
    return row && { from: row.from, path: row.path, scope: scopeNow.value };
  });

  const currentChange = computed<GitChange | undefined>(() =>
    listed.value.find((one) => one.path === current.value?.path),
  );

  const revsNow = computed<GitRevs>(() => {
    if (chip.value === "log") return { rev: log.card?.parent, to: log.card?.sha };
    if (chip.value === "compare") return { rev: branches.compare?.mergeBase, to: branches.compare?.rightSha };
    return chip.value === "against" ? { rev: repo.value?.against?.mergeBase } : {};
  });

  const loadTurns = async (): Promise<void> => {
    const url = urlOf("/turns");
    if (!url || !isByTurn.value) return;
    const got = await $fetch<GitTurnGroup[]>(url).catch(() => undefined);
    if (got) turnGroups.value = got;
  };

  const loadDiff = async (): Promise<void> => {
    const here = current.value;
    const url = urlOf("/diff");
    if (!here || !url) {
      diff.value = undefined;
      return;
    }
    const revs = revsNow.value;
    const got = await $fetch<GitDiff>(url, {
      query: { from: here.from, path: here.path, rev: revs.rev, scope: here.scope, to: revs.to },
    }).catch(() => undefined);
    const isStill =
      current.value?.path === here.path && current.value?.scope === here.scope && revs.to === revsNow.value.to;
    if (got && isStill && JSON.stringify(got) !== JSON.stringify(diff.value)) diff.value = got;
  };

  const refresh = async (): Promise<void> => {
    const key = sc.sessionKey.value;
    const url = urlOf();
    if (!url) {
      view.value = undefined;
      return;
    }
    const got = await $fetch<GitView>(url).catch(() => undefined);
    if (got && key === sc.sessionKey.value) view.value = got;
    await Promise.all([loadDiff(), loadTurns(), loadChip()]);
  };

  const loadChip = async (): Promise<void> => {
    const here = repo.value;
    if (chip.value === "log" && here) await log.refresh(`${here.sha}:${here.fetchedAt ?? 0}`);
    if (chip.value === "worktrees") await trees.load();
  };

  const heard = (key: string): void => {
    if (key === sc.sessionKey.value) void refresh();
  };

  const failure = ref<string>();
  const tried = async <T>(asked: Promise<T>): Promise<T | undefined> => {
    failure.value = undefined;
    try {
      return await asked;
    } catch (error) {
      failure.value = failLine(error, "The sidecar could not reach its server. Try again once the sidecar is back.");
      return undefined;
    }
  };

  const post = async (tail: string, payload?: object): Promise<void> => {
    const url = urlOf(tail);
    if (!url) return;
    await tried($fetch<unknown>(url, { body: payload, method: "POST" }));
    await refresh();
  };

  const stageFiles = (rows: GitChange[], isOn: boolean): Promise<void> =>
    post("/stage", { isOn, paths: rows.flatMap((one) => (one.from ? [one.path, one.from] : [one.path])) });

  const stageRows = (rows: GitRows, isOn: boolean): Promise<void> => {
    const here = current.value;
    const stamp = pick.value?.stamp;
    if (!here || !stamp) return Promise.resolve();
    return post("/stage", { from: here.from, isOn, path: here.path, rows, stamp });
  };

  const toggleTurn = (group: GitTurnGroup, file?: GitTurnFile): Promise<void> => {
    const box = file?.box ?? group.box;
    return post("/stage", { isOn: box !== "on", path: file?.path, turn: group.turn });
  };

  const setByTurn = (isOn: boolean): void => {
    isByTurn.value = isOn;
    void loadTurns();
  };

  const toggleFile = (row: GitWorkChange): Promise<void> => stageFiles([row], row.box !== "on");

  const toggleFiles = (rows: GitWorkChange[], box: GitBox): Promise<void> => stageFiles(rows, box !== "on");

  const toggleHunk = (change: number): Promise<void> => {
    const hunk = file.value?.changes[change];
    if (!hunk || !pick.value) return Promise.resolve();
    const rows = GitPicks.rowsOf(hunk);
    return stageRows(GitPicks.linesOf(rows), GitPicks.stateOf(rows, pick.value.staged) !== "on");
  };

  const toggleRow = (change: number, index: number): Promise<void> => {
    const hunk = file.value?.changes[change];
    const row = hunk && GitPicks.rowsOf(hunk)[index];
    if (!row || !pick.value) return Promise.resolve();
    return stageRows(GitPicks.linesOf([row]), !GitPicks.isRowOn(row, pick.value.staged));
  };

  const closeArms = (): void => {
    isArmed.value = false;
    pushArm.value = undefined;
    rollArm.value = undefined;
    held.value = undefined;
  };

  const arm = (next: GitHeld): void => {
    closeArms();
    held.value = next;
  };

  const showPushBlock = (): void => {
    const isUp = pushArm.value === "why";
    closeArms();
    if (!isUp) pushArm.value = "why";
  };

  const press = async (): Promise<void> => {
    if (held.value?.label) {
      await held.value.run();
      return;
    }
    const here = repo.value;
    const url = urlOf("/land");
    if (!here?.plan || here.plan.isOff || isRunning.value || !url) return;
    if (here.plan.armedLabel && !isArmed.value) {
      closeArms();
      isArmed.value = true;
      return;
    }
    closeArms();
    await tried($fetch<GitLanding>(url, { body: { head: here.sha }, method: "POST" }));
    await refresh();
  };

  const closePanel = async (): Promise<void> => {
    if (isArmed.value || pushArm.value || rollArm.value || held.value) return closeArms();
    const url = urlOf("/land");
    if (!url || isRunning.value) return;
    await tried($fetch<unknown>(url, { method: "DELETE" }));
    await refresh();
  };

  const fetchOrigin = async (): Promise<void> => {
    const url = urlOf("/fetch");
    if (!url || isFetching.value) return;
    isFetching.value = true;
    await tried($fetch<unknown>(url, { method: "POST" }));
    isFetching.value = false;
    await refresh();
  };

  const canCommit = computed(() => !!subject.value.trim() && (stagedCount.value > 0 || isAmend.value));

  const commit = async (isPush: boolean): Promise<void> => {
    const here = repo.value;
    const url = urlOf("/commit");
    const pushPlan = here?.commitPush;
    if (isPush && pushPlan?.kind === "blocked") return showPushBlock();
    if (!here?.tree || !url || !canCommit.value || isRunning.value) return;
    if (isPush && pushPlan?.kind === "open" && pushPlan.armedLabel && !isPushArmed.value) {
      closeArms();
      pushArm.value = "confirm";
      return;
    }
    closeArms();
    await tried(
      $fetch<GitLanding>(url, {
        body: {
          body: body.value,
          head: here.sha,
          isAmend: isAmend.value,
          isPush,
          subject: subject.value,
          tree: here.tree,
        },
        method: "POST",
      }),
    );
    await refresh();
  };

  const toggleAmend = async (): Promise<void> => {
    const last = repo.value?.last;
    if (!last) return;
    if (isAmend.value) {
      isAmend.value = false;
      subject.value = beforeAmend?.subject ?? "";
      body.value = beforeAmend?.body ?? "";
      return;
    }
    if (last.remotes.length) return post("/amend");
    beforeAmend = { body: body.value, subject: subject.value };
    isAmend.value = true;
    subject.value = last.subject;
    body.value = last.body;
  };

  const draft = async (): Promise<{ body: string; subject: string } | undefined> => {
    const url = urlOf("/draft");
    if (!url || !stagedCount.value || isDrafting.value) return undefined;
    isDrafting.value = true;
    draftAbort = new AbortController();
    const touched = isByTurn.value ? turnGroups.value.filter((one) => one.box !== "off") : [];
    const [only] = touched;
    const asked = $fetch<{ body: string; subject: string }>(url, {
      body: { turn: touched.length === 1 && only?.turn ? only.turn : undefined },
      method: "POST",
      signal: draftAbort.signal,
    });
    const got = await tried(asked);
    if (draftAbort.signal.aborted) failure.value = undefined;
    isDrafting.value = false;
    hasDraft.value = !!got;
    return got;
  };

  const stopDraft = (): void => draftAbort?.abort();

  const undoRollback = (): Promise<void> => post("/undo");

  const undoCommit = async (): Promise<void> => {
    const here = repo.value;
    const url = urlOf("/undo-commit");
    if (!here || !url) return;
    const message = await tried(
      $fetch<{ body: string; subject: string }>(url, {
        body: { head: here.sha },
        method: "POST",
      }),
    );
    if (message) {
      subject.value = message.subject;
      body.value = message.body;
    }
    await refresh();
  };

  const undoLast = (): Promise<void> => (repo.value?.landing?.undoKind === "commit" ? undoCommit() : undoRollback());

  const armRollFile = (): void => {
    closeArms();
    rollArm.value = { kind: "file" };
  };

  const rollback = async (): Promise<void> => {
    const arm = rollArm.value;
    const here = current.value;
    const stamp = pick.value?.stamp;
    if (!arm || !here) return;
    closeArms();
    if (arm.kind === "file") return post("/rollback", { from: here.from, path: here.path });
    if (stamp) await post("/rollback", { from: here.from, hunk: { change: arm.change, stamp }, path: here.path });
  };

  const pressRollFile = (): void => {
    if (rollArm.value?.kind === "file") void rollback();
    else armRollFile();
  };

  const pickRow = (row: GitChange, scope: GitScope): void => {
    closeArms();
    zone.value = "list";
    picked.value = { from: row.from, path: row.path, scope };
  };

  const rollRow = (row: GitChange): void => {
    if (current.value?.path === row.path) return pressRollFile();
    pickRow(row, "work");
    armRollFile();
  };

  const ordered = computed<GitChange[]>(() => {
    const root = repo.value?.root ?? "";
    const byPath = new Map(listed.value.map((one) => [`${root}/${one.path}`, one]));
    const tree = Tree.fromPaths([...byPath.keys()]);
    if (!tree) return [];
    const out: GitChange[] = [];
    const walk = (dir: string): void => {
      for (const entry of tree.children.get(dir) ?? []) {
        if (entry.kind === "dir") walk(entry.path);
        else {
          const row = byPath.get(entry.path);
          if (row) out.push(row);
        }
      }
    };
    walk(tree.root);
    return out;
  });

  const moveRow = (by: number): void => {
    const rows = ordered.value;
    const at = rows.findIndex((one) => one.path === current.value?.path);
    const row = rows[Math.min(Math.max(at + by, 0), rows.length - 1)];
    if (row) pickRow(row, scopeNow.value);
  };

  const move = (by: number): void => {
    if (chip.value === "worktrees") return trees.move(by);
    if (zone.value === "commits") return log.move(by);
    return zone.value === "diff" ? moveHunk(by) : moveRow(by);
  };

  const goRight = (): void => {
    if (zone.value === "commits") {
      if (listed.value.length) zone.value = "list";
      return;
    }
    enterDiff();
  };

  const goLeft = (): void => {
    zone.value = chip.value === "log" && zone.value === "list" ? "commits" : "list";
  };

  const moveHunk = (by: number): void => {
    const count = file.value?.changes.length ?? 0;
    if (count) hunkAt.value = Math.min(Math.max(hunkAt.value + by, 0), count - 1);
  };

  const enterDiff = (): void => {
    if (file.value?.changes.length && pick.value && !pick.value.isWhole) zone.value = "diff";
  };

  const toggleCurrent = (): void => {
    if (zone.value === "diff") {
      void toggleHunk(hunkAt.value);
      return;
    }
    const row = repo.value?.work.find((one) => one.path === current.value?.path);
    if (row) void toggleFile(row);
  };

  const toggleAll = (): void => {
    const rows = repo.value?.work ?? [];
    if (rows.length) void toggleFiles(rows, GitBoxes.ofAll(rows));
  };

  const toggleLines = (): void => {
    if (zone.value === "diff") linesOf.value = linesOf.value === hunkAt.value ? undefined : hunkAt.value;
  };

  const rollKey = (): void => {
    if (zone.value === "diff") return pressRollHunk(hunkAt.value);
    const row = currentChange.value;
    if (row && chip.value === "work") rollRow(row);
  };

  const pressRollHunk = (change: number): void => {
    if (rollArm.value?.kind === "hunk" && rollArm.value.change === change) void rollback();
    else {
      closeArms();
      rollArm.value = { change, kind: "hunk" };
    }
  };

  const step = ({ label, sub, command }: GitStepOptions): GitStep => ({ command, label, mark: "todo", sub });

  const rollPanel = computed<GitPanel | undefined>(() => {
    const arm = rollArm.value;
    const here = current.value;
    if (!arm || !here) return undefined;
    const KEPT = "The sidecar keeps the text, so Undo brings it back.";
    if (arm.kind === "hunk") {
      const hunk = file.value?.changes[arm.change];
      const others = (file.value?.changes.length ?? 1) - 1;
      const where = hunk ? GitPicks.whereOf(hunk) : { place: "", subject: "" };
      return {
        intro: `${where.subject} back to what HEAD has, and ${others === 1 ? "the other hunk stays" : `the other ${others} hunks stay`} as they are. ${KEPT}`,
        meta: where.place,
        steps: [step({ label: "Reverse the hunk", sub: "this hunk only", command: pick.value?.hunkCommand ?? "" })],
        title: `Roll back 1 hunk of ${here.path}`,
      };
    }
    const command = diff.value?.restoreCommand ?? "";
    if (currentChange.value?.kind === "U") {
      return {
        intro: `It has no version in HEAD to go back to, so rolling it back deletes it. ${KEPT}`,
        meta: "git has never seen it",
        steps: [step({ label: "Delete the file", sub: "untracked", command })],
        title: `Delete ${here.path}`,
      };
    }
    const counts = file.value && Review.counts(file.value);
    return {
      intro: `${counts ? `${counts.added} added and ${counts.removed} removed lines go` : "Its changes go"} from the working tree, and what is staged in this file goes with them. ${KEPT}`,
      meta: `back to HEAD at ${repo.value?.shortHead ?? ""}`,
      steps: [step({ label: "Go back to HEAD", sub: "the whole file", command })],
      title: `Roll back ${here.path}`,
    };
  });

  const panel = computed<GitPanel | undefined>(() => {
    if (held.value) return held.value.panel;
    if (rollArm.value) return rollPanel.value;
    if (pushArm.value) return repo.value?.commitPush?.panel;
    return isArmed.value ? repo.value?.plan?.panel : repo.value?.landing;
  });

  const button = computed<GitButton | undefined>(() => {
    if (held.value?.label) return { isOff: false, label: held.value.label, tip: held.value.tip ?? "" };
    const plan = repo.value?.plan;
    if (!plan) return undefined;
    if (isRunning.value) return { isOff: true, label: "Pushing", tip: "" };
    if (plan.isOff) return { isOff: true, label: plan.label, tip: "" };
    if (isArmed.value && plan.armedLabel) {
      return { isOff: false, label: plan.armedLabel, tip: "Press again to push · esc cancels" };
    }
    return { isOff: false, label: plan.label, tip: repo.value?.landing?.retryTip ?? plan.tip };
  });

  const NEEDS_STAGE = "Check a file or a hunk first";
  const NEEDS_SUBJECT = "Write a subject first";

  const commitLabel = computed(() => {
    if (isAmend.value) return "Amend";
    return stagedCount.value && repo.value?.commitPush?.kind === "blocked" ? "Commit alone" : "Commit";
  });

  const commitButton = computed<GitButton>(() => {
    if (isRunning.value) return { isOff: true, label: isAmend.value ? "Amending" : "Committing", tip: "" };
    const label = commitLabel.value;
    if (!stagedCount.value && !isAmend.value) return { isOff: true, label, tip: NEEDS_STAGE };
    if (!subject.value.trim()) return { isOff: true, label, tip: NEEDS_SUBJECT };
    return {
      isOff: false,
      label,
      tip: isAmend.value ? `Amend ${repo.value?.last?.short ?? ""} · ⌘↵` : `${label} · ⌘↵`,
    };
  });

  const secondButton = computed<GitSecondButton | undefined>(() => {
    if (isAmend.value) return undefined;
    const pushPlan = repo.value?.commitPush;
    if (isPushArmed.value && pushPlan?.kind === "open" && pushPlan.armedLabel) {
      return {
        isOff: false,
        isPrimary: true,
        label: pushPlan.armedLabel,
        run: () => void commit(true),
        tip: "Press again to run · esc cancels",
      };
    }
    if (stagedCount.value) {
      if (!pushPlan) return undefined;
      if (pushPlan.kind === "blocked") {
        return {
          isOff: isRunning.value,
          isPrimary: false,
          label: pushPlan.label,
          run: showPushBlock,
          tip: `${pushPlan.why} · press to see why`,
        };
      }
      const hasSubject = !!subject.value.trim();
      return {
        isOff: !hasSubject || isRunning.value,
        isPrimary: false,
        label: "Commit and push",
        run: () => void commit(true),
        tip: hasSubject ? "Commit, then push, with one confirm · ⇧⌘↵" : NEEDS_SUBJECT,
      };
    }
    const plan = button.value;
    return plan && { ...plan, isPrimary: true, run: () => void press() };
  });

  const capLine = computed<{ k: string; v: string }>(() => {
    const here = repo.value;
    const count = stagedCount.value;
    const files = `${count} ${count === 1 ? "file" : "files"}`;
    if (isAmend.value)
      return {
        k: "amends",
        v: `${here?.last?.short ?? ""} on ${here?.label ?? ""} · ${count} more ${count === 1 ? "file" : "files"}`,
      };
    if (here?.isDetached) return { k: "commits to", v: "a detached HEAD, so no branch holds it" };
    const touched = isByTurn.value ? turnGroups.value.filter((one) => one.box !== "off") : [];
    const [group] = touched;
    if (touched.length === 1 && group?.turn) {
      return { k: "commits to", v: `${here?.label ?? ""} · turn ${group.turn} · ${files}` };
    }
    return { k: "commits to", v: `${here?.label ?? ""} · ${count ? files : "nothing staged"}` };
  });

  const amendTip = computed(() => {
    const last = repo.value?.last;
    if (!last) return "";
    return last.remotes.length
      ? `${last.short} is on ${last.remotes[0]}, so it can't be amended · press to see why`
      : `Amend ${last.short}, it is not on a remote yet · ⌥⌘A`;
  });

  watch(chip, (next) => {
    closeArms();
    zone.value = next === "log" ? "commits" : "list";
    void loadDiff();
    void loadChip();
  });
  watch(
    () => log.card?.sha,
    () => void loadDiff(),
  );
  watch(
    () => branches.compare?.rightSha,
    () => void loadDiff(),
  );
  watch(
    () => [log.isBlame, current.value?.path, revsNow.value.to, chip.value, repo.value?.sha] as const,
    ([isOn, path]) => {
      if (!isOn || !path || !current.value) {
        log.blameLines = [];
        return;
      }
      const rev = chip.value === "work" ? undefined : (revsNow.value.to ?? repo.value?.sha);
      void log.loadBlame({ path, rev });
    },
  );
  watch(
    () => repo.value?.commitPush?.kind,
    () => {
      pushArm.value = undefined;
    },
  );
  watch(picked, () => {
    hunkAt.value = 0;
    linesOf.value = undefined;
    void loadDiff();
  });
  let clearedFor: string | undefined;
  watch(
    () => repo.value?.landing,
    (landing) => {
      const first = landing?.steps[0];
      if (first?.label !== "Commit" || first.mark !== "done" || clearedFor === landing?.id) return;
      clearedFor = landing?.id;
      subject.value = "";
      body.value = "";
      isAmend.value = false;
      hasDraft.value = false;
    },
  );
  watch(
    () => sc.sessionKey.value,
    () => {
      view.value = undefined;
      picked.value = undefined;
      diff.value = undefined;
      closeArms();
      chip.value = "work";
      subject.value = "";
      body.value = "";
      isAmend.value = false;
      hasDraft.value = false;
      void refresh();
    },
    { immediate: true },
  );

  return {
    amendTip,
    arm,
    body,
    button,
    canCommit,
    capLine,
    chip,
    closeArms,
    closePanel,
    commit,
    commitButton,
    current,
    currentChange,
    diff,
    draft,
    fetchOrigin,
    file,
    goLeft,
    goRight,
    groups,
    hasDraft,
    heard,
    held,
    hunkAt,
    isAmend,
    isArmed,
    isByTurn,
    isDrafting,
    isFetching,
    isPushArmed,
    isRecentOpen,
    isRunning,
    linesOf,
    listed,
    move,
    panel,
    pick,
    picked,
    post,
    press,
    pressRollFile,
    pressRollHunk,
    refresh,
    repo,
    rollArm,
    secondButton,
    setByTurn,
    stagedCount,
    stopDraft,
    subject,
    tab,
    failure,
    tried,
    enterDiff,
    moveHunk,
    moveRow,
    pickRow,
    rollKey,
    rollRow,
    toggleAll,
    toggleAmend,
    toggleCurrent,
    toggleFile,
    toggleFiles,
    toggleHunk,
    toggleLines,
    toggleRow,
    toggleTurn,
    turnGroups,
    undoCommit,
    undoLast,
    undoRollback,
    view,
    workCount,
    zone,
  };
});

export const useGitHost = (): GitHost => $git();
