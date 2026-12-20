import { execFileSync } from "node:child_process";
import { statSync } from "node:fs";
import { basename } from "node:path";
import { log } from "@clack/prompts";
import pRetry, { type RetryContext } from "p-retry";
import z from "zod";
import { Json } from "../../lib/json.ts";
import { Transfer } from "./transfer.ts";

export interface GithubReleaseOptions {
  root: string;
  tag: string;
  commit: string;
  title: string;
  notes: string;
  file: string;
  type: string;
}

interface AssetOptions {
  root: string;
  release: Release;
  file: string;
  type: string;
}

const Release = z.object({ id: z.number(), upload_url: z.string(), html_url: z.url() });
type Release = z.infer<typeof Release>;

const Assets = z.array(z.object({ id: z.number(), name: z.string() }));

class Refused extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const gh = (root: string, args: string[]): string =>
  execFileSync("gh", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

const releaseOf = (said: string): Release => {
  const release = Json.parse(Release, said);
  if (!release) throw new Error(`GitHub answered with no release: ${said}`);
  return release;
};

// fetch says only "fetch failed", and the cause under it says what broke, such as a reset connection.
const reasonOf = (error: unknown): string => {
  if (!(error instanceof Error)) return String(error);
  if (!(error.cause instanceof Error)) return error.message;
  const code = "code" in error.cause ? String(error.cause.code) : "";
  const said = error.cause.message.includes(code) ? error.cause.message : `${error.cause.message} (${code})`;
  return `${error.message}: ${said}`;
};

// A broken connection or a busy GitHub gets two more tries, and a refusal such as a lost login gets none.
const retrying = ({ error, retriesLeft, retryDelay }: RetryContext): boolean => {
  if (error instanceof Refused && error.status < 500 && error.status !== 429) return false;
  log.warn(
    `Trying again in ${Math.ceil(retryDelay / 1000)}s, ${retriesLeft} ${retriesLeft === 1 ? "try" : "tries"} left`,
  );
  return true;
};

// A try that broke can leave a half asset of the same name behind, which GitHub refuses to upload over.
const attach = async ({ root, release, file, type }: AssetOptions): Promise<void> => {
  const token = gh(root, ["auth", "token"]).trim();
  const name = basename(file);
  const size = statSync(file).size;
  const url = new URL(release.upload_url.split("{")[0] ?? "");
  url.searchParams.set("name", name);
  const assets = `repos/{owner}/{repo}/releases/${release.id}/assets`;
  await pRetry(
    async () => {
      for (const asset of Json.parse(Assets, gh(root, ["api", assets])) ?? [])
        if (asset.name === name) gh(root, ["api", "-X", "DELETE", `repos/{owner}/{repo}/releases/assets/${asset.id}`]);
      const transfer = Transfer.start({ name, size, to: "GitHub" });
      const [outcome] = await Promise.allSettled([
        fetch(url, {
          method: "POST",
          body: transfer.body(file),
          duplex: "half",
          headers: { authorization: `Bearer ${token}`, "content-type": type, "content-length": String(size) },
        }),
      ]);
      if (outcome.status === "fulfilled" && outcome.value.ok) return transfer.done();
      const failure =
        outcome.status === "rejected"
          ? outcome.reason
          : new Refused(outcome.value.status, `GitHub answered ${outcome.value.status}: ${await outcome.value.text()}`);
      transfer.failed(reasonOf(failure));
      throw failure;
    },
    { retries: 2, shouldRetry: retrying },
  );
};

// The release stays a draft until its disk image is up, so nobody sees one without it, and a failed one is removed.
const publish = async ({ root, tag, commit, title, notes, file, type }: GithubReleaseOptions): Promise<string> => {
  const draft = releaseOf(
    gh(root, [
      "api",
      "-X",
      "POST",
      "repos/{owner}/{repo}/releases",
      "-f",
      `tag_name=${tag}`,
      "-f",
      `target_commitish=${commit}`,
      "-f",
      `name=${title}`,
      "-f",
      `body=${notes}`,
      "-F",
      "draft=true",
    ]),
  );
  const [outcome] = await Promise.allSettled([attach({ root, release: draft, file, type })]);
  if (outcome.status === "rejected") {
    gh(root, ["api", "-X", "DELETE", `repos/{owner}/{repo}/releases/${draft.id}`]);
    throw new Error(reasonOf(outcome.reason), { cause: outcome.reason });
  }
  return releaseOf(gh(root, ["api", "-X", "PATCH", `repos/{owner}/{repo}/releases/${draft.id}`, "-F", "draft=false"]))
    .html_url;
};

export const GithubRelease = { publish };
