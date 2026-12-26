import build from "#sidecar-build";
import { Log } from "../../../lib/log/index.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Account } from "../account.ts";
import { ClaudeInstalls } from "../claude/install.ts";

const tell = async (): Promise<void> => {
  const [claude, account] = await Promise.all([ClaudeInstalls.installed(), Account.read().catch(() => undefined)]);
  Log.note({
    kind: "setup",
    ...build,
    node: process.versions.node,
    ...filled({ claude: claude?.version }),
    ...(account ? { isSignedIn: account.isSignedIn } : {}),
  });
};

export const SetupLog = { tell };
