import z from "zod";
import { CLAUDE_GONE } from "../../../shared/utils/claude.ts";
import { SIGN_INS } from "../../../shared/utils/sign-in.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Account, OpenLogins } from "../account.ts";
import { EventSweep } from "../event/sweep.ts";
import type { IssueAnswer, IssueAnswered } from "./answer.ts";
import { Issues, type IssueSpot } from "./raise.ts";
import { ClaudeSetups } from "../claude/setup.ts";

const MISSING: IssueSpot = { kind: "claude", about: "install" };
const SIGNED_OUT: IssueSpot = { kind: "claude", about: "sign-in" };
const INSTALL = "Install it";
const OWN = "I'll do it myself";

const Tried = z.object({ refused: z.string().optional() });

const lookForIt = async (): Promise<void> => {
  if (!ClaudeSetups.goneSince()) return Issues.over({ ...MISSING, line: "Claude Code is back" });
  const text = `${CLAUDE_GONE}, so nobody can start or wake up, me included. Should I get it back?`;
  await Issues.raise({ ...MISSING, facts: {}, script: { text, options: [INSTALL, OWN] } });
};

const isSignedIn = async (): Promise<boolean> => !OpenLogins.list().length && (await Account.read()).isSignedIn;

const lookForSignIn = async (): Promise<void> => {
  const open = Issues.of({ ...SIGNED_OUT, schema: Tried });
  const { refused } = Account.signIn();
  if (open && (await isSignedIn())) return Issues.over({ ...SIGNED_OUT, line: "You're signed in again" });
  const isRefused = !!open && !!refused && refused !== open.facts.refused;
  if (isRefused) await Issues.over({ ...SIGNED_OUT, line: "It didn't go through" });
  if (!isRefused && !OpenLogins.list().length) return;
  const why = isRefused
    ? `The sign-in didn't go through: ${refused}. Try again?`
    : "Claude Code signed you out, so nobody can go on until you sign in again.";
  const script = { text: why, options: SIGN_INS.map(({ say }) => say) };
  await Issues.raise({ ...SIGNED_OUT, facts: filled({ refused }), script });
};

const answer = async ({ about, pick }: IssueAnswer): Promise<IssueAnswered | undefined> => {
  if (about === MISSING.about) {
    if (pick === INSTALL) await ClaudeSetups.install();
    return { line: pick };
  }
  const method = SIGN_INS.find(({ say }) => say === pick)?.method;
  if (!method) return undefined;
  Account.login(method);
  return { line: "Finish in your browser" };
};

/** Has Chief of Staff say that Claude Code is gone or signed the user out, in Sidecar's words, since nobody can think without it. */
const sweep = EventSweep.of({
  topics: ["account.changed", "login.changed", "projects.changed", "setup.changed"],
  run: async () => {
    await lookForIt();
    if (!ClaudeSetups.goneSince()) await lookForSignIn();
  },
  failure: "[claude] could not look whether it is there and signed in",
});

export const ClaudeIssues = { answer, sweep };
