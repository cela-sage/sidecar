/** Finds the page of Sidecar's that a name in a message means, by its slug, its file or its path. */
export const usePageNames = (): ((name: string) => string | undefined) => {
  const sidecar = $sidecar();
  const pages = computed(() => ProseTree.pagesOf(sidecar.catalogue));
  return (name) => ProseTree.pageNamed(pages.value, name)?.slug;
};
