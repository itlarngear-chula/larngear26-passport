"use client";

import type { ComponentType } from "react";
import type {
  WrapSlideRegistry,
  WrapSlideRenderProps,
} from "@/components/wrap/viewer/types";
import type { KnownWrapSlide } from "@/types/wrap";
import { BadgesSlide } from "./slides/BadgesSlide";
import { CampIntroSlide } from "./slides/CampIntroSlide";
import { ClosingSlide } from "./slides/ClosingSlide";
import { CoverSlide } from "./slides/CoverSlide";
import { GameScoreSlide } from "./slides/GameScoreSlide";
import { HouseMessagesSlide } from "./slides/HouseMessagesSlide";
import { StaffLetterSlide } from "./slides/StaffLetterSlide";

/**
 * Single slide registry mapping all 7 known Wrap slide types to their
 * Figma-aligned slide components (IT-04-FE-03).
 */
export const WRAP_SLIDE_REGISTRY: WrapSlideRegistry = {
  cover: CoverSlide as ComponentType<WrapSlideRenderProps<KnownWrapSlide>>,
  camp_intro: CampIntroSlide as ComponentType<
    WrapSlideRenderProps<KnownWrapSlide>
  >,
  badges: BadgesSlide as ComponentType<WrapSlideRenderProps<KnownWrapSlide>>,
  game_score: GameScoreSlide as ComponentType<
    WrapSlideRenderProps<KnownWrapSlide>
  >,
  house_messages: HouseMessagesSlide as ComponentType<
    WrapSlideRenderProps<KnownWrapSlide>
  >,
  staff_letter: StaffLetterSlide as ComponentType<
    WrapSlideRenderProps<KnownWrapSlide>
  >,
  closing: ClosingSlide as ComponentType<WrapSlideRenderProps<KnownWrapSlide>>,
};
