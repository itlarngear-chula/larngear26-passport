"use client";

import type { WrapSlideRegistry } from "@/components/wrap/viewer/types";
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
  cover: CoverSlide,
  camp_intro: CampIntroSlide,
  badges: BadgesSlide,
  game_score: GameScoreSlide,
  house_messages: HouseMessagesSlide,
  staff_letter: StaffLetterSlide,
  closing: ClosingSlide,
};
