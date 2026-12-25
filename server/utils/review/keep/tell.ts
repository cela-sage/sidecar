import { deliver } from "../../conversation/reach/inbox.ts";
import { keyOf } from "../../conversation/list/paths.ts";
import { Books } from "./book.ts";

/** Takes the notes that wait for the agent, for whoever hands them over. */
const taken = (session: string): string[] => {
  const { tells } = Books.of(session);
  if (tells.length) Books.change(session, { tells: [] });
  return tells;
};

const handOver = async (session: string): Promise<void> => {
  const { tells } = Books.of(session);
  const { delivered } = await deliver({
    key: keyOf(session),
    text: JSON.stringify({ do: "tell", text: tells.join("\n") }),
    canWake: false,
  });
  if (!delivered) return;
  await Books.inTurn(session, async () =>
    Books.change(session, { tells: Books.of(session).tells.slice(tells.length) }),
  );
};

// An agent that is asleep hears it as its next turn begins.
const tell = (session: string, text: string): void => {
  Books.change(session, { tells: [...Books.of(session).tells, text] });
  void handOver(session).catch((error: unknown) =>
    console.error(`[review] ${keyOf(session)} was not told yet what the user undid`, error),
  );
};

export const Tells = { taken, tell };
