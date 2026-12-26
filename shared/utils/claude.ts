import type { ClaudeState } from "../types/claude.ts";
import { Update } from "./update.ts";

const { isNewer } = Update;

const pending = ({ installed, latest }: Pick<ClaudeState, "installed" | "latest">): string | undefined =>
  installed && latest && isNewer(latest, installed.version) ? latest : undefined;

/** The newer version that waits for a press, since Sidecar does not put it in by itself. */
const asked = (state: Pick<ClaudeState, "installed" | "isAutomatic" | "latest">): string | undefined =>
  state.isAutomatic ? undefined : pending(state);

export const CLAUDE_INSTALLER = "https://claude.ai/install.sh";

/** What installing it runs, as the user would type it. */
export const CLAUDE_INSTALL = `curl -fsSL ${CLAUDE_INSTALLER} | bash`;

/** Where Anthropic's installer links the version it put on this Mac. */
export const CLAUDE_LINK = "~/.local/bin/claude";

export const CLAUDE_GONE = "Claude Code is gone from this Mac";

export const ClaudeVersion = { asked, isNewer, pending };
