import { basename, join } from "node:path";
import { FileKind } from "../../../../shared/utils/file.ts";
import { ProjectFiles } from "../files.ts";

export interface FoundMedia {
  /** Code that may draw the project's mark by itself, such as a logo component. */
  drawn: string[];
  films: string[];
  pictures: string[];
}

const MOST = { drawn: 10, films: 12, pictures: 40 };
const MARKS = /brand|icon|logo/i;
const DRAWS = /\.(?:astro|css|html|[jt]sx|svelte|swift|vue)$/i;

/** The pictures and films in the folders by their full paths, the ones nearest to the top first. */
const list = async (folders: string[]): Promise<FoundMedia> => {
  const inEach = folders.map(async (folder) =>
    (await ProjectFiles.sources(folder))
      .filter((file) => !ProjectFiles.isSample(file))
      .map((file) => ({ file, folder })),
  );
  const files = (await Promise.all(inEach))
    .flat()
    .toSorted((one, other) => ProjectFiles.depthOf(one.file) - ProjectFiles.depthOf(other.file))
    .map(({ file, folder }) => join(folder, file));
  const ofKind = (kind: FileKind): string[] => files.filter((path) => FileKind.of(path) === kind);
  const drawn = files.filter((path) => DRAWS.test(path) && MARKS.test(basename(path)));
  return {
    drawn: drawn.slice(0, MOST.drawn),
    films: ofKind("video").slice(0, MOST.films),
    pictures: ofKind("image").slice(0, MOST.pictures),
  };
};

export const ProjectMedia = { list };
