import { Agent } from "@cela/design";
import type { CodeAgent } from "~~/shared/types/code";

const hueOf = (agent?: CodeAgent): string | undefined =>
  agent && Agent.hue(faceColorOf({ ...agent.face, role: agent.role }));

export const CodeLook = { hueOf };
