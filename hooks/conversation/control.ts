export type EffortLevel = "low" | "medium" | "high" | "xhigh" | "max";

export type ControlAction =
  | { do: "stop" }
  | { do: "commands" }
  | { do: "breakdown"; summary?: number }
  | { do: "model"; model: string }
  | { do: "effort"; level: EffortLevel | "auto"; isOwn?: true }
  | { do: "command"; name: string; args: string }
  | { do: "tell"; text: string };

const MODEL = /^[a-z0-9][a-z0-9.\-[\]]{1,63}$/;
const COMMAND = /^[A-Za-z0-9][\w:.-]{0,63}$/;
const LEVEL = /^(low|medium|high|xhigh|max)$/;

const isLevel = (value: unknown): value is EffortLevel => typeof value === "string" && LEVEL.test(value);

const isAction = (value: unknown): value is ControlAction => {
  if (typeof value !== "object" || !value || !("do" in value)) return false;
  if (value.do === "stop" || value.do === "commands") return Object.keys(value).length === 1;
  if (value.do === "breakdown") return !("summary" in value) || typeof value.summary === "number";
  if (value.do === "model") return "model" in value && typeof value.model === "string" && MODEL.test(value.model);
  if (value.do === "effort")
    return (
      "level" in value &&
      (value.level === "auto" || isLevel(value.level)) &&
      (!("isOwn" in value) || value.isOwn === true)
    );
  if (value.do === "tell") return "text" in value && typeof value.text === "string" && !!value.text.trim();
  return (
    value.do === "command" &&
    "name" in value &&
    typeof value.name === "string" &&
    COMMAND.test(value.name) &&
    "args" in value &&
    typeof value.args === "string"
  );
};

export const Control = {
  isLevel,
  isModel: (value: string): boolean => MODEL.test(value),
  // The whole body under [[sidecar]] has to be the action, so a message that quotes one is never run.
  parse(body: string): ControlAction | undefined {
    const json = body.trim();
    if (!json.startsWith("{")) return undefined;
    try {
      const value: unknown = JSON.parse(json);
      return isAction(value) ? value : undefined;
    } catch {
      return undefined;
    }
  },
};
