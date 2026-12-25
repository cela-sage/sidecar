import { clamp } from "es-toolkit";
import type { ComputedRef, Ref, TemplateRef } from "vue";

export interface Player {
  /** Its length, or how far it is once it began, "1:19". */
  clock: ComputedRef<string>;
  isPlaying: Ref<boolean>;
  isStarted: ComputedRef<boolean>;
  length: ComputedRef<string>;
  /** How far along it is, 0 to 1. */
  progress: ComputedRef<number>;
  /** What the element says of itself, on every event that changes it. */
  read: () => void;
  seek: (event: MouseEvent) => void;
  time: ComputedRef<string>;
  toggle: () => void;
}

const clockOf = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/** Plays a sound or a video under Sidecar's own controls. */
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
    isStarted,
    length: computed(() => clockOf(duration.value)),
    progress: computed(() => (duration.value ? at.value / duration.value : 0)),
    read,
    seek,
    time: computed(() => clockOf(at.value)),
    toggle,
  };
};
