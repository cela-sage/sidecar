import type { IconName } from "@cela/design";
import type { ComputedRef } from "vue";

export type FacePlace = "changes" | "files" | "git" | "history" | "memory";

export interface FacePlaceLook {
  face: Face;
  icon: IconName;
  label: string;
}

export interface FacePlaces {
  go: (place: FacePlace) => void;
  here: ComputedRef<FacePlace | undefined>;
  places: ComputedRef<FacePlace[]>;
}

export const FACE_PLACES: Record<FacePlace, FacePlaceLook> = {
  changes: { face: "review", icon: "fileDiff", label: "Changes" },
  files: { face: "files", icon: "folder", label: "Files" },
  history: { face: "history", icon: "history", label: "History" },
  git: { face: "review", icon: "gitBranch", label: "Git" },
  memory: { face: "memory", icon: "bookText", label: "Memory" },
};

const ORDER: FacePlace[] = ["changes", "files", "history", "git", "memory"];

export const useFacePlaces = (): FacePlaces => {
  const sidecar = $sidecar();
  const { view } = $git();
  const stage = $face();
  const picks = $picks();

  const hasMemory = computed(() => !!sidecar.session && sidecar.session.seat.role !== "OA");
  const places = computed(() =>
    ORDER.filter((one) => stage.faces.includes(FACE_PLACES[one].face) && (one !== "memory" || hasMemory.value)),
  );
  const here = computed(() =>
    ORDER.find((one) => {
      if (FACE_PLACES[one].face !== stage.last) return false;
      return FACE_PLACES[one].face !== "review" || (one === "git") === (view.tab === "git");
    }),
  );

  const go = (place: FacePlace): void => {
    if (place === "git") view.tab = "git";
    if (place === "changes") view.tab = "ledger";
    if (place === "files" && !stage.isDocked) picks.file = undefined;
    stage.set(FACE_PLACES[place].face);
  };

  return { go, here, places };
};
