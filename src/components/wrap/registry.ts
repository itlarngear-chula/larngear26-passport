"use client";

import type { WrapSlideRegistry } from "@/components/wrap/viewer/types";
import { BadgesSlide } from "./slides/BadgesSlide";
import { CampIntroSlide } from "./slides/CampIntroSlide";
import { ClosingSlide } from "./slides/ClosingSlide";
import { CoverSlide } from "./slides/CoverSlide";
import { GameScoreSlide } from "./slides/GameScoreSlide";
import { HouseMessagesSlide } from "./slides/HouseMessagesSlide";
import { MyPassportSlide } from "./slides/MyPassportSlide";
import { StaffLetterSlide } from "./slides/StaffLetterSlide";

/**
 * Single slide registry mapping the 7 house Wrap slide types to their
 * Figma-aligned slide components (IT-04-FE-03), plus the camper's own
 * passport, which the /wrap page adds in the browser.
 */
export const WRAP_SLIDE_REGISTRY: WrapSlideRegistry = {
  cover: CoverSlide,
  camp_intro: CampIntroSlide,
  badges: BadgesSlide,
  game_score: GameScoreSlide,
  house_messages: HouseMessagesSlide,
  staff_letter: StaffLetterSlide,
  closing: ClosingSlide,
  my_passport: MyPassportSlide,
};
