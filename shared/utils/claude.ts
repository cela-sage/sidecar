import type { ClaudeState } from "../types/claude.ts";

const order = new Intl.Collator("en", { numeric: true });

const isNewer = (candidate: string, than: string): boolean => order.compare(candidate, than) > 0;

const pending = ({ installed, latest }: Pick<ClaudeState, "installed" | "latest">): string | undefined =>
  installed && latest && isNewer(latest, installed.version) ? latest : undefined;

export const CLAUDE_INSTALLER = "https://claude.ai/install.sh";

/** What installing it runs, as the user would type it. */
export const CLAUDE_INSTALL = `curl -fsSL ${CLAUDE_INSTALLER} | bash`;

/** Where Anthropic's installer links the version it put on this Mac. */
export const CLAUDE_LINK = "~/.local/bin/claude";

export const CLAUDE_GONE = "Claude Code is gone from this Mac";

export const ClaudeVersion = { isNewer, pending };
