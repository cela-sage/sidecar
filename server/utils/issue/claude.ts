import z from "zod";
import { CLAUDE_GONE } from "../../../shared/utils/claude.ts";
import { SIGN_INS } from "../../../shared/utils/sign-in.ts";
import type { LoginMethod } from "../../../shared/types/account.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { oneLine } from "../../../shared/utils/text.ts";
import { Account, OpenLogins } from "../account.ts";
import { EventSweep } from "../event/sweep.ts";
import type { IssueAnswer, IssueAnswered } from "./answer.ts";
import { Issues, type IssueSpot } from "./raise.ts";
import { ClaudeSetups } from "../claude/setup.ts";

const MISSING: IssueSpot = { kind: "claude", about: "install" };
const SIGNED_OUT: IssueSpot = { kind: "claude", about: "sign-in" };
const INSTALL = "Install it";
const OWN = "I'll do it myself";

/** Whether the user picked a way out, and why the last one did not go through. */
const Tried = z.object({ isTried: z.boolean().optional(), refused: z.string().optional() });

interface Asking {
  spot: IssueSpot;
  text: string;
  options: string[];
  refused?: string;
  again: (why: string) => string;
}

/** Asks once, and again with the reason where what the user picked did not go through. */
const ask = async ({ again, options, refused, spot, text }: Asking): Promise<void> => {
  const open = Issues.of({ ...spot, schema: Tried });
  const why = open && refused !== open.facts.refused ? refused : undefined;
  if (why) await Issues.over({ ...spot, line: "It didn't go through" });
  const script = { text: why ? again(oneLine(why).replace(/\.$/, "")) : text, options };
  await Issues.raise({ ...spot, facts: filled({ refused }), script });
};

const lookForIt = async (): Promise<void> => {
  const isTried = Issues.of({ ...MISSING, schema: Tried })?.facts.isTried;
  if (ClaudeSetups.goneSince())
    return ask({
      spot: MISSING,
      text: `${CLAUDE_GONE}, so nobody can start or wake up, me included. Should I download it from Anthropic again?`,
      options: [INSTALL, OWN],
      again: (why) => `Claude Code didn't install: ${why}. Should I try again?`,
      ...filled({ refused: ClaudeSetups.refused() }),
    });
  await Issues.over({ ...MISSING, line: "Claude Code is back" });
  if (isTried) Issues.say({ text: "Claude Code is back, so everyone can work again." });
};

const isSignedIn = async (): Promise<boolean> => !OpenLogins.list().length && (await Account.read()).isSignedIn;

const lookForSignIn = async (): Promise<void> => {
  const isAsked = !!Issues.of({ ...SIGNED_OUT, schema: Tried });
  if (isAsked && (await isSignedIn())) return Issues.over({ ...SIGNED_OUT, line: "You're signed in again" });
  if (!isAsked && !OpenLogins.list().length) return;
  await ask({
    spot: SIGNED_OUT,
    text: "Claude Code signed you out, so nobody can go on until you sign in again.",
    options: SIGN_INS.map(({ say }) => say),
    again: (why) => `The sign-in didn't go through: ${why}. Try again?`,
    ...filled({ refused: Account.signIn().refused }),
  });
};

const install = async (): Promise<IssueAnswered> => {
  Issues.renew({ ...MISSING, facts: { isTried: true } });
  await ClaudeSetups.install();
  return { line: "Downloading it from Anthropic" };
};

const signIn = (method: LoginMethod): IssueAnswered => {
  Issues.renew({ ...SIGNED_OUT, facts: { isTried: true } });
  Account.login(method);
  return { line: "Finish in your browser" };
};

const answer = async ({ about, pick }: IssueAnswer): Promise<IssueAnswered | undefined> => {
  if (about === MISSING.about) return pick === INSTALL ? install() : { line: pick };
  const method = SIGN_INS.find(({ say }) => say === pick)?.method;
  return method && signIn(method);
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
