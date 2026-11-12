import type { EngineInterface } from "claude-code";

export async function passSeatFile($: EngineInterface, api: string): Promise<void> {
  const id = await $.session.id();
  const reply = await $.http.fetch(`${api}/api/sessions/${id.slice(0, 8)}/seat-file`, { method: "POST" });
  const said: unknown = JSON.parse(reply.text);
  const text = said && typeof said === "object" && "text" in said ? said.text : undefined;
  if (typeof text === "string" && text)
    await $.session.append({ message: { type: "user", content: [{ type: "text", text }] } });
}
