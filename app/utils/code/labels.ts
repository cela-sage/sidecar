import type { CodeBranch, CodeLogRow, CodeRef } from "~~/shared/types/code";

/** A name that stands at a commit, in the colour of its line where an agent's line is drawn. */
export interface CodeLabel {
  name: string;
  short: string;
  hue?: string;
}

interface Known {
  branches: CodeBranch[];
  refs: CodeRef[];
}

const shortOf = (name: string): string => name.slice(name.lastIndexOf("/") + 1);

const ofBranch = ({ agent, isMain, name }: CodeBranch): CodeLabel => ({
  name,
  short: shortOf(name),
  ...filled({ hue: isMain ? undefined : CodeLook.hueOf(agent) }),
});

/** A branch on the remote is only named where the one here stands at another commit. */
const ofRow = ({ refs: names, tags = [] }: CodeLogRow, { branches, refs }: Known): CodeLabel[] => {
  const here = new Set(names.map(({ name }) => name));
  const locals = new Set(refs.flatMap(({ kind, name }) => (kind === "local" ? name : [])));
  const isTwin = (name: string): boolean => !locals.has(name) && here.has(name.slice(name.indexOf("/") + 1));
  const shown = [...here].filter((name) => name !== "HEAD" && !isTwin(name));
  const labels = shown.map((name) => {
    const branch = branches.find((one) => one.name === name);
    if (branch) return ofBranch(branch);
    return { name, short: locals.has(name) ? shortOf(name) : name };
  });
  return [...labels, ...tags.map((name) => ({ name, short: name }))];
};

export const CodeLabels = { ofBranch, ofRow };
