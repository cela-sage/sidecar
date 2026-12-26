export interface OpenPage {
  conversation: string;
  slug: string;
}

/**
 * Makes this Sidecar's one open page while its face shows, and leaves its side question and the comment mode with it.
 * It says so again after every pull, since the list picks another slug whenever the held one is unknown.
 */
export const useOpenPage = (page: () => OpenPage): Ref<boolean> => {
  const sidecar = $sidecar();
  const comment = $comment();
  const sides = $sideQuestion();
  const isShown = useFaceShown();

  const leave = (place: string): void => sides.leave({ key: page().conversation, surface: "artifact", place });

  watch(
    [() => page().conversation, () => page().slug, () => sidecar.sessions, isShown],
    ([conversation, slug]) => {
      if (!isShown.value) return;
      sidecar.sessionKey = conversation;
      sidecar.slug = slug;
    },
    { immediate: true },
  );
  watch(
    () => page().slug,
    (_, left) => leave(left),
  );
  onScopeDispose(() => {
    comment.disarm();
    leave(page().slug);
  });

  return isShown;
};
