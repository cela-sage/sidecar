import { ref, type Ref } from "vue";
import type { MoveInHome, MoveInScene } from "../../shared/types/move-in";
import type { Acting } from "./acting";

export interface Story {
  hear: (scene: MoveInScene) => void;
  hush: () => void;
  offer: Ref<string | undefined>;
  says: Ref<string[]>;
}
export interface StoryOptions {
  acting: Acting;
  onIn: () => void;
}
interface Told {
  offer?: string;
  says: string[];
}

type Kind = MoveInScene["kind"];
type SceneOf<K extends Kind> = Extract<MoveInScene, { kind: K }>;

const APART_MS = 900;
const READ_MS = 2500;
const AT_HOME = "I'm in your home folder's Applications.";
const TO_HOME = "Can I move into your home folder's Applications?";
const HOME: Record<MoveInHome, { asks: string[]; in: string[] }> = {
  alone: { asks: [TO_HOME], in: [AT_HOME] },
  "beside the older one": {
    asks: ["I can't replace the older Sidecar in Applications.", TO_HOME],
    in: [AT_HOME, "Don't open the older one in the main folder."],
  },
};

/** Plays the shell's scenes one after another, so a copy that lands early waits for the jump to end. */
export const openStory = ({ acting, onIn }: StoryOptions): Story => {
  const says = ref<string[]>([]);
  const offer = ref<string>();
  let playing = Promise.resolve();
  let waiting = 0;
  let isInside = false;

  const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));
  const hush = (): void => {
    says.value = [];
    offer.value = undefined;
  };
  const tell = async ({ offer: asked, says: lines }: Told): Promise<void> => {
    hush();
    for (const line of lines) {
      if (says.value.length) await wait(APART_MS);
      says.value.push(line);
      acting.nod();
    }
    if (asked) await wait(APART_MS / 2);
    offer.value = asked;
  };
  const comeOut = async (): Promise<void> => {
    if (isInside) await acting.jumpOut();
    isInside = false;
  };

  const plays: { [K in Kind]: (scene: SceneOf<K>) => Promise<void> } = {
    asks: async ({ held, home, version }) => {
      await acting.arrive();
      if (!held) {
        const asks = home ? HOME[home].asks : ["Can I move into Applications?"];
        return tell({ offer: "Move in", says: ["Hey, I'm your Chief of Staff.", ...asks] });
      }
      return tell({
        offer: "Replace it",
        says: [`You have Sidecar ${held} already.`, `Can I put ${version} in its place?`],
      });
    },
    failed: async ({ reason }) => {
      await comeOut();
      await tell({ offer: "Try again", says: ["Hmm, I couldn't move in.", reason] });
    },
    in: async ({ hasDisk, home }) => {
      await comeOut();
      await tell({ says: home ? HOME[home].in : [hasDisk ? "I'm in. The disk goes away by itself." : "I'm in."] });
      if (home) await wait(READ_MS);
      onIn();
    },
    leaves: async () => {
      hush();
      await acting.leave();
    },
    moves: async () => {
      hush();
      await acting.jumpIn();
      isInside = true;
      do await acting.peek();
      while (!waiting);
    },
    refused: async () => {
      await comeOut();
      await tell({
        offer: "Open Applications",
        says: [
          "Hmm, macOS won't let me into Applications.",
          "Drag Sidecar there yourself, then open it.",
          "Finder can ask for a password.",
        ],
      });
    },
    stuck: () => tell({ offer: "Open again", says: ["I'm in, but I didn't open."] }),
  };
  const play = <K extends Kind>(scene: SceneOf<K> & { kind: K }): Promise<void> => plays[scene.kind](scene);

  const follow = async (before: Promise<void>, scene: MoveInScene): Promise<void> => {
    await before;
    waiting -= 1;
    await play(scene);
  };
  const hear = (scene: MoveInScene): void => {
    waiting += 1;
    playing = follow(playing, scene);
  };
  return { hear, hush, offer, says };
};
