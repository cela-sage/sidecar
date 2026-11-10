export type FastTask = "edit" | "tune" | "answer" | "chat";

export type FastModelProvider = "haiku" | "sonnet";

export interface FastChatMessage {
  role: "user" | "assistant";
  text: string;
}

export interface FastModelRequest {
  task: FastTask;
  instruction: string;
  selection: string;
  context?: string;
  history?: FastChatMessage[];
}

export interface FastModelEdit {
  kind: "edit";
  replacement: string;
  by: FastModelProvider;
}

export interface FastModelAnswer {
  kind: "answer";
  text: string;
  by: FastModelProvider;
}

export type FastModelReply = FastModelEdit | FastModelAnswer;

export interface SessionModel {
  id: string;
  name: string;
  about?: string;
}

export interface ModelFamily {
  family: string;
  models: SessionModel[];
}

export interface ModelList {
  current: SessionModel[];
  older: ModelFamily[];
}
