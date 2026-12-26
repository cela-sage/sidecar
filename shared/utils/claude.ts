import type { ClaudeState } from "../types/claude.ts";
import { Update } from "./update.ts";

const { isNewer } = Update;

const pending = ({ installed, latest }: Pick<ClaudeState, "installed" | "latest">): string | undefined =>
  installed && latest && isNewer(latest, installed.version) ? latest : undefined;

const asked = (state: Pick<ClaudeState, "installed" | "isAutomatic" | "latest">): string | undefined =>
  state.isAutomatic ? undefined : pending(state);

export const CLAUDE_INSTALLER = "https://claude.ai/install.sh";

export const CLAUDE_INSTALL = `curl -fsSL ${CLAUDE_INSTALLER} | bash`;

export const CLAUDE_LINK = "~/.local/bin/claude";

export const CLAUDE_GONE = "Claude Code is gone from this Mac";

export const ClaudeVersion = { asked, isNewer, pending };
