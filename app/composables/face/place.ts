import type { IconName } from "@cela/design";
import type { ComputedRef } from "vue";

export type FacePlace = "changes" | "files" | "git" | "history";

export interface FacePlaceLook {
  face: Face;
  icon: IconName;
  label: string;
}

export interface FacePlaces {
  go: (place: FacePlace) => void;
  /** The place the pane is at, none for a page, and the one it was at while it closes. */
  here: ComputedRef<FacePlace | undefined>;
  places: ComputedRef<FacePlace[]>;
}

export const FACE_PLACES: Record<FacePlace, FacePlaceLook> = {
  changes: { face: "review", icon: "fileDiff", label: "Changes" },
  files: { face: "files", icon: "folder", label: "Files" },
  history: { face: "history", icon: "history", label: "History" },
  git: { face: "review", icon: "gitBranch", label: "Git" },
};

const ORDER: FacePlace[] = ["changes", "files", "history", "git"];

export const useFacePlaces = (): FacePlaces => {
  const chrome = useChrome();
  const git = $git();
  const stage = $face();
  const file = useConversationPick("fl:picks");

  const places = computed(() => ORDER.filter((one) => chrome.view.faces.value.includes(FACE_PLACES[one].face)));
  const here = computed(() =>
    ORDER.find((one) => {
      if (FACE_PLACES[one].face !== chrome.view.last.value) return false;
      return FACE_PLACES[one].face !== "review" || (one === "git") === (git.tab === "git");
    }),
  );

  // A pane too narrow for the list beside the file shows the list, since a file is reached from it.
  const go = (place: FacePlace): void => {
    if (place === "git") git.tab = "git";
    if (place === "changes") git.tab = "ledger";
    if (place === "files" && !stage.isDocked) file.value = undefined;
    chrome.view.set(FACE_PLACES[place].face);
  };

  return { go, here, places };
};
