import type { ClaudeState } from "../types/claude.ts";

const order = new Intl.Collator("en", { numeric: true });

const isNewer = (candidate: string, than: string): boolean => order.compare(candidate, than) > 0;

const pending = ({ installed, latest }: Pick<ClaudeState, "installed" | "latest">): string | undefined =>
  installed && latest && isNewer(latest, installed.version) ? latest : undefined;

export const CLAUDE_INSTALLER = "https://claude.ai/install.sh";

export const CLAUDE_GONE = "Claude Code is gone from this Mac";

export const ClaudeVersion = { isNewer, pending };
