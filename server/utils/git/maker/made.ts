import { homedir } from "node:os";
import { resolve } from "node:path";
import { maxBy, pick, uniq } from "es-toolkit";
import { nearestDir } from "../../../../lib/file.ts";
import { Git } from "../../../../lib/git.ts";
import { Shell } from "../../../../lib/shell.ts";
import type { CommitCall } from "./call.ts";
import type { Commit } from "./note.ts";

export interface MadeCommit extends Commit {
  isGuess: boolean;
}

export interface Made {
  commits: MadeCommit[];
  dir: string;
  tip?: string;
}

interface Step extends Commit {
  act: string;
  movedAt: number;
}

interface Steps {
  readAt: number;
  steps: Promise<Step[]>;
}

interface StepsAsked {
  dir: string;
  isGone: boolean;
  to: number;
}

export type MadeReader = (call: CommitCall) => Promise<Made[]>;

const FORMAT = "%H%x1f%at%x1f%s%x1f%gd%x1f%gs";
const MOST_STEPS = 5000;
const PRINTED = /^\[[^\]\n]*\b([0-9a-f]{7,40})\] /gm;
const WRITES = /^(?:am|cherry-pick|commit|merge|pull|rebase|revert)\b(?!.*(?:\(start\)|Fast-forward))/;

const stepsIn = (raw = ""): Step[] =>
  raw
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [sha = "", at = "", subject = "", moved = "", act = ""] = line.split("\x1f");
      const movedAt = Number(/\{(\d+)\}/.exec(moved)?.[1] ?? 0) * 1000;
      return { act, authoredAt: Number(at) * 1000, movedAt, sha, subject };
    });

const placeOf = (word: string): string => word.replace(/^(?:~|\$HOME|\$\{HOME\})(?=\/|$)/, homedir());

const dirsOf = ({ command, cwd }: CommitCall): string[] => {
  const dirs: string[] = [];
  let here = cwd;
  for (const [first = "", ...rest] of Shell.commandsOf(command)) {
    const [name, [flag, dir]] = [first.replace(/^[({]+/, ""), rest];
    if (name === "cd" && flag) here = resolve(here, placeOf(flag));
    else if (name === "git") dirs.push(flag === "-C" && dir ? resolve(here, placeOf(dir)) : here);
  }
  return dirs.length ? uniq(dirs) : [cwd];
};

const printedIn = async (dir: string, { printed }: CommitCall): Promise<Step[]> => {
  const shas = [...printed.matchAll(PRINTED)].flatMap(([, sha]) => sha ?? []);
  if (!shas.length) return [];
  return stepsIn(await Git.ask(dir, "log", "--no-walk=unsorted", "--ignore-missing", `--format=${FORMAT}`, ...shas));
};

// A checkout that is gone took its own record with it, so its commits are looked for on every branch the repo has left.
const stepsOf = async (dir: string, isGone: boolean): Promise<Step[]> => {
  const walk = isGone ? ["--all"] : ["-g", "HEAD"];
  return stepsIn(
    await Git.ask(dir, "log", `--max-count=${MOST_STEPS}`, "--date=unix", `--format=${FORMAT}`, ...walk, "--"),
  );
};

// A commit keeps when it was written through a rebase, so the agent whose command was running at that moment wrote it.
const isWithin = ({ from, to }: CommitCall, at: number): boolean => at >= Math.floor(from / 1000) * 1000 && at <= to;

/** What a command committed: the commits git said it made or whose title it holds, else those its checkout took while it ran. */
const reader = (): MadeReader => {
  const held = new Map<string, Steps>();

  const heldOf = ({ dir, isGone, to }: StepsAsked): Promise<Step[]> => {
    const name = `${isGone} ${dir}`;
    const known = held.get(name);
    if (known && known.readAt > to) return known.steps;
    const now = { readAt: Date.now(), steps: stepsOf(dir, isGone) };
    held.set(name, now);
    return now.steps;
  };

  const madeIn = async (asked: string, call: CommitCall): Promise<Made> => {
    const dir = nearestDir(asked);
    const isGone = dir !== asked;
    const [steps, said] = await Promise.all([heldOf({ dir, isGone, to: call.to }), printedIn(dir, call)]);
    const moved = isGone ? [] : steps.filter(({ act, movedAt }) => isWithin(call, movedAt) && WRITES.test(act));
    const taken = (isGone ? steps : moved).filter(({ authoredAt }) => isWithin(call, authoredAt));
    const printed = said.filter(({ authoredAt }) => isWithin(call, authoredAt));
    const named = taken.filter(({ subject }) => call.command.includes(subject));
    const sure = printed.length ? printed : named;
    const guessed = isGone || call.isBackground || sure.length ? [] : taken;
    return {
      commits: [...sure, ...guessed].map((one) => ({
        ...pick(one, ["authoredAt", "sha", "subject"]),
        isGuess: !sure.length,
      })),
      dir,
      tip: (moved[0] ?? maxBy(sure, ({ authoredAt }) => authoredAt))?.sha,
    };
  };

  return (call) => Promise.all(dirsOf(call).map((dir) => madeIn(dir, call)));
};

export const MadeCommits = { reader };
