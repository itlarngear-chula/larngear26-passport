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
  /** Goes back to the previous slide (for slides that own their taps). */
  onPrev: () => void;
  onReplay: () => void;
  onClose: () => void;
  /**
   * Allows an interactive slide (such as `staff_letter` while the envelope is
   * closed) to temporarily suppress forward tap/swipe navigation and
   * auto-advance while still allowing back navigation.
   */
  onLockNavigation: (locked: boolean) => void;
}

export type WrapSlideComponent<T extends KnownWrapSlide = KnownWrapSlide> =
  ComponentType<WrapSlideRenderProps<T>>;

export type WrapSlideRegistry = {
  [K in KnownWrapSlideType]?: WrapSlideComponent<
    Extract<KnownWrapSlide, { type: K }>
  >;
};
