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

const Named = z.string().transform((given, context) => {
  const ref = refOf(given);
  if (ref) return nameOf(ref);
  context.addIssue({ code: "custom", message: "name a pull request as owner/repo#64" });
  return z.NEVER;
});

export const Pulls = { Named, nameOf, refOf, urlOf };
