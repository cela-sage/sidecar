import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import { JupyterUnavailable } from "./unavailable.ts";

const run = promisify(execFile);

let building: Promise<string> | undefined;

const path = (): string => process.env.SIDECAR_PYTHON || join(Sidecar.python(), "bin", "python");

const failure = (error: unknown): JupyterUnavailable => {
  if (error instanceof Error && "code" in error && error.code === "ENOENT")
    return new JupyterUnavailable("python3 was not found, so a notebook cannot run");
  const last = error instanceof Error && "stderr" in error ? `${error.stderr}`.trim().split("\n").at(-1) : undefined;
  return new JupyterUnavailable(last ? `Jupyter could not be installed: ${last}` : "Jupyter could not be installed");
};

// A venv, since Jupyter writes <sys.prefix>/etc/jupyter and no JUPYTER_*_DIR setting moves that.
const build = async (): Promise<string> => {
  const folder = Sidecar.python();
  console.info(`[notebooks] Installing Jupyter into ${folder}`);
  try {
    await run("python3", ["-m", "venv", folder]);
    await run(path(), ["-m", "pip", "install", "--quiet", "jupyter_server", "ipykernel"]);
  } catch (error) {
    await rm(folder, { force: true, recursive: true });
    throw failure(error);
  }
  return path();
};

const ensure = async (): Promise<string> => {
  if (process.env.SIDECAR_PYTHON || existsSync(path())) return path();
  building ??= build().finally(() => (building = undefined));
  return building;
};

export const NotebookPython = { ensure, path };
