import type { CodeChanged } from "~~/shared/types/code";
import type { Place } from "~~/shared/types/place";
import { $branches } from "./branches.ts";
import { $picked } from "./picked.ts";
import { $place } from "./place.ts";

export interface ChatMessageAt {
  key: string;
  turn?: string;
}

// It is the conversation in front, so whoever the user came with stays until they pick something in the code.
export const $chat = defineStore(() => {
  const sidecar = $sidecar();
  const layout = $layout();
  const ticket = $ticket();
  const place = $place();
  const branches = $branches();
  const picked = $picked();
  const { lead } = $project();
  const { code } = $saved();
  const heldAt = ref<number>();
  const isHolding = ref(false);
  let settledFor: string | undefined;

  const maker = computed(() => picked.maker && sidecar.sessionOf(picked.maker.key)?.key);
  const talker = computed(() => maker.value ?? lead.key);
  const isShown = computed(() => ticket.hasChat);
  const isKnown = computed(() => !!branches.view && !!picked.pick);

  const isLed = computed(() => !isHolding.value && picked.takes !== heldAt.value);
  const follow = (): void => {
    if (isShown.value && isLed.value && isKnown.value && talker.value) $nav().bring(talker.value);
  };

  const hold = async (run: () => Promise<void> | void): Promise<void> => {
    isHolding.value = true;
    await run();
    heldAt.value = picked.takes;
    isHolding.value = false;
  };

  const settle = async (key: string): Promise<void> => {
    const { takes } = picked;
    const found = await branches.ofAgent(key);
    const isTheirs = branches.picked?.agent?.key === key;
    if (found && !isTheirs && takes === picked.takes) await hold(() => picked.takeIn(found.folder, found.branch));
  };

  const open = (): void => {
    if (!talker.value) return;
    if (!layout.isChatFitting) return $nav().go({ key: talker.value, kind: "conversation" });
    heldAt.value = undefined;
    code.hasChat = true;
    $face().reveal();
    $composer().draft.focus(talker.value);
  };

  const close = (): void => {
    code.hasChat = false;
  };

  const showAt = ({ key, turn }: ChatMessageAt): void => {
    const at: Extract<Place, { kind: "conversation" }> = {
      key,
      kind: "conversation",
      ...filled({ at: turn ? { turn } : undefined }),
    };
    if (!place.isOpen || !layout.isChatFitting) return $follow().arrive(at);
    void hold(() => {
      code.hasChat = true;
      $face().reveal();
      $nav().bring(key);
      $follow().landAt(at);
    });
  };

  const showChanged = (change: CodeChanged): Promise<void> => hold(() => picked.openChanged(change));

  const spoken = computed(() => {
    const { here } = $nav();
    return here?.kind === "conversation" ? here.key : undefined;
  });

  const isBeside = (key: string): boolean => isShown.value && sidecar.sessionKey === key;

  watch([() => place.isOpen, spoken, () => picked.takes], ([isOpen, , takes], [wasOpen, before, had]) => {
    if (!isOpen || wasOpen) return;
    const isWith = !!before && !lead.isIts(before);
    heldAt.value = isWith ? takes : undefined;
    if (isWith && takes === had && settledFor !== before) void settle(before);
  });
  watch([spoken, () => place.isGitOpen], ([key, isGitOpen]) => {
    settledFor = isGitOpen ? key : undefined;
    if (key && isGitOpen) void settle(key);
  });
  watch([isLed, talker, isKnown, isShown], follow);

  return { close, isBeside, isShown, open, showAt, showChanged, talker };
});
