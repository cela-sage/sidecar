import { Owner } from "~~/server/utils/owner";

export default defineNitroPlugin(() => {
  void Owner.checkAtBoot();
});
