import type { EngineInterface } from "claude-code";

export async function markSeen($: EngineInterface): Promise<void> {
  const home = (await $.env.get("HOME")) ?? "";
  const marker = `${home}/.claude/sidecar/conversations/${(await $.session.id()).slice(0, 8)}`;
  if (!(await $.fs.exists(marker))) await $.fs.write(marker, "");
}
