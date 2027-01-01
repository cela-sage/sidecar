import { userInfo } from "node:os";
import { join } from "node:path";
import z from "zod";
import { SidecarConfig } from "../../../lib/config.ts";
import { homePath } from "../../../lib/file.ts";
import { Projects } from "../../../lib/project/store.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { configRoot, isLiveRoot, realOf } from "../../../lib/sidecar/paths.ts";
import type {
  UninstallEnd,
  UninstallGone,
  UninstallPlan,
  UninstallSize,
  UninstallUnsaved,
  UninstallYes,
} from "../../../shared/types/uninstall.ts";
import { OwnerAsks } from "../../../shared/utils/owner.ts";
import { Owner } from "../owner.ts";
import { SessionKey } from "../route.ts";
import { SleeperFiles } from "../sleeper/files.ts";
import { UninstallAgents } from "./agents.ts";
import { UninstallLast } from "./end.ts";
import { UninstallPass } from "./pass.ts";
import { Plan } from "./plan.ts";

const Asked = z.object({ session: z.string() });
const Looked = Asked.extend({ key: SessionKey.optional() });
const Sized = Asked.extend({ key: SessionKey });
const Chosen = Asked.extend({ isAppKept: z.boolean() });
const Passed = z.object({ pass: z.string() });
const Going = Passed.extend({ key: SessionKey });

// A made-up home would take the user's app away, and their own folder under another name would go as if it were a copy.
const demandUser = ({ session }: z.infer<typeof Asked>): void => {
  if (session)
    throw new Refusal(
      `Only ${SidecarConfig.user()} uninstalls Sidecar, so ask them to run \`sidecar uninstall\` in their own terminal`,
      2,
    );
  const isUsers = realOf(configRoot()) === realOf(join(userInfo().homedir, ".claude"));
  if (isUsers && !isLiveRoot())
    throw new Refusal("CLAUDE_CONFIG_DIR names your own ~/.claude, so run `sidecar uninstall` without it", 2);
  if (!isUsers && isLiveRoot())
    throw new Refusal(`This Sidecar is a trial in ${homePath(configRoot())}, so delete that folder instead`, 2);
};

const plan = (asked: z.infer<typeof Asked>): UninstallPlan => {
  demandUser(asked);
  return Plan.of();
};

const unsaved = async ({ key, ...asked }: z.infer<typeof Looked>): Promise<UninstallUnsaved> => {
  demandUser(asked);
  return { unsaved: await UninstallAgents.unsaved(key) };
};

const size = async ({ key, ...asked }: z.infer<typeof Sized>): Promise<UninstallSize> => {
  demandUser(asked);
  return { bytes: await SleeperFiles.bytesOf(key) };
};

const ask = async ({ isAppKept, ...asked }: z.infer<typeof Chosen>): Promise<UninstallYes> => {
  demandUser(asked);
  const agents = UninstallAgents.all().length;
  const reason = OwnerAsks.uninstalled({ agents, isAppKept, projects: Projects.list().length });
  const refusal = await Owner.ask({ reason });
  if (refusal) throw new Refusal(`Nothing was removed, ${refusal.why}`, 2);
  return { pass: UninstallPass.give() };
};

const agent = ({ key, pass }: z.infer<typeof Going>): Promise<UninstallGone> =>
  UninstallPass.using(pass, async () => ({ gone: await UninstallAgents.remove(key) }));

// A copy's books still name the user's own worktrees and chats, so nothing they list goes with it.
const end = ({ pass }: z.infer<typeof Passed>): Promise<UninstallEnd> =>
  UninstallPass.using(pass, async () => (isLiveRoot() ? UninstallLast.run() : { worktrees: [] }));

export const UninstallSteps = { Asked, Chosen, Going, Looked, Passed, Sized, agent, ask, end, plan, size, unsaved };
