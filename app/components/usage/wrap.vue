<script lang="ts" setup>
import { Icon, MenuItem, MenuSeparator } from "@cela/design";
import type { WrapSeat } from "~~/shared/types/wrap";
import { Seated } from "~~/shared/utils/seated";

type State = WrapSeat["state"];

const emit = defineEmits<{ leave: [] }>();

const FIRST: readonly State[] = ["working", "finishing", "stopped", "asleep"];

const sidecar = $sidecar();
const { data: view, refresh } = useApi(api.wrap.view);
const { run: askForOffer } = useAction(api.wrap.offer);

const nameOf = (key: string): string[] => {
  const session = sidecar.sessionOf(key);
  return session ? [Seated.nameOf(session)] : [];
};

/** The furthest from asleep that anyone is, which is what the line is about. */
const now = computed(() => {
  const { back, isResuming, seats = [] } = view.value ?? {};
  const state = FIRST.find((one) => seats.some((seat) => seat.state === one));
  if (!state) return undefined;
  const keys = seats.filter((seat) => seat.state === state).map(({ key }) => key);
  const names = andList(keys.flatMap(nameOf));
  const isOne = keys.length === 1;
  const says: Record<State, string> = {
    asleep: isOne ? `${names} is asleep` : `${keys.length} asleep`,
    finishing: isOne ? `${names} is wrapping up` : `${keys.length} wrapping up`,
    stopped: isOne ? `${names} stopped halfway` : `${keys.length} stopped halfway`,
    working: isOne ? `Wrap up ${names}` : `Wrap up all ${keys.length}`,
  };
  const isOff = state === "asleep" || state === "stopped";
  const resumes = isOff && isResuming && back ? `Resume ${Plan.momentOf(back, Date.now())}` : undefined;
  return { state, says: says[state], ...filled({ detail: resumes ?? (isOne ? undefined : names) }) };
});

const press = (): void => {
  emit("leave");
  $chief().call();
  if (now.value?.state !== "working") return;
  askForOffer().catch((error: unknown) => $toasts().show(failLine(error, "Nobody was asked."), "destructive"));
};

useEvents().on("conversation.changed", () => void refresh());
</script>

<template>
  <template v-if="now">
    <MenuSeparator />
    <MenuItem :detail="now.detail" @click="press">
      <template #lead><Icon class="mark" name="moon" /></template>
      {{ now.says }}
    </MenuItem>
  </template>
</template>

<style scoped>
.mark {
  @apply self-center;
}
</style>
