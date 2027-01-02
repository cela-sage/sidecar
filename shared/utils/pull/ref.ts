import z from "zod";

export interface PullRef {
  number: number;
  repo: string;
}

const REF = /^([\w.-]+\/[\w.-]+)#(\d+)$/;
const ADDRESS = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/pull\/(\d+)(?:[/?#]\S*)?$/;

const refOf = (of: string): PullRef | undefined => {
  const [, repo, number] = REF.exec(of.trim()) ?? ADDRESS.exec(of.trim()) ?? [];
  return repo && number ? { number: Number(number), repo } : undefined;
};

const nameOf = ({ number, repo }: PullRef): string => `${repo}#${number}`;

const urlOf = ({ number, repo }: PullRef): string => `https://github.com/${repo}/pull/${number}`;

const REMOTE = /github\.com[:/]([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/;

const repoOf = (remote: string): string | undefined => REMOTE.exec(remote.trim())?.[1];

const Named = z.string().transform((given, context) => {
  const ref = refOf(given);
  if (ref) return nameOf(ref);
  context.addIssue({ code: "custom", message: "name a PR as owner/repo#64" });
  return z.NEVER;
});

export const Pulls = { Named, nameOf, refOf, repoOf, urlOf };
