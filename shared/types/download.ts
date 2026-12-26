/** A version on its way to this Mac, as far as it has come. */
export interface Download {
  /** The host it comes from. */
  from: string;
  /** In bytes, as the total, which is missing where the release does not say how big it is. */
  loaded: number;
  total?: number;
  /** At the speed so far. */
  leftMs?: number;
  version: string;
}
