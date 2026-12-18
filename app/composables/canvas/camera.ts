import { type MaybeComputedElementRef, unrefElement, useElementSize } from "@vueuse/core";
import type { ComputedRef, Ref } from "vue";

export interface CanvasBox {
  h: number;
  w: number;
  x: number;
  y: number;
}

export interface CanvasPoint {
  x: number;
  y: number;
}

export interface CanvasZoom {
  at?: CanvasPoint;
  factor: number;
}

export interface CanvasCamera {
  center: ComputedRef<CanvasPoint>;
  fitTo: (boxes: CanvasBox[]) => void;
  isInView: (box: CanvasBox) => boolean;
  isSized: ComputedRef<boolean>;
  onWheel: (event: WheelEvent) => void;
  place: Ref<CanvasPoint & { zoom: number }>;
  world: ComputedRef<{ transform: string }>;
  zoomAt: (zoom: CanvasZoom) => void;
}

export const useCanvasCamera = (surface: MaybeComputedElementRef): CanvasCamera => {
  const ZOOM = { max: 4, min: 0.05 };
  const PAD = 64;
  const size = useElementSize(surface);
  const place = ref({ x: 0, y: 0, zoom: 1 });

  const view = computed((): CanvasBox => {
    const { x, y, zoom } = place.value;
    return { h: size.height.value / zoom, w: size.width.value / zoom, x: -x / zoom, y: -y / zoom };
  });

  const isSized = computed(() => size.width.value > 0 && size.height.value > 0);

  const center = computed(() => ({ x: view.value.x + view.value.w / 2, y: view.value.y + view.value.h / 2 }));

  const world = computed(() => {
    const { x, y, zoom } = place.value;
    return { transform: `translate(${x}px, ${y}px) scale(${zoom})` };
  });

  const clamp = (zoom: number): number => Math.min(ZOOM.max, Math.max(ZOOM.min, zoom));

  const isInView = (box: CanvasBox): boolean => {
    const near = view.value;
    const margin = Math.max(near.w, near.h) / 2;
    return (
      box.x < near.x + near.w + margin &&
      box.x + box.w > near.x - margin &&
      box.y < near.y + near.h + margin &&
      box.y + box.h > near.y - margin
    );
  };

  const fitTo = (boxes: CanvasBox[]): void => {
    const width = size.width.value;
    const height = size.height.value;
    if (!boxes.length || !width || !height) return;
    const left = Math.min(...boxes.map((box) => box.x));
    const top = Math.min(...boxes.map((box) => box.y));
    const right = Math.max(...boxes.map((box) => box.x + box.w));
    const bottom = Math.max(...boxes.map((box) => box.y + box.h));
    const zoom = clamp(Math.min((width - PAD * 2) / (right - left), (height - PAD * 2) / (bottom - top), 1));
    place.value = {
      x: (width - (right - left) * zoom) / 2 - left * zoom,
      y: (height - (bottom - top) * zoom) / 2 - top * zoom,
      zoom,
    };
  };

  const zoomAt = ({ at = { x: size.width.value / 2, y: size.height.value / 2 }, factor }: CanvasZoom): void => {
    const { x, y, zoom } = place.value;
    const next = clamp(zoom * factor);
    const scale = next / zoom;
    place.value = { x: at.x - (at.x - x) * scale, y: at.y - (at.y - y) * scale, zoom: next };
  };

  // Trackpad pinch arrives as a wheel with ctrlKey, so a pinch zooms and a two-finger swipe pans, as in every design tool.
  const onWheel = (event: WheelEvent): void => {
    if (!event.ctrlKey && !event.metaKey) {
      place.value = { ...place.value, x: place.value.x - event.deltaX, y: place.value.y - event.deltaY };
      return;
    }
    const rect = unrefElement(surface)?.getBoundingClientRect();
    const at = rect ? { x: event.clientX - rect.left, y: event.clientY - rect.top } : undefined;
    zoomAt({ at, factor: Math.exp(-event.deltaY * 0.01) });
  };

  return { center, fitTo, isInView, isSized, onWheel, place, world, zoomAt };
};
