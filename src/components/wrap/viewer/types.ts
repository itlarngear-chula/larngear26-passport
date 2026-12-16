import type { ComponentType } from "react";
import type {
  HouseTheme,
  KnownWrapSlide,
  KnownWrapSlideType,
} from "@/types/wrap";

export interface WrapSlideRenderProps<
  T extends KnownWrapSlide = KnownWrapSlide,
> {
  slide: T;
  theme: HouseTheme;
  isActive: boolean;
  reducedMotion: boolean;
  onNext: () => void;
  onReplay: () => void;
  onClose: () => void;
  /**
   * Allows an interactive slide (such as `staff_letter` while the envelope is
   * closed) to temporarily suppress tap/swipe navigation and auto-advance.
   */
  onLockNavigation: (locked: boolean) => void;
}

export type WrapSlideComponent<T extends KnownWrapSlide = KnownWrapSlide> =
  ComponentType<WrapSlideRenderProps<T>>;

export type WrapSlideRegistry = Partial<
  Record<
    KnownWrapSlideType,
    ComponentType<WrapSlideRenderProps<KnownWrapSlide>>
  >
>;
