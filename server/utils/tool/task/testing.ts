import { SidecarConfig } from "../../../../lib/config.ts";
import type { ArtifactTask, Tester } from "../../../../shared/types/workstream/state.ts";
import { Workstreams } from "../../../../shared/utils/workstream/name.ts";

type Tested = Pick<ArtifactTask, "review" | "testing">;

const named = (steps: Tester[]): string => {
  const names = { ...Workstreams.TESTER_NAME, you: SidecarConfig.user() };
  return steps.map((one) => names[one]).join(", then ");
};

const left = ({ review, testing = [] }: Tested): string => named(review ? testing.slice(testing.indexOf(review)) : []);

const told = ({ review, testing }: Tested): string[] => {
  if (!testing) return [];
  if (!testing.length) return ["tested by its own team"];
  return [`tested by ${named(testing)}`, ...(review ? [`waits on ${named([review])} now`] : [])];
};

export const TaskTesting = { left, told };
