import { getRequestURL, sendRedirect, type H3Event } from "h3";
import { FileKind } from "../../../shared/utils/file.ts";
import { FramedPage } from "../frame.ts";
import { FilePass } from "./pass.ts";
import { FileReach } from "./reach.ts";

export interface ShownAt extends FileReach.At {
  pass: string;
}

const PAGES = new Set<FileKind | undefined>(["markdown", "notebook", "page"]);

const isPage = (event: H3Event, path: string): boolean => FramedPage.isAsked(event) && PAGES.has(FileKind.of(path));

/** A framed page moves to the address that carries its pass, so the pictures and sounds it names beside it carry it too. */
const reframe = (event: H3Event, { key, path }: FileReach.At): Promise<void> => {
  const pass = FilePass.of({ conversation: key });
  const { search } = getRequestURL(event);
  return sendRedirect(event, `/shown/${key}/${pass}${path.split("/").map(encodeURIComponent).join("/")}${search}`);
};

const isShown = (event: H3Event, { key, pass, path }: ShownAt): boolean =>
  FilePass.fits({ conversation: key }, pass) &&
  (FileKind.isMedia(path) || isPage(event, path)) &&
  FileReach.isReadable({ key, path });

/** What a framed page or a widget of a conversation shows and plays, which is only what the chat itself may read. */
export const ShownFiles = { isPage, isShown, reframe };
