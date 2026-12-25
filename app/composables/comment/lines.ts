import type { CommentOffer, CommentSpot } from "./spot";
import { EditorNotes, type NoteAt, type NoteOffer, type Notes, type NotesOptions } from "~/utils/editor/code/notes";
import type { SideSurface } from "~/utils/side-question";

export interface LineNotesOptions {
  /** The left side of a diff, whose lines are the file's as it was. */
  isOriginal?: boolean;
  path: () => string;
  /** Where a question about these lines shows its answer, and nothing where the lines are only read. */
  surface: () => SideSurface | undefined;
}

export interface LineNotes {
  attach: (options: Pick<NotesOptions, "api" | "editor" | "isTaken">) => void;
  /** Draws the notes again, for a file whose text was just put in the editor. */
  paint: () => void;
}

/** Notes on the lines of a code editor: the one you write, the offer beside a selection and the ones it holds. */
export const useLineNotes = ({ isOriginal = false, path, surface }: LineNotesOptions): LineNotes => {
  const comment = $comment();
  const tray = useTray();
  const file = computed(() => homePath(path()));
  let pen: Notes | undefined;
  let offered: CommentOffer | undefined;

  const spotOf = ({ lines, quote }: NoteAt): CommentSpot => {
    const at = surface();
    const span = isOriginal ? `original ${EditorNotes.spanOf(lines)}` : EditorNotes.spanOf(lines);
    const label = `${basename(path())}:${lines[0] === lines[1] ? lines[0] : lines.join("-")}`;
    const where = `${span} of ${file.value}`;
    return {
      ask: at && { label, lines, path: path(), place: file.value, quote, surface: at, where },
      excerpt: quote,
      file: file.value,
      kind: "line",
      label,
      path: span,
      quote,
      tell: `About ${isOriginal ? "the " : ""}${where}:`,
    };
  };

  const offer = (at?: NoteOffer): void => {
    comment.withdraw(offered);
    offered = at && { end: at.end, spot: spotOf(at) };
    if (offered) comment.offer(offered);
  };

  const noted = computed(() =>
    tray.items.value.flatMap(({ file: at, path: span = "", text }) => {
      const lines = EditorNotes.parse(span);
      const isHere = at === file.value && span.startsWith("original") === isOriginal;
      return lines && isHere ? [{ lines, text }] : [];
    }),
  );

  const paint = (): void => pen?.paint(noted.value);

  const attach: LineNotes["attach"] = (options) => {
    pen = EditorNotes.attach({ ...options, onNote: (at) => comment.take(spotOf(at)), onOffer: offer });
    paint();
  };

  watch(noted, paint);
  onBeforeUnmount(() => pen?.dispose());

  return { attach, paint };
};
