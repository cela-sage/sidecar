import { clamp } from "es-toolkit";
import type { ComputedRef, Ref, TemplateRef } from "vue";

export interface Player {
  clock: ComputedRef<string>;
  isPlaying: Ref<boolean>;
  length: ComputedRef<string>;
  progress: ComputedRef<number>;
  read: () => void;
  seek: (event: MouseEvent) => void;
  time: ComputedRef<string>;
  toggle: () => void;
}

const clockOf = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

export const usePlayer = (element: TemplateRef<HTMLMediaElement>): Player => {
  const at = ref(0);
  const duration = ref(0);
  const isPlaying = ref(false);

  const read = (): void => {
    if (!element.value) return;
    const { currentTime, duration: whole, ended, paused } = element.value;
    at.value = currentTime;
    duration.value = Number.isFinite(whole) ? whole : 0;
    isPlaying.value = !paused && !ended;
  };

  const toggle = (): void => {
    if (element.value?.paused) void element.value.play().catch(() => undefined);
    else element.value?.pause();
  };

  const seek = ({ clientX, currentTarget }: MouseEvent): void => {
    if (!element.value || !duration.value || !(currentTarget instanceof HTMLElement)) return;
    const { left, width } = currentTarget.getBoundingClientRect();
    element.value.currentTime = clamp((clientX - left) / width, 0, 1) * duration.value;
  };

  const isStarted = computed(() => isPlaying.value || at.value > 0);
  return {
    clock: computed(() => clockOf(isStarted.value ? at.value : duration.value)),
    isPlaying,
    length: computed(() => clockOf(duration.value)),
    progress: computed(() => (duration.value ? at.value / duration.value : 0)),
    read,
    seek,
    time: computed(() => clockOf(at.value)),
    toggle,
  };
};
