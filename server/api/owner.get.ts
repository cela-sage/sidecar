import { Owner, type OwnerReadiness } from "~~/server/utils/owner";

export default defineEventHandler((): OwnerReadiness => Owner.readiness());
