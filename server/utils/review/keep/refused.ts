import type { ReviewRefusal } from "../../../../shared/types/review.ts";
import { filled } from "../../../../shared/utils/filled.ts";

/** A press that changed nothing, with what stood in its way. */
export class Refused extends Error {
  readonly refusal: ReviewRefusal;

  constructor(reason: ReviewRefusal["reason"], { paths = [], why }: { paths?: string[]; why?: string } = {}) {
    super(why ?? reason);
    this.refusal = { reason, paths, ...filled({ why }) };
  }
}
