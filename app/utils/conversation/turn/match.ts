import type { ConversationTurn } from "./parse.ts";

type Kind = NonNullable<ConversationTurn["kind"]>;

const ECHO_MS = 60_000;
const RECEIPT_MS = 5_000;
const WRITTEN_AS: Partial<Record<Kind, Kind>> = { answer: "narration", message: "acting" };

const isEcho = (row: ConversationTurn, turn: ConversationTurn): boolean =>
  row.role === "user" && row.text === turn.text && Math.abs(turn.at - row.at) < ECHO_MS;

// The row can land long after its receipt, once the turn reads it or a fresh turn runs it, but never before it was sent.
const isReceipt = (receipt: ConversationTurn, row: ConversationTurn): boolean =>
  receipt.text === row.text && row.at > receipt.at - RECEIPT_MS;

const isWritten = (written: ConversationTurn, { kind, ref }: ConversationTurn): boolean =>
  written.kind === ((kind && WRITTEN_AS[kind]) ?? kind) && (kind !== "message" || written.ref === ref);

export const TurnMatch = { isEcho, isReceipt, isWritten };
