import { WrapUp } from "~~/server/utils/wrap";
import type { WrapView } from "~~/shared/types/wrap";

export default defineEventHandler((): WrapView => WrapUp.view());
